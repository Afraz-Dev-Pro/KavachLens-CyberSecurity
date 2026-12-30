import { memo, useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  FileSearch,
  Info,
  Terminal,
} from 'lucide-react';
import type { RiskLevel, ScannerLabProps } from '../types';
import { CharXrayInspector } from './scanner/CharXrayInspector';
import { FileXrayPanel } from './scanner/FileXrayPanel';
import { HighlightTranscript } from './scanner/HighlightTranscript';
import { MessageBuffer } from './scanner/MessageBuffer';
import { RiskGauge } from './scanner/RiskGauge';
import { UrlDissector } from './scanner/UrlDissector';

const ACCENT_BORDER: Record<RiskLevel, string> = {
  safe: 'border-[#8BA38C]/40',
  caution: 'border-[#CFA681]/45',
  suspicious: 'border-[#C76B53]/50',
  critical: 'border-[#7B2A3B]',
};

export const ScannerLab = memo(function ScannerLab({
  inputText,
  onInputChange,
  analysis,
  rules,
  scannerMode,
  onScannerModeChange,
  fileResult,
  onFileResultChange,
  onNavigateTab,
}: ScannerLabProps) {
  const hasInput = inputText.trim().length > 0;
  const enabledRules = useMemo(() => rules.filter((r) => r.enabled).length, [rules]);

  const detectedPattern =
    analysis.matchedRules[0]?.name ??
    (analysis.inspectionLimited
      ? 'Partial Scan (Inspection Limited)'
      : analysis.safeSignals.length > 0 && hasInput
        ? 'Unverified Context Cues Only'
        : 'No Known Rule Matches');

  const showContextCuesBanner =
    !analysis.inspectionLimited &&
    analysis.safeSignals.length > 0 &&
    (analysis.level === 'safe' || analysis.level === 'caution' || analysis.score < 50);

  const cardBorderClass = analysis.inspectionLimited
    ? 'border-[#CFA681]/50'
    : ACCENT_BORDER[analysis.level];

  return (
    <div className="space-y-6">
      {/* Heritage Luxury Inspection Mode Switcher */}
      <div className="kl-atelier-card flex flex-col justify-between gap-3 rounded-lg p-3.5 sm:flex-row sm:items-center sm:px-5 sm:py-3.5">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#EAE7DF] sm:text-sm">
            {scannerMode === 'message'
              ? 'Message, Link & Homoglyph Inspection'
              : 'Offline File & Android APK X-Ray'}
          </p>
          <p className="mt-0.5 text-xs text-[#B8B2A7]">
            {scannerMode === 'message'
              ? 'Deterministic SMS, WhatsApp, UPI, and URL anatomy inspection with zero scan bytes uploaded.'
              : 'Inspect magic bytes, double extensions, ZIP/APK manifests, and SHA-256 hashes locally.'}
          </p>
        </div>

        <div
          role="group"
          aria-label="Scanner Inspection Mode"
          className="grid w-full shrink-0 grid-cols-2 gap-1 rounded-md border border-[#9B8662]/35 bg-[#141313] p-1 sm:inline-flex sm:w-auto"
        >
          <button
            type="button"
            aria-pressed={scannerMode === 'message'}
            onClick={() => onScannerModeChange('message')}
            className={`kl-pressable inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded px-3.5 py-2 text-xs font-semibold transition-[background-color,border-color,color,transform] duration-200 ease-[var(--kl-ease)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] ${
              scannerMode === 'message'
                ? 'bg-[#C7A67B] text-[#141313] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]'
                : 'text-[#B8B2A7] hover:bg-[#1D1C1C] hover:text-[#EAE7DF]'
            }`}
          >
            <Terminal
              className={`h-3.5 w-3.5 shrink-0 ${
                scannerMode === 'message' ? 'text-[#141313]' : 'text-[#9B8662]'
              }`}
              aria-hidden="true"
            />
            <span className="truncate">Message / URL</span>
          </button>

          <button
            type="button"
            aria-pressed={scannerMode === 'file'}
            onClick={() => onScannerModeChange('file')}
            className={`kl-pressable inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded px-3.5 py-2 text-xs font-semibold transition-[background-color,border-color,color,transform] duration-200 ease-[var(--kl-ease)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] ${
              scannerMode === 'file'
                ? 'bg-[#C7A67B] text-[#141313] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]'
                : 'text-[#B8B2A7] hover:bg-[#1D1C1C] hover:text-[#EAE7DF]'
            }`}
          >
            <FileSearch
              className={`h-3.5 w-3.5 shrink-0 ${
                scannerMode === 'file' ? 'text-[#141313]' : 'text-[#9B8662]'
              }`}
              aria-hidden="true"
            />
            <span className="truncate">File / APK X-Ray</span>
          </button>
        </div>
      </div>

      {scannerMode === 'message' ? (
        <div key="mode-message" className="kl-panel-enter space-y-6">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <MessageBuffer
              inputText={inputText}
              onInputChange={onInputChange}
              enabledRules={enabledRules}
              inspectionLimited={analysis.inspectionLimited}
              inspectionLimitReason={analysis.inspectionLimitReason}
              onNavigateTab={onNavigateTab}
            />

            {/* Right: Horology Threat Calibration */}
            <section
              aria-label="Threat Verdict and Telemetry"
              className={`kl-atelier-card flex flex-col justify-between rounded-lg p-5 sm:p-6 lg:col-span-4 ${cardBorderClass}`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 border-b border-[#9B8662]/22 pb-3">
                  <h2 className="font-serif-display text-xl font-semibold tracking-tight text-[#EAE7DF]">
                    Horology Threat Calibration
                  </h2>
                  <span className="rounded border border-[#9B8662]/30 bg-[#141313] px-2.5 py-0.5 font-mono text-xs text-[#B8B2A7] tabular-nums">
                    {analysis.latencyMs.toFixed(2)} ms
                  </span>
                </div>

                <div className="my-4 flex justify-center py-1">
                  <RiskGauge
                    score={analysis.score}
                    level={analysis.level}
                    inspectionLimited={analysis.inspectionLimited}
                    inspectionLimitReason={analysis.inspectionLimitReason}
                  />
                </div>

                <dl className="grid grid-cols-2 divide-x divide-y divide-[#9B8662]/22 border-y border-[#9B8662]/22 text-xs">
                  <div className="py-3 pr-3">
                    <dt className="text-xs text-[#B8B2A7]">Rules Triggered</dt>
                    <dd className="mt-1 font-mono text-base font-semibold text-[#EAE7DF] tabular-nums">
                      {analysis.matchedRules.length}
                    </dd>
                  </div>
                  <div className="py-3 pl-3">
                    <dt className="text-xs text-[#B8B2A7]">Links / Anomalies</dt>
                    <dd className="mt-1 font-mono text-base font-semibold text-[#DFC69B] tabular-nums">
                      {analysis.urls.length} / {analysis.charAnomalies.length}
                    </dd>
                  </div>
                  <div className="col-span-2 pt-3 pb-2.5">
                    <dt className="text-xs text-[#B8B2A7]">Primary Classification</dt>
                    <dd className="mt-1 truncate text-sm font-semibold text-[#EAE7DF]">
                      {detectedPattern}
                    </dd>
                  </div>
                </dl>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-[#B8B2A7]">{analysis.summary}</p>
            </section>
          </div>

          <UrlDissector urls={analysis.urls} />

          <HighlightTranscript
            inputText={inputText}
            highlights={analysis.highlights}
            matchedRules={analysis.matchedRules}
          />

          <CharXrayInspector
            inputText={inputText}
            charAnomalies={analysis.charAnomalies}
          />

          {analysis.inspectionLimited ? (
            <section
              aria-label="Inspection Limited Notice"
              className="rounded-lg border border-[#CFA681]/50 bg-[#282728] p-5 sm:p-6"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#CFA681]/50 bg-[#141313] text-[#CFA681]">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-serif-display text-lg font-semibold text-[#EAE7DF] sm:text-xl">
                      Inspection Limited
                    </h3>
                    <span className="rounded-full border border-[#CFA681]/60 bg-[#141313] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#CFA681]">
                      INSPECTION LIMITED
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#EAE7DF]/90">
                    {analysis.inspectionLimitReason ??
                      'Input exceeded the local inspection boundary and was partially truncated. Content beyond the cap was not evaluated.'}
                  </p>
                </div>
              </div>
            </section>
          ) : (
            showContextCuesBanner && (
              <section
                aria-label="Observed Context Cues"
                className="kl-atelier-card rounded-lg border-[#9B8662]/35 p-5 sm:p-6"
              >
                <div className="flex items-start gap-3 border-b border-[#9B8662]/22 pb-3.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#8BA38C]/45 bg-[#214231] text-[#8BA38C]">
                    <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-serif-display text-lg font-semibold text-[#EAE7DF] sm:text-xl">
                      Observed Context Cues — Unverified ({analysis.safeSignals.length})
                    </h3>
                    <p className="text-xs text-[#B8B2A7]">
                      Local heuristic cues observed with no active rule matches; sender identity is
                      not authenticated.
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                  {analysis.safeSignals.map((sig) => (
                    <div
                      key={sig.id}
                      className="flex items-start gap-2.5 rounded-md border border-[#9B8662]/28 bg-[#141313]/90 p-3.5 text-xs"
                    >
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#8BA38C]" aria-hidden="true" />
                      <div>
                        <p className="font-semibold text-[#EAE7DF]">{sig.label}</p>
                        <p className="mt-1 leading-relaxed text-[#B8B2A7]">{sig.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )
          )}

          {onNavigateTab && (
            <section
              aria-label="Next-step Action Kit"
              className="kl-charcoal-card flex flex-col justify-between gap-4 rounded-lg p-5 sm:flex-row sm:items-center sm:p-6"
            >
              <div>
                <h3 className="font-serif-display text-xl font-semibold text-[#EAE7DF]">
                  Need Immediate 1930 Golden Hour Help, Reporting, or Family Alerts?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#B8B2A7]">
                  Carry this forensic scan into the India Action Kit for an NCRP-ready complaint
                  draft, evidence checklist, and multilingual WhatsApp family warnings.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigateTab('action')}
                  className="kl-pressable inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-md border border-[#DFC69B]/55 bg-[#214231] px-4 py-2 text-xs font-semibold text-[#EAE7DF] hover:border-[#DFC69B] hover:bg-[#284f3b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
                >
                  <span>Open India Action Kit</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#DFC69B]" aria-hidden="true" />
                </button>
              </div>
            </section>
          )}
        </div>
      ) : (
        <div key="mode-file" className="kl-panel-enter">
          <FileXrayPanel
            fileResult={fileResult}
            onFileResultChange={onFileResultChange}
            onNavigateTab={onNavigateTab}
          />
        </div>
      )}
    </div>
  );
});

export default ScannerLab;
