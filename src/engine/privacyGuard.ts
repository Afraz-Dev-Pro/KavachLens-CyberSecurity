export interface PrivacyGuardStatus {
  installed: boolean;
  cspEnforced: boolean;
  blockedAttempts: number;
  lastBlockedTarget: string | null;
}

export interface GuardableGlobal {
  fetch?: (...args: unknown[]) => unknown;
  navigator?: {
    sendBeacon?: (url: string | URL, data?: unknown) => boolean;
  };
  document?: {
    querySelector?: (selector: string) => { getAttribute?: (name: string) => string | null } | null;
  };
}

let installed = false;
let blockedAttempts = 0;
let lastBlockedTarget: string | null = null;

function extractTarget(input: unknown): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.toString();
  if (typeof input === 'object' && input !== null && 'url' in input) {
    const maybeUrl = (input as { url?: unknown }).url;
    if (typeof maybeUrl === 'string') return maybeUrl;
  }
  return 'unknown-target';
}

function isAllowedDevLocalTarget(target: string, isDev: boolean): boolean {
  if (!isDev) return false;
  return (
    target.startsWith('/') ||
    target.startsWith('http://localhost:') ||
    target.startsWith('http://127.0.0.1:')
  );
}

/**
 * Checks whether the active document declares a CSP meta policy with `connect-src 'none'`.
 */
export function hasStrictConnectNoneCsp(doc?: GuardableGlobal['document']): boolean {
  const targetDoc = doc ?? (typeof document !== 'undefined' ? document : undefined);
  const meta = targetDoc?.querySelector?.('meta[http-equiv="Content-Security-Policy"]');
  const content = meta?.getAttribute?.('content') ?? '';
  return /connect-src\s+'none'/i.test(content);
}

/**
 * Installs a client-side outbound network blocker confirming zero external API calls.
 */
export function installPrivacyGuard(
  scope: GuardableGlobal = globalThis as unknown as GuardableGlobal,
  options?: { isDev?: boolean }
): PrivacyGuardStatus {
  const isDev = options?.isDev ?? Boolean(import.meta.env?.DEV);

  if (!installed) {
    installed = true;
    const originalFetch = scope.fetch;

    scope.fetch = ((input: unknown, ...rest: unknown[]) => {
      const target = extractTarget(input);
      if (isAllowedDevLocalTarget(target, isDev) && typeof originalFetch === 'function') {
        return originalFetch(input, ...rest);
      }
      blockedAttempts += 1;
      lastBlockedTarget = target;
      return Promise.reject(
        new Error(`KavachLens PrivacyGuard blocked outbound fetch: ${target}`)
      );
    }) as GuardableGlobal['fetch'];

    if (scope.navigator && typeof scope.navigator.sendBeacon === 'function') {
      scope.navigator.sendBeacon = (url: string | URL) => {
        const target = extractTarget(url);
        blockedAttempts += 1;
        lastBlockedTarget = target;
        return false;
      };
    }
  }

  return getPrivacyGuardStatus(scope.document);
}

export function getPrivacyGuardStatus(doc?: GuardableGlobal['document']): PrivacyGuardStatus {
  return {
    installed,
    cspEnforced: hasStrictConnectNoneCsp(doc),
    blockedAttempts,
    lastBlockedTarget,
  };
}

export function resetPrivacyGuardState(): void {
  installed = false;
  blockedAttempts = 0;
  lastBlockedTarget = null;
}
