import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Lock, ShieldCheck, WifiOff, X } from 'lucide-react';
import {
  getPrivacyGuardStatus,
  getResourceNetworkTelemetry,
  type ResourceNetworkTelemetry,
} from '../engine';

interface PrivacyBadgeProps {
  lastLatencyMs: number;
  activeRuleCount?: number;
}

export function PrivacyBadge({ lastLatencyMs, activeRuleCount }: PrivacyBadgeProps) {
  const [open, setOpen] = useState(false);
  const [showProof, setShowProof] = useState(false);
  const [guardStatus, setGuardStatus] = useState(() => getPrivacyGuardStatus());
  const [resourceTelemetry, setResourceTelemetry] = useState<ResourceNetworkTelemetry>(() =>
    getResourceNetworkTelemetry()
  );
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setResourceTelemetry(getResourceNetworkTelemetry());
  }, []);

  useEffect(() => {
    if (!open) return;

    const refreshTelemetry = () => {
      setGuardStatus(getPrivacyGuardStatus());
      setResourceTelemetry(getResourceNetworkTelemetry());
    };

    refreshTelemetry();
    const refreshTimer = window.setInterval(refreshTelemetry, 800);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      window.clearInterval(refreshTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open]);

  const handleToggle = () => {
    setGuardStatus(getPrivacyGuardStatus());
    setResourceTelemetry(getResourceNetworkTelemetry());
    setOpen((prev) => !prev);
  };

  const apiCallText = `${resourceTelemetry.outboundApiCallCount} Outbound`;
  const staticAssetText = resourceTelemetry.entriesSupported
    ? `${resourceTelemetry.localStaticAssetCount} Local · ${resourceTelemetry.externalAssetCount} Ext`
    : 'Static Bundle';

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="0 Scan Bytes Uploaded · Local Triage telemetry"
        className="kl-pressable inline-flex min-h-[40px] max-w-full cursor-pointer items-center gap-2 rounded-full border border-[#9B8662]/50 bg-[#214231] px-2.5 py-1.5 text-xs font-medium text-[#EAE7DF] shadow-[inset_0_1px_0_rgba(223,198,155,0.16)] hover:border-[#DFC69B]/75 hover:bg-[#274d3a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] sm:min-h-[36px] sm:px-3.5"
      >
        <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
          <span className="kl-sage-pulse relative inline-flex h-2 w-2 rounded-full bg-[#8BA38C]" />
        </span>
        <Lock className="h-3.5 w-3.5 shrink-0 text-[#DFC69B]" aria-hidden="true" />
        <span
          translate="no"
          className="truncate font-mono text-[11px] font-semibold tracking-tight text-[#EAE7DF] sm:hidden"
        >
          0 Scan Bytes · Local
        </span>
        <span
          translate="no"
          className="hidden truncate font-mono text-[11px] font-semibold tracking-tight text-[#EAE7DF] sm:inline"
        >
          0 Scan Bytes Uploaded
        </span>
        <span className="hidden text-[#9B8662] md:inline" aria-hidden="true">
          &middot;
        </span>
        <span className="hidden text-xs font-medium text-[#EAE7DF] md:inline">Local Triage</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Swiss Vault Telemetry Inspector"
          className="kl-popover fixed inset-x-3 top-16 z-50 w-auto max-w-[calc(100vw-1.5rem)] rounded-lg border border-[#9B8662]/42 bg-[#1D1C1C] p-4 shadow-[0_20px_50px_rgba(0,0,0,0.75)] sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2.5 sm:w-96 sm:max-w-[calc(100vw-2rem)]"
        >
          <div className="flex items-start justify-between gap-3 border-b border-[#9B8662]/25 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#9B8662]/40 bg-[#214231] text-[#DFC69B]">
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              </div>
              <div>
                <p className="font-serif-display text-lg font-semibold leading-tight tracking-tight text-[#EAE7DF]">
                  Vault Telemetry Inspector
                </p>
                <p className="mt-0.5 text-xs text-[#C7A67B]">
                  0 Scan Bytes Uploaded &middot; Local Triage
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close telemetry popover"
              className="kl-pressable flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded border border-[#9B8662]/30 bg-[#282728] text-[#B8B2A7] hover:border-[#C7A67B] hover:text-[#EAE7DF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <dl className="mt-3.5 grid grid-cols-2 divide-x divide-y divide-[#9B8662]/22 overflow-hidden rounded border border-[#9B8662]/28 bg-[#141313] text-xs">
            <div className="p-3">
              <dt className="text-xs text-[#B8B2A7]">Scan API / XHR Calls</dt>
              <dd className="mt-1 font-mono text-sm font-semibold text-[#8BA38C] tabular-nums">
                {apiCallText}
              </dd>
            </div>
            <div className="p-3">
              <dt className="text-xs text-[#B8B2A7]">Scan Latency</dt>
              <dd className="mt-1 font-mono text-sm font-semibold text-[#DFC69B] tabular-nums">
                {lastLatencyMs.toFixed(2)} ms
              </dd>
            </div>
            <div className="p-3">
              <dt className="text-xs text-[#B8B2A7]">App Static Assets</dt>
              <dd className="mt-1 font-mono text-xs font-medium text-[#EAE7DF] tabular-nums">
                {staticAssetText}
              </dd>
            </div>
            <div className="p-3">
              <dt className="text-xs text-[#B8B2A7]">CSP &amp; Local Rules</dt>
              <dd className="mt-1 flex items-center gap-1.5 font-mono text-xs font-medium text-[#8BA38C] tabular-nums">
                <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {guardStatus.cspEnforced ? "connect-src 'none'" : 'Guard'}
                {activeRuleCount !== undefined ? ` · ${activeRuleCount}` : ''}
              </dd>
            </div>
          </dl>

          {guardStatus.blockedAttempts > 0 ? (
            <div className="mt-3 rounded border border-[#C76B53]/45 bg-[#6D3628]/45 px-3 py-2 text-xs leading-relaxed text-[#EAE7DF]">
              Runtime privacy guard intercepted{' '}
              <span className="font-mono font-semibold text-[#CFA681] tabular-nums">
                {guardStatus.blockedAttempts}
              </span>{' '}
              outbound attempt{guardStatus.blockedAttempts === 1 ? '' : 's'}.
            </div>
          ) : (
            <div className="mt-3 rounded border border-[#8BA38C]/35 bg-[#214231]/60 px-3 py-2 text-xs leading-relaxed text-[#EAE7DF]">
              0 scan bytes uploaded by the app. Cloudflare still receives ordinary static-asset
              HTTP requests and delivery metadata (such as IP address, requested asset, and timing);
              message text, URLs, and file bytes stay in browser memory during local triage.
            </div>
          )}

          <div className="mt-3">
            <button
              type="button"
              onClick={() => setShowProof((prev) => !prev)}
              aria-expanded={showProof}
              className="kl-pressable flex min-h-[38px] w-full cursor-pointer items-center justify-between gap-2 rounded border border-[#9B8662]/30 bg-[#282728] px-3 py-2 text-xs font-medium text-[#EAE7DF] hover:border-[#C7A67B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
            >
              <span>Inspect Resource &amp; Runtime Proof</span>
              <ChevronDown
                aria-hidden="true"
                className={`h-3.5 w-3.5 shrink-0 text-[#C7A67B] transition-transform duration-200 ${
                  showProof ? 'rotate-180' : ''
                }`}
              />
            </button>
            <div className="kl-accordion-grid" data-open={showProof ? 'true' : 'false'}>
              <div className="kl-accordion-inner">
                <p className="mt-2 rounded border border-[#9B8662]/22 bg-[#141313] p-2.5 text-xs leading-relaxed text-[#B8B2A7]">
                  Live telemetry queries <code className="text-[#DFC69B]">performance.getEntriesByType(&apos;resource&apos;)</code>{' '}
                  to separate local bundled assets ({resourceTelemetry.localStaticAssetCount}) from
                  outbound scan calls ({resourceTelemetry.outboundApiCallCount}). Runtime guard wraps{' '}
                  <code className="text-[#DFC69B]">fetch</code>, <code className="text-[#DFC69B]">sendBeacon</code>,{' '}
                  <code className="text-[#DFC69B]">XMLHttpRequest</code>, <code className="text-[#DFC69B]">WebSocket</code>, and{' '}
                  <code className="text-[#DFC69B]">EventSource</code> alongside CSP{' '}
                  <code className="text-[#DFC69B]">connect-src &apos;none&apos;</code>.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
