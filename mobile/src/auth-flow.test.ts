import { describe, expect, it } from 'vitest';
import { createLoginAttempt, resolveInstallLink, resolveLoginLink } from './auth-flow';

const pending = { verifier: 'v'.repeat(64) };
const code = 'a'.repeat(43);
describe('mobile login link and logout state', () => {
  it('only exchanges the expected callback with a pending verifier', () => {
    expect(resolveLoginLink(`agentproof://auth/callback?code=${code}`, pending)).toEqual({ kind: 'exchange', code, verifier: pending.verifier });
    expect(resolveLoginLink(`agentproof://auth/callback?code=${code}`, null)).toEqual({ kind: 'ignored' });
  });
  it('keeps pending login for unrelated links and cancels only its callback', () => {
    expect(resolveLoginLink('agentproof://reports/callback?code=x', pending)).toEqual({ kind: 'ignored' });
    expect(resolveLoginLink('https://other.example/?code=x', pending)).toEqual({ kind: 'ignored' });
    expect(resolveLoginLink('agentproof://auth/callback?error=access_denied', pending)).toEqual({ kind: 'cancelled' });
  });
  it('keeps one login attempt active through browser return and exchange', () => {
    const login = createLoginAttempt();
    expect(login.begin()).toBe(true);
    expect(login.begin()).toBe(false);
    login.setVerifier(pending.verifier);
    expect(login.callback('agentproof://unrelated')).toEqual({ kind: 'ignored' });
    expect(login.active()).toBe(true);
    expect(login.callback(`agentproof://auth/callback?code=${code}`)).toEqual({ kind: 'exchange', code, verifier: pending.verifier });
    expect(login.browserFinished()).toBe(false);
    expect(login.begin()).toBe(false);
    login.finish();
    expect(login.active()).toBe(false);
    expect(login.begin()).toBe(true);
  });
  it('unlocks login when the browser closes or the callback fails', () => {
    const login = createLoginAttempt();
    expect(login.begin()).toBe(true);
    login.setVerifier(pending.verifier);
    expect(login.browserFinished()).toBe(true);
    expect(login.active()).toBe(false);
    expect(login.begin()).toBe(true);
    login.setVerifier(pending.verifier);
    expect(login.callback('agentproof://auth/callback?error=access_denied')).toEqual({ kind: 'cancelled' });
    expect(login.active()).toBe(false);
  });
});

describe('resolveInstallLink', () => {
  it('accepts only the GitHub setup return with a numeric installation id', () => {
    expect(resolveInstallLink('agentproof://github/installed?installation_id=321')).toEqual({ kind: 'installed', installationId: '321' });
    expect(resolveInstallLink('agentproof://github/installed?result=invalid')).toEqual({ kind: 'invalid' });
    expect(resolveInstallLink('agentproof://github/installed?installation_id=1;drop')).toEqual({ kind: 'invalid' });
    expect(resolveInstallLink('agentproof://auth/callback?code=x')).toEqual({ kind: 'ignored' });
    expect(resolveInstallLink('https://github.com/installed?installation_id=321')).toEqual({ kind: 'ignored' });
  });
});
