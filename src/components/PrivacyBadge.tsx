import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Cpu, Lock, ShieldCheck, WifiOff, X } from 'lucide-react';
import { getPrivacyGuardStatus } from '../engine/index';

export interface PrivacyBadgeProps {
  /** Synchronous analysis latency in milliseconds for the latest scan. */
  lastLatencyMs: number;
  /** Number of active rules evaluated locally. */
  activeRuleCount: number;
}

export function PrivacyBadge({ lastLatencyMs, activeRuleCount }: PrivacyBadgeProps) {
  const [open, setOpen] = useState(false);
  const [showExecutionDetails, setShowExecutionDetails] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const guardStatus = getPrivacyGuardStatus();

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Inspect 0 Bytes Sent local privacy telemetry"
        className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-200 shadow-[0_0_20px_rgba(16,185,129,0.16)] backdrop-blur-md transition hover:border-emerald-300/70 hover:bg-emerald-500/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
      >
        <span className="relative flex h-2 w-2" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
        </span>
        <Lock className="h-3.5 w-3.5 text-emerald-300" />
        <span className="whitespace-nowrap">
          0 Bytes Sent <span className="hidden sm:inline text-emerald-300/90">· 100% Local</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-emerald-300/80 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Local Execution & Zero-Network Telemetry"
          className="fixed inset-x-3 top-16 z-50 rounded-2xl border border-emerald-500/30 bg-slate-950/95 p-4 shadow-2xl shadow-black/70 backdrop-blur-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2.5 sm:w-88"
        >
          <div className="flex items-start justify-between gap-3 border-b border-slate-800/80 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/15 text-emerald-300">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-100">Zero-Network Privacy Lock</p>
                <p className="text-xs text-emerald-300/90">Strictly offline in browser memory</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close privacy telemetry panel"
              className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <dl className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-2.5">
              <dt className="text-slate-400">Outbound Network</dt>
              <dd className="mt-1 font-mono text-sm font-semibold text-emerald-300">
                0 calls · 0 B
              </dd>
            </div>
            <div className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-2.5">
              <dt className="text-slate-400">Last Scan Latency</dt>
              <dd className="mt-1 font-mono text-sm font-semibold text-cyan-300">
                {lastLatencyMs.toFixed(2)} ms
              </dd>
            </div>
            <div className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-2.5">
              <dt className="text-slate-400">Offline Policy</dt>
              <dd className="mt-1 inline-flex items-center gap-1 font-medium text-emerald-200">
                <WifiOff className="h-3.5 w-3.5 text-emerald-400" />
                {guardStatus.cspEnforced ? "connect-src 'none'" : 'Guard Enforced'}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-2.5">
              <dt className="text-slate-400">Active Rules</dt>
              <dd className="mt-1 inline-flex items-center gap-1 font-mono text-sm font-medium text-slate-200">
                <Cpu className="h-3.5 w-3.5 text-cyan-400" />
                {activeRuleCount} local
              </dd>
            </div>
          </dl>

          {guardStatus.blockedAttempts > 0 && (
            <p className="mt-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-200">
              Runtime guard intercepted {guardStatus.blockedAttempts} blocked call attempt(s).
            </p>
          )}

          <div className="mt-3">
            <button
              type="button"
              onClick={() => setShowExecutionDetails((prev) => !prev)}
              className="w-full rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-3 py-2 text-left text-xs font-medium text-cyan-200 transition hover:border-cyan-400/60 hover:bg-cyan-500/15"
            >
              {showExecutionDetails
                ? 'Hide how local execution works'
                : 'How local execution protects your data'}
            </button>

            {showExecutionDetails && (
              <div className="mt-2.5 space-y-1.5 rounded-xl border border-slate-800 bg-slate-900/80 p-3 text-xs leading-relaxed text-slate-300">
                <p>
                  Every SMS, OTP alert, UPI link, and URL is inspected synchronously on your device
                  via deterministic rule matching, Unicode homoglyph X-Ray, and URL anatomy slicing.
                </p>
                <p className="text-slate-400">
                  Browser CSP (<code className="text-emerald-300">connect-src &apos;none&apos;</code>)
                  and the runtime privacy guard block external <code className="text-cyan-300">fetch</code>{' '}
                  or beacon transmissions so sensitive messages never leave your browser.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default PrivacyBadge;
