import { ALPHABET_PROFILES, ProfileId } from '../types/trainer';

const ACTIVE_PROFILE_COOKIE = 'tabliczka_active_profile';
const PROFILE_COOKIE_PREFIX = 'tabliczka_prof_';
const FALLBACK_STORAGE_PREFIX = 'tabliczka_cookie_fallback_';
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365; // 1 year
const CHUNK_SIZE = 3200; // Base64URL uses only [A-Za-z0-9_-], so 3200 chars = 3200 bytes (< 4096 limit)

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string | null {
  try {
    // Support legacy raw JSON payloads seamlessly
    if (encoded.startsWith('{')) return encoded;
    let base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4 !== 0) {
      base64 += '=';
    }
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

function buildCookieAttributes(): string {
  const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
  return isHttps
    ? `max-age=${COOKIE_MAX_AGE_SECONDS}; path=/; SameSite=None; Secure`
    : `max-age=${COOKIE_MAX_AGE_SECONDS}; path=/; SameSite=Lax`;
}

function readRawCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const cookies = document.cookie ? document.cookie.split('; ') : [];
  const prefix = `${encodeURIComponent(name)}=`;
  for (const part of cookies) {
    if (part.startsWith(prefix)) {
      try {
        return decodeURIComponent(part.slice(prefix.length));
      } catch {
        return part.slice(prefix.length);
      }
    }
  }
  return null;
}

function writeRawCookie(name: string, value: string): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const attrs = buildCookieAttributes();
    document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; ${attrs}`;
    if (readRawCookie(name) === value) {
      return true;
    }
    document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; max-age=${COOKIE_MAX_AGE_SECONDS}; path=/; SameSite=Lax`;
    return readRawCookie(name) === value;
  } catch {
    return false;
  }
}

function deleteRawCookie(name: string): void {
  if (typeof document === 'undefined') return;
  const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
  document.cookie = `${encodeURIComponent(name)}=; max-age=0; path=/; SameSite=Lax`;
  if (isHttps) {
    document.cookie = `${encodeURIComponent(name)}=; max-age=0; path=/; SameSite=None; Secure`;
  }
}

export function loadActiveProfileCookie(): ProfileId {
  const fromCookie = readRawCookie(ACTIVE_PROFILE_COOKIE);
  if (fromCookie && (ALPHABET_PROFILES as readonly string[]).includes(fromCookie)) {
    return fromCookie as ProfileId;
  }
  try {
    const fallback = localStorage.getItem(ACTIVE_PROFILE_COOKIE);
    if (fallback && (ALPHABET_PROFILES as readonly string[]).includes(fallback)) {
      return fallback as ProfileId;
    }
  } catch {
    // ignore
  }
  return 'A';
}

export function saveActiveProfileCookie(profileId: ProfileId): void {
  writeRawCookie(ACTIVE_PROFILE_COOKIE, profileId);
  try {
    localStorage.setItem(ACTIVE_PROFILE_COOKIE, profileId);
  } catch {
    // ignore
  }
}

export function readProfileCookiePayload(profileId: ProfileId): string | null {
  const baseName = `${PROFILE_COOKIE_PREFIX}${profileId}`;
  const countStr = readRawCookie(`${baseName}_n`);
  if (countStr) {
    const count = Number.parseInt(countStr, 10);
    if (!Number.isNaN(count) && count > 0) {
      let combined = '';
      for (let i = 0; i < count; i++) {
        const chunk = readRawCookie(`${baseName}_${i}`);
        if (chunk === null) {
          combined = '';
          break;
        }
        combined += chunk;
      }
      if (combined) {
        const decoded = fromBase64Url(combined);
        if (decoded) return decoded;
      }
    }
  }

  try {
    const rawFallback = localStorage.getItem(`${FALLBACK_STORAGE_PREFIX}${profileId}`);
    if (!rawFallback) return null;
    return fromBase64Url(rawFallback) ?? rawFallback;
  } catch {
    return null;
  }
}

export function writeProfileCookiePayload(profileId: ProfileId, payload: string): void {
  const baseName = `${PROFILE_COOKIE_PREFIX}${profileId}`;
  const oldCountStr = readRawCookie(`${baseName}_n`);
  const oldCount = oldCountStr ? Number.parseInt(oldCountStr, 10) : 0;

  const encoded = toBase64Url(payload);
  const chunks: string[] = [];
  for (let i = 0; i < encoded.length; i += CHUNK_SIZE) {
    chunks.push(encoded.slice(i, i + CHUNK_SIZE));
  }
  if (chunks.length === 0) chunks.push('');

  writeRawCookie(`${baseName}_n`, String(chunks.length));
  for (let i = 0; i < chunks.length; i++) {
    writeRawCookie(`${baseName}_${i}`, chunks[i]);
  }

  if (!Number.isNaN(oldCount) && oldCount > chunks.length) {
    for (let i = chunks.length; i < oldCount; i++) {
      deleteRawCookie(`${baseName}_${i}`);
    }
  }

  try {
    localStorage.setItem(`${FALLBACK_STORAGE_PREFIX}${profileId}`, payload);
  } catch {
    // ignore
  }
}

export function deleteProfileCookiePayload(profileId: ProfileId): void {
  const baseName = `${PROFILE_COOKIE_PREFIX}${profileId}`;
  const countStr = readRawCookie(`${baseName}_n`);
  const count = countStr ? Number.parseInt(countStr, 10) : 0;

  deleteRawCookie(`${baseName}_n`);
  const maxClean = !Number.isNaN(count) && count > 0 ? count : 8;
  for (let i = 0; i < maxClean; i++) {
    deleteRawCookie(`${baseName}_${i}`);
  }

  try {
    localStorage.removeItem(`${FALLBACK_STORAGE_PREFIX}${profileId}`);
  } catch {
    // ignore
  }
}

export function hasSavedProfileCookie(profileId: ProfileId): boolean {
  const baseName = `${PROFILE_COOKIE_PREFIX}${profileId}`;
  if (readRawCookie(`${baseName}_n`) !== null) return true;
  try {
    return localStorage.getItem(`${FALLBACK_STORAGE_PREFIX}${profileId}`) !== null;
  } catch {
    return false;
  }
}
