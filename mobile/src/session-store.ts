import { Capacitor } from '@capacitor/core';
import { SecureStorage } from '@aparajita/capacitor-secure-storage';

/** OS-backed key/value storage: Android Keystore (AES-GCM) or the iOS Keychain. */
export type SessionVault = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};
export type SessionStore = ReturnType<typeof createSessionStore>;

const KEY = 'agentproof.mobile-session.v1';
/** A storage call that never answers must not hold the app on loading or block later erases. */
export const SESSION_STORAGE_TIMEOUT_MS = 5000;
const TIMED_OUT = Symbol('timed out');
const TOKEN = /^apm_[A-Za-z0-9_-]{43}$/;

/**
 * Keeps only what restores a sign-in: the opaque mobile bearer and the server origin it was
 * issued by. Operations run in call order, so an erase is never overtaken by an older save.
 * Unreadable, malformed or foreign-origin data is erased and treated as signed out; a read
 * that times out is treated as signed out without erasing.
 */
export function createSessionStore(vault: SessionVault | null, timeoutMs = SESSION_STORAGE_TIMEOUT_MS) {
  let tail: Promise<unknown> = Promise.resolve();
  const queue = <T>(work: () => Promise<T>): Promise<T | typeof TIMED_OUT> => {
    const bounded = () => new Promise<T | typeof TIMED_OUT>((resolve, reject) => {
      const timer = setTimeout(() => resolve(TIMED_OUT), timeoutMs);
      work().then(resolve, reject).finally(() => clearTimeout(timer));
    });
    const next = tail.then(bounded, bounded);
    tail = next.catch(() => undefined);
    return next;
  };
  const erase = async () => { await queue(async () => { await vault?.removeItem(KEY).catch(() => undefined); }); };
  return {
    async load(origin: string): Promise<string | null> {
      if (!vault) return null;
      const raw = await queue(() => vault.getItem(KEY)).catch(() => undefined);
      if (raw === null || raw === TIMED_OUT) return null;
      const stored = parse(raw);
      if (stored && stored.origin === origin) return stored.token;
      await erase();
      return null;
    },
    async save(origin: string, token: string) {
      await queue(async () => {
        if (vault && TOKEN.test(token)) await vault.setItem(KEY, JSON.stringify({ origin, token })).catch(() => undefined);
      });
    },
    erase
  };
}

function parse(raw: string | undefined): { origin: string; token: string } | null {
  try {
    const value = JSON.parse(raw ?? '') as { origin?: unknown; token?: unknown };
    return typeof value?.origin === 'string' && typeof value.token === 'string' && TOKEN.test(value.token) ? { origin: value.origin, token: value.token } : null;
  } catch { return null; }
}

/** Native platforms only: the plugin's web fallback is localStorage, which is not secure storage. */
export function nativeSessionVault(platform = Capacitor.getPlatform()): SessionVault | null {
  if (platform !== 'android' && platform !== 'ios') return null;
  return {
    getItem: key => SecureStorage.getItem(key),
    setItem: (key, value) => SecureStorage.setItem(key, value),
    removeItem: key => SecureStorage.removeItem(key)
  };
}

let shared: SessionStore | null = null;
export function nativeSessionStore(): SessionStore { return shared ??= createSessionStore(nativeSessionVault()); }
export function resetNativeSessionStoreForTests() { shared = null; }
