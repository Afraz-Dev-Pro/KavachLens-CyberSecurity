export interface PrivacyGuardStatus {
  installed: boolean;
  cspEnforced: boolean;
  blockedAttempts: number;
  lastBlockedTarget: string | null;
}

export interface ResourceNetworkTelemetry {
  totalResourceCount: number;
  localStaticAssetCount: number;
  externalAssetCount: number;
  outboundApiCallCount: number;
  localTransferBytes: number;
  scanBytesUploaded: 0;
  entriesSupported: boolean;
}

export interface GuardableGlobal {
  fetch?: (...args: unknown[]) => unknown;
  navigator?: {
    sendBeacon?: (url: string | URL, data?: unknown) => boolean;
  };
  XMLHttpRequest?: unknown;
  WebSocket?: unknown;
  EventSource?: unknown;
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

export function isAllowedDevLocalTarget(target: string, isDev: boolean): boolean {
  if (!isDev) return false;
  const trimmed = target.trim();
  if (!trimmed) return false;

  // Reject protocol-relative URLs (//evil.example) and backslash variants (/\evil.example)
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return false;
  }

  if (trimmed.startsWith('/')) {
    return true;
  }

  try {
    const parsed = new URL(trimmed);
    const isLocalHost = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    const isAllowedProto = parsed.protocol === 'http:' || parsed.protocol === 'ws:';
    return isLocalHost && isAllowedProto;
  } catch {
    return false;
  }
}

function recordBlocked(target: string): void {
  blockedAttempts += 1;
  lastBlockedTarget = target;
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
 * Installs a client-side outbound network blocker confirming zero external API calls
 * across fetch, sendBeacon, XMLHttpRequest, WebSocket, and EventSource.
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
      recordBlocked(target);
      return Promise.reject(
        new Error(`KavachLens PrivacyGuard blocked outbound fetch: ${target}`)
      );
    }) as GuardableGlobal['fetch'];

    if (scope.navigator && typeof scope.navigator.sendBeacon === 'function') {
      const originalBeacon = scope.navigator.sendBeacon.bind(scope.navigator);
      scope.navigator.sendBeacon = (url: string | URL, data?: unknown) => {
        const target = extractTarget(url);
        if (isAllowedDevLocalTarget(target, isDev)) {
          return originalBeacon(url, data);
        }
        recordBlocked(target);
        return false;
      };
    }

    if (typeof scope.XMLHttpRequest === 'function') {
      const OriginalXhr = scope.XMLHttpRequest as new () => {
        open: (method: string, url: string | URL, ...args: unknown[]) => void;
        send?: (...args: unknown[]) => void;
      };

      const GuardedXhr = function GuardedXMLHttpRequest() {
        const instance = new OriginalXhr();
        const originalOpen = instance.open.bind(instance);
        const originalSend = instance.send?.bind(instance);
        let targetAllowed = false;
        let lastTarget = 'unknown-xhr-target';

        instance.open = (method: string, url: string | URL, ...args: unknown[]) => {
          const target = extractTarget(url);
          lastTarget = target;
          if (isAllowedDevLocalTarget(target, isDev)) {
            targetAllowed = true;
            return originalOpen(method, url, ...args);
          }
          targetAllowed = false;
          recordBlocked(target);
          throw new Error(`KavachLens PrivacyGuard blocked outbound XMLHttpRequest: ${target}`);
        };

        if (originalSend) {
          instance.send = (...args: unknown[]) => {
            if (!targetAllowed) {
              recordBlocked(lastTarget);
              throw new Error(
                `KavachLens PrivacyGuard blocked outbound XMLHttpRequest send: ${lastTarget}`
              );
            }
            return originalSend(...args);
          };
        }

        return instance;
      };

      GuardedXhr.prototype = OriginalXhr.prototype;
      scope.XMLHttpRequest = GuardedXhr;
    }

    if (typeof scope.WebSocket === 'function') {
      const OriginalWebSocket = scope.WebSocket as new (
        url: string | URL,
        protocols?: string | string[]
      ) => unknown;

      const GuardedWebSocket = function GuardedWS(
        url: string | URL,
        protocols?: string | string[]
      ) {
        const target = extractTarget(url);
        if (isAllowedDevLocalTarget(target, isDev)) {
          return protocols !== undefined
            ? new OriginalWebSocket(url, protocols)
            : new OriginalWebSocket(url);
        }
        recordBlocked(target);
        throw new Error(`KavachLens PrivacyGuard blocked outbound WebSocket: ${target}`);
      };

      GuardedWebSocket.prototype = OriginalWebSocket.prototype;
      scope.WebSocket = GuardedWebSocket;
    }

    if (typeof scope.EventSource === 'function') {
      const OriginalEventSource = scope.EventSource as new (
        url: string | URL,
        init?: unknown
      ) => unknown;

      const GuardedEventSource = function GuardedES(
        url: string | URL,
        init?: unknown
      ) {
        const target = extractTarget(url);
        if (isAllowedDevLocalTarget(target, isDev)) {
          return init !== undefined
            ? new OriginalEventSource(url, init)
            : new OriginalEventSource(url);
        }
        recordBlocked(target);
        throw new Error(`KavachLens PrivacyGuard blocked outbound EventSource: ${target}`);
      };

      GuardedEventSource.prototype = OriginalEventSource.prototype;
      scope.EventSource = GuardedEventSource;
    }
  }

  return getPrivacyGuardStatus(scope.document);
}

/**
 * Reads live browser Resource Timing entries to distinguish bundled local static assets
 * from zero outbound scan API / XHR / fetch / beacon calls.
 */
export function getResourceNetworkTelemetry(): ResourceNetworkTelemetry {
  if (
    typeof performance === 'undefined' ||
    typeof performance.getEntriesByType !== 'function'
  ) {
    return {
      totalResourceCount: 0,
      localStaticAssetCount: 0,
      externalAssetCount: 0,
      outboundApiCallCount: 0,
      localTransferBytes: 0,
      scanBytesUploaded: 0,
      entriesSupported: false,
    };
  }

  const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
  const currentOrigin =
    typeof window !== 'undefined' && window.location ? window.location.origin : '';

  let localStaticAssetCount = 0;
  let externalAssetCount = 0;
  let outboundApiCallCount = 0;
  let localTransferBytes = 0;

  for (const entry of entries) {
    const name = entry.name ?? '';
    let isLocal = false;

    if (name.startsWith('data:') || name.startsWith('blob:') || name.startsWith('/')) {
      isLocal = !name.startsWith('//');
    } else if (currentOrigin) {
      try {
        isLocal = new URL(name).origin === currentOrigin;
      } catch {
        isLocal = false;
      }
    }

    const initiator = (entry.initiatorType ?? '').toLowerCase();
    const isDynamicChannel =
      initiator === 'fetch' ||
      initiator === 'xmlhttprequest' ||
      initiator === 'beacon';

    if (isLocal) {
      localStaticAssetCount += 1;
      if (typeof entry.transferSize === 'number' && entry.transferSize > 0) {
        localTransferBytes += entry.transferSize;
      }
      if (isDynamicChannel && !import.meta.env?.DEV) {
        outboundApiCallCount += 1;
      }
    } else {
      externalAssetCount += 1;
      outboundApiCallCount += isDynamicChannel ? 1 : 0;
    }
  }

  return {
    totalResourceCount: entries.length,
    localStaticAssetCount,
    externalAssetCount,
    outboundApiCallCount,
    localTransferBytes,
    scanBytesUploaded: 0,
    entriesSupported: true,
  };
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
