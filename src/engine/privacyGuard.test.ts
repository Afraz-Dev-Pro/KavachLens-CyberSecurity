import { describe, it, expect, beforeEach } from 'vitest';
import {
  getPrivacyGuardStatus,
  getResourceNetworkTelemetry,
  hasStrictConnectNoneCsp,
  installPrivacyGuard,
  isAllowedDevLocalTarget,
  resetPrivacyGuardState,
  type GuardableGlobal,
} from './privacyGuard';

describe('privacyGuard', () => {
  beforeEach(() => {
    resetPrivacyGuardState();
  });

  it('blocks outbound fetch, sendBeacon, XMLHttpRequest, WebSocket, and EventSource in production mode', async () => {
    class MockXhr {
      open(_method: string, _url: string | URL) {}
      send() {}
    }
    class MockWebSocket {
      constructor(_url: string | URL) {}
    }
    class MockEventSource {
      constructor(_url: string | URL) {}
    }

    const fakeGlobal: GuardableGlobal & {
      fetch: (...args: unknown[]) => Promise<unknown>;
      navigator: { sendBeacon: (url: string | URL, data?: unknown) => boolean };
      XMLHttpRequest: new () => { open: (m: string, u: string | URL) => void; send: () => void };
      WebSocket: new (url: string | URL) => unknown;
      EventSource: new (url: string | URL) => unknown;
    } = {
      fetch: async () => ({ ok: true }),
      navigator: {
        sendBeacon: () => true,
      },
      XMLHttpRequest: MockXhr,
      WebSocket: MockWebSocket,
      EventSource: MockEventSource,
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

    const xhr = new fakeGlobal.XMLHttpRequest();
    expect(() => xhr.open('POST', 'https://evil.example/api')).toThrow(
      /blocked outbound XMLHttpRequest/
    );

    expect(() => new fakeGlobal.WebSocket('wss://evil.example/ws')).toThrow(
      /blocked outbound WebSocket/
    );

    expect(() => new fakeGlobal.EventSource('https://evil.example/sse')).toThrow(
      /blocked outbound EventSource/
    );

    const updated = getPrivacyGuardStatus(fakeGlobal.document);
    expect(updated.blockedAttempts).toBe(5);
    expect(updated.lastBlockedTarget).toBe('https://evil.example/sse');
  });

  it('rejects protocol-relative // and spoofing localhost URLs even in dev mode', () => {
    expect(isAllowedDevLocalTarget('/assets/main.js', true)).toBe(true);
    expect(isAllowedDevLocalTarget('http://localhost:5173/src/main.tsx', true)).toBe(true);
    expect(isAllowedDevLocalTarget('ws://127.0.0.1:5173/', true)).toBe(true);

    expect(isAllowedDevLocalTarget('//evil.example/leak', true)).toBe(false);
    expect(isAllowedDevLocalTarget('/\\evil.example/leak', true)).toBe(false);
    expect(isAllowedDevLocalTarget('http://localhost:5173.evil.example/leak', true)).toBe(false);
    expect(isAllowedDevLocalTarget('/assets/main.js', false)).toBe(false);
  });

  it('reads resource telemetry cleanly without hardcoding requests', () => {
    const telemetry = getResourceNetworkTelemetry();
    expect(telemetry.scanBytesUploaded).toBe(0);
    expect(telemetry.outboundApiCallCount).toBe(0);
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
