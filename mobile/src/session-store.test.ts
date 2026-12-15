import { describe, expect, it, vi } from 'vitest';
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => 'web' } }));
vi.mock('@aparajita/capacitor-secure-storage', () => ({ SecureStorage: {} }));
import { createSessionStore, nativeSessionVault, type SessionVault } from './session-store';

const ORIGIN = 'https://agentproof-pearl.vercel.app', TOKEN = 'apm_' + 'a'.repeat(43), KEY = 'agentproof.mobile-session.v1';
function memoryVault() {
  const data = new Map<string, string>();
  const vault: SessionVault = { getItem: vi.fn(async key => data.get(key) ?? null), setItem: vi.fn(async (key, value) => { data.set(key, value); }), removeItem: vi.fn(async key => { data.delete(key); }) };
  return { data, vault };
}

describe('mobile session store', () => {
  it('stores only the origin-bound mobile bearer and restores it for the same origin', async () => {
    const { data, vault } = memoryVault(); const store = createSessionStore(vault);
    await store.save(ORIGIN, TOKEN);
    expect([...data.entries()]).toEqual([[KEY, JSON.stringify({ origin: ORIGIN, token: TOKEN })]]);
    expect(await store.load(ORIGIN)).toBe(TOKEN);
  });

  it('refuses to store anything that is not a mobile bearer', async () => {
    const { data, vault } = memoryVault(); const store = createSessionStore(vault);
    for (const value of ['', 'apm_short', 'gho_' + 'a'.repeat(43), TOKEN + 'x']) await store.save(ORIGIN, value);
    expect(data.size).toBe(0);
  });

  it('erases foreign-origin, malformed or unreadable data and reports signed out', async () => {
    for (const raw of [JSON.stringify({ origin: 'https://other.example', token: TOKEN }), 'not json', JSON.stringify({ origin: ORIGIN, token: 'apm_bad' })]) {
      const { data, vault } = memoryVault(); data.set(KEY, raw);
      expect(await createSessionStore(vault).load(ORIGIN)).toBeNull(); expect(data.size).toBe(0);
    }
    const { data, vault } = memoryVault(); data.set(KEY, 'x'); vi.mocked(vault.getItem).mockRejectedValueOnce(new Error('key invalidated'));
    expect(await createSessionStore(vault).load(ORIGIN)).toBeNull(); expect(data.size).toBe(0);
  });

  it('keeps call order so an erase is never overtaken by an earlier save', async () => {
    const { data, vault } = memoryVault(); const store = createSessionStore(vault);
    let release!: () => void;
    vi.mocked(vault.setItem).mockImplementationOnce(async (key, value) => { await new Promise<void>(r => { release = r; }); data.set(key, value); });
    const save = store.save(ORIGIN, TOKEN); const erase = store.erase();
    await Promise.resolve(); release(); await Promise.all([save, erase]);
    expect(data.size).toBe(0);
  });

  it('times out a hung storage call without erasing and still runs later calls', async () => {
    vi.useFakeTimers();
    try {
      const { data, vault } = memoryVault(); data.set(KEY, JSON.stringify({ origin: ORIGIN, token: TOKEN }));
      vi.mocked(vault.getItem).mockImplementationOnce(() => new Promise(() => {}));
      const store = createSessionStore(vault, 100);
      const load = store.load(ORIGIN); await vi.advanceTimersByTimeAsync(100);
      expect(await load).toBeNull(); expect(data.size).toBe(1);
      await store.erase(); expect(data.size).toBe(0);
    } finally { vi.useRealTimers(); }
  });

  it('does not persist anything outside a native platform', async () => {
    expect(nativeSessionVault('web')).toBeNull();
    expect(nativeSessionVault('android')).not.toBeNull();
    const store = createSessionStore(null);
    await store.save(ORIGIN, TOKEN); expect(await store.load(ORIGIN)).toBeNull();
  });
});
