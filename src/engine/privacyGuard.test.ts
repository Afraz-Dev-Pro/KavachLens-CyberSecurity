import { describe, it, expect, beforeEach } from 'vitest';
import {
  getPrivacyGuardStatus,
  hasStrictConnectNoneCsp,
  installPrivacyGuard,
  resetPrivacyGuardState,
  type GuardableGlobal,
} from './privacyGuard';

describe('privacyGuard', () => {
  beforeEach(() => {
    resetPrivacyGuardState();
  });

  it('blocks outbound fetch calls and increments blockedAttempts in production mode', async () => {
    const fakeGlobal: GuardableGlobal & {
      fetch: (...args: unknown[]) => Promise<unknown>;
      navigator: { sendBeacon: (url: string | URL, data?: unknown) => boolean };
    } = {
      fetch: async () => ({ ok: true }),
      navigator: {
        sendBeacon: () => true,
      },
      document: {
        querySelector: () => ({
          getAttribute: () => "default-src 'self'; connect-src 'none';",
        }),
      },
    };

    const status = installPrivacyGuard(fakeGlobal, { isDev: false });
    expect(status.installed).toBe(true);
    expect(status.cspEnforced).toBe(true);
    expect(status.blockedAttempts).toBe(0);

    await expect(fakeGlobal.fetch('https://evil.example.com/collect')).rejects.toThrow(
      /KavachLens PrivacyGuard blocked outbound fetch/
    );

    const beaconAllowed = fakeGlobal.navigator.sendBeacon('https://tracker.example/log');
    expect(beaconAllowed).toBe(false);

    const updated = getPrivacyGuardStatus(fakeGlobal.document);
    expect(updated.blockedAttempts).toBe(2);
    expect(updated.lastBlockedTarget).toBe('https://tracker.example/log');
  });

  it('detects whether strict connect-src none CSP is present', () => {
    const withCsp = {
      querySelector: () => ({
        getAttribute: () => "default-src 'self'; connect-src 'none';",
      }),
    };
    const withoutCsp = {
      querySelector: () => null,
    };

    expect(hasStrictConnectNoneCsp(withCsp)).toBe(true);
    expect(hasStrictConnectNoneCsp(withoutCsp)).toBe(false);
  });
});
