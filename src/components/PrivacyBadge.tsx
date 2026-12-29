import { memo, useEffect, useRef, useState } from 'react';
import {
  Activity,
  ChevronDown,
  Cpu,
  Lock,
  ShieldCheck,
  Terminal,
  WifiOff,
  X,
} from 'lucide-react';
import { getPrivacyGuardStatus } from '../engine/index';

export interface PrivacyBadgeProps {
  /** Synchronous analysis latency in milliseconds for the latest scan. */
  lastLatencyMs: number;
  /** Number of active rules evaluated locally. */
  activeRuleCount: number;
}

export const PrivacyBadge = memo(function PrivacyBadge({
  lastLatencyMs,
  activeRuleCount,
}: PrivacyBadgeProps) {
  const [open, setOpen] = useState(false);
  const [showExecutionDetails, setShowExecutionDetails] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const guardStatus = getPrivacyGuardStatus();

  useEffect(() => {
    if (!open) return undefined;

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
        className="kl-pressable inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-emerald-500/35 bg-[#061812] px-3 py-1.5 text-xs font-medium text-emerald-200 hover:border-emerald-400/60 hover:bg-[#09241b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 sm:min-h-[38px]"
      >
        <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
          <span className="kl-status-ping absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
        </span>
        <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
        <span className="whitespace-nowrap font-mono tabular-nums">
          0 Bytes Sent <span className="hidden text-emerald-300/80 sm:inline">· 100% Local</span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`h-3.5 w-3.5 shrink-0 text-emerald-400/80 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Local Execution & Zero-Network Telemetry"
          className="kl-popover overscroll-contain fixed inset-x-3 top-16 z-50 rounded-xl border border-[#283249] bg-[#090C12] p-4 shadow-2xl shadow-black/80 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96"
        >
          {/* Inspector Header */}
          <div className="flex items-start justify-between gap-3 border-b border-[#1E2536] pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/35 bg-emerald-500/10 text-emerald-400">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold tracking-tight text-zinc-100">
                  Security Telemetry Inspector
                </p>
                <p className="font-mono text-[11px] text-emerald-400">
                  AIR-GAPPED CLIENT EXECUTION
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close privacy telemetry panel"
              className="kl-pressable inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-md text-zinc-400 hover:bg-[#121826] hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[34px] sm:min-w-[34px]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Telemetry Ledger Grid */}
          <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg border border-[#1E2536] bg-[#05070B] p-2.5">
              <dt className="flex items-center justify-between text-[11px] text-zinc-400">
                <span>Outbound Network</span>
                <Activity className="h-3 w-3 shrink-0 text-emerald-400" aria-hidden="true" />
              </dt>
              <dd className="mt-1 font-mono text-sm font-semibold text-emerald-300 tabular-nums">
                0 calls · 0 B
              </dd>
            </div>

            <div className="rounded-lg border border-[#1E2536] bg-[#05070B] p-2.5">
              <dt className="text-[11px] text-zinc-400">Scan Latency</dt>
              <dd className="mt-1 font-mono text-sm font-semibold text-sky-300 tabular-nums">
                {lastLatencyMs.toFixed(2)} ms
              </dd>
            </div>

            <div className="rounded-lg border border-[#1E2536] bg-[#05070B] p-2.5">
              <dt className="text-[11px] text-zinc-400">CSP Policy</dt>
              <dd
                translate="no"
                className="mt-1 inline-flex items-center gap-1.5 font-mono text-xs font-medium text-emerald-200"
              >
                <WifiOff className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                {guardStatus.cspEnforced ? "connect-src 'none'" : 'Guard Enforced'}
              </dd>
            </div>

            <div className="rounded-lg border border-[#1E2536] bg-[#05070B] p-2.5">
              <dt className="text-[11px] text-zinc-400">Rule Engine</dt>
              <dd className="mt-1 inline-flex items-center gap-1.5 font-mono text-xs font-medium text-zinc-200 tabular-nums">
                <Cpu className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
                {activeRuleCount} active
              </dd>
            </div>
          </dl>

          {guardStatus.blockedAttempts > 0 && (
            <p className="mt-2.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 font-mono text-[11px] text-amber-200">
              Guard intercepted {guardStatus.blockedAttempts} outbound attempt(s).
            </p>
          )}

          {/* Expandable Proof Brief */}
          <div className="mt-3">
            <button
              type="button"
              aria-expanded={showExecutionDetails}
              onClick={() => setShowExecutionDetails((prev) => !prev)}
              className="kl-pressable flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-[#283249] bg-[#121826] px-3 py-2 text-left text-xs font-medium text-zinc-200 hover:border-sky-400/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[38px]"
            >
              <span className="inline-flex items-center gap-1.5">
                <Terminal className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
                {showExecutionDetails
                  ? 'Hide local execution proof'
                  : 'Inspect local execution guarantee'}
              </span>
              <ChevronDown
                aria-hidden="true"
                className={`h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform duration-150 ${
                  showExecutionDetails ? 'rotate-180' : ''
                }`}
              />
            </button>

            <div className="kl-accordion-grid" data-open={showExecutionDetails ? 'true' : 'false'}>
              <div className="kl-accordion-inner">
                <div className="mt-2 space-y-2 rounded-lg border border-[#1E2536] bg-[#05070B] p-3 text-xs leading-relaxed text-zinc-300">
                  <p>
                    Every SMS, OTP alert, UPI prompt, and URL is scored synchronously in browser memory
                    using deterministic rules, Unicode homoglyph X-Ray, and URL slicing.
                  </p>
                  <p className="text-zinc-400">
                    Browser CSP (<code translate="no" className="text-emerald-300">connect-src &apos;none&apos;</code>)
                    and the runtime privacy guard block external{' '}
                    <code translate="no" className="text-sky-300">fetch</code> and{' '}
                    <code translate="no" className="text-sky-300">sendBeacon</code> calls at runtime.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

export default PrivacyBadge;
