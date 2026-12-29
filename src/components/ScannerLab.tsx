import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ArrowRight,
  Box,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Copy,
  Info,
  Link2Off,
  Microscope,
  Shield,
  ShieldCheck,
  Terminal,
  X,
} from 'lucide-react';
import type { HighlightSpan, RiskLevel, ScannerLabProps, Severity } from '../types';

interface DemoSample {
  id: string;
  label: string;
  tag: string;
  text: string;
  tone: 'critical' | 'warning' | 'safe';
}

interface NonAsciiInspectionItem {
  index: number;
  char: string;
  codePoint: string;
  name: string;
  kind: 'homoglyph' | 'zwsp' | 'bidi' | 'control' | 'non-ascii';
  looksLike?: string;
}

const DEMO_SAMPLES: DemoSample[] = [
  {
    id: 'fake-kyc-homoglyph',
    label: 'Fake KYC · Homoglyph',
    tag: 'Scam',
    tone: 'critical',
    text: 'URGENT: Dear SBI Customer, your YONO KYC will expire today. Update PAN immediately at http://sb\u0456-kyc-update.top/verify or account will be blocked.',
  },
  {
    id: 'digital-arrest',
    label: 'Digital Arrest Script',
    tag: 'Scam',
    tone: 'critical',
    text: 'URGENT: This is CBI Cyber Crime Branch. A parcel with illegal items is linked to your Aadhaar. Do not disconnect this video call. Transfer Rs. 45,000 to the RBI verification account immediately to avoid digital arrest.',
  },
  {
    id: 'upi-refund-qr',
    label: 'UPI Refund QR',
    tag: 'Scam',
    tone: 'critical',
    text: 'Congratulations! Your order refund of ₹4,500 is approved.\u200B Scan QR code and enter your UPI PIN to receive money instantly. Track status: https://bit.ly/3refund-upi-now',
  },
  {
    id: 'courier-customs',
    label: 'Courier Fee · IP URL',
    tag: 'Scam',
    tone: 'warning',
    text: 'India Post Alert: Your parcel could not be delivered due to unpaid customs fee of Rs. 299. Pay now within 12 hrs at http://198.51.100.42/pay or package will be returned.',
  },
  {
    id: 'legit-bank-debit',
    label: 'Legit Bank Debit',
    tag: 'Safe',
    tone: 'safe',
    text: 'Your A/c XX4821 is debited by INR 850.00 on 29-12-26 at FRESH MART via UPI Ref 636412345678. Not you? Call your bank helpline on the back of your card or SMS BLOCK.',
  },
  {
    id: 'legit-otp-reminder',
    label: 'Legit OTP Reminder',
    tag: 'Safe',
    tone: 'safe',
    text: 'Security Alert: Your login OTP is 482910. Valid for 5 minutes. Never share OTP, UPI PIN, or CVV with anyone. Our bank never asks for your PIN over a call or link.',
  },
];

const RISK_META: Record<
  RiskLevel,
  {
    label: string;
    ring: string;
    badge: string;
    dot: string;
    accentBorder: string;
  }
> = {
  safe: {
    label: 'SAFE',
    ring: '#10B981',
    badge: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
    dot: 'bg-emerald-400',
    accentBorder: 'border-emerald-500/30',
  },
  caution: {
    label: 'CAUTION',
    ring: '#F59E0B',
    badge: 'border-amber-500/45 bg-amber-500/10 text-amber-300',
    dot: 'bg-amber-400',
    accentBorder: 'border-amber-500/35',
  },
  suspicious: {
    label: 'HIGH RISK',
    ring: '#F97316',
    badge: 'border-orange-500/50 bg-orange-500/15 text-orange-300',
    dot: 'bg-orange-400',
    accentBorder: 'border-orange-500/40',
  },
  critical: {
    label: 'CRITICAL',
    ring: '#EF4444',
    badge: 'border-rose-500/55 bg-rose-500/15 text-rose-300',
    dot: 'bg-rose-500',
    accentBorder: 'border-rose-500/45',
  },
};

const SEVERITY_STYLE: Record<Severity, { pill: string; mark: string; border: string }> = {
  low: {
    pill: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
    mark: 'bg-sky-500/20 text-sky-100 border-b-2 border-sky-400',
    border: 'border-sky-500/40',
  },
  medium: {
    pill: 'border-amber-500/45 bg-amber-500/15 text-amber-200',
    mark: 'bg-amber-500/25 text-amber-50 border-b-2 border-amber-400',
    border: 'border-amber-500/45',
  },
  high: {
    pill: 'border-orange-500/50 bg-orange-500/15 text-orange-200',
    mark: 'bg-orange-500/25 text-orange-50 border-b-2 border-orange-400',
    border: 'border-orange-500/50',
  },
  critical: {
    pill: 'border-rose-500/55 bg-rose-500/20 text-rose-200',
    mark: 'bg-rose-500/30 text-white border-b-2 border-rose-400',
    border: 'border-rose-500/55',
  },
};

const GAUGE_TICKS = Array.from({ length: 21 }, (_, i) => {
  const angle = Math.PI - (i / 20) * Math.PI;
  const isMajor = i % 5 === 0;
  const rOuter = 93;
  const rInner = isMajor ? 83 : 87;
  return {
    i,
    isMajor,
    x1: 105 + rInner * Math.cos(angle),
    y1: 102 - rInner * Math.sin(angle),
    x2: 105 + rOuter * Math.cos(angle),
    y2: 102 - rOuter * Math.sin(angle),
  };
});

function clampToCodePointBoundary(text: string, idx: number, direction: 'floor' | 'ceil'): number {
  let clamped = Math.max(0, Math.min(text.length, idx));
  if (clamped > 0 && clamped < text.length) {
    const code = text.charCodeAt(clamped);
    const prevCode = text.charCodeAt(clamped - 1);
    const isSplitPair = code >= 0xdc00 && code <= 0xdfff && prevCode >= 0xd800 && prevCode <= 0xdbff;
    if (isSplitPair) {
      clamped = direction === 'floor' ? clamped - 1 : clamped + 1;
    }
  }
  return clamped;
}

function getSafeHighlights(text: string, highlights: HighlightSpan[]): HighlightSpan[] {
  const normalized = highlights
    .map((h) => {
      const start = clampToCodePointBoundary(text, h.start, 'floor');
      const end = clampToCodePointBoundary(text, h.end, 'ceil');
      return { ...h, start, end };
    })
    .filter((h) => h.end > h.start)
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const result: HighlightSpan[] = [];
  let cursor = 0;
  for (const h of normalized) {
    if (h.start >= cursor) {
      result.push(h);
      cursor = h.end;
    }
  }
  return result;
}

function defangUrl(raw: string): string {
  return raw
    .replace(/^http(s?):\/\//i, (_, s: string) => `hxxp${s}://`)
    .replace(/\./g, '[.]');
}

async function copyPlainText(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

const RiskGauge = memo(function RiskGauge({ score, level }: { score: number; level: RiskLevel }) {
  const safeScore = Math.max(0, Math.min(100, Math.round(score)));
  const radius = 74;
  const circumference = Math.PI * radius;
  const strokeDashoffset = circumference * (1 - safeScore / 100);
  const meta = RISK_META[level];

  return (
    <div className="flex flex-col items-center justify-center py-1">
      <svg
        viewBox="0 0 210 120"
        className="h-auto w-full max-w-[220px]"
        role="img"
        aria-label={`Risk score ${safeScore} out of 100, ${meta.label}`}
      >
        {GAUGE_TICKS.map((tick) => (
          <line
            key={tick.i}
            x1={tick.x1}
            y1={tick.y1}
            x2={tick.x2}
            y2={tick.y2}
            stroke={tick.isMajor ? '#52525B' : '#27272A'}
            strokeWidth={tick.isMajor ? 1.8 : 1.1}
            strokeLinecap="round"
          />
        ))}
        <path
          d="M 31 102 A 74 74 0 0 1 179 102"
          fill="none"
          stroke="#1E2536"
          strokeWidth="11"
          strokeLinecap="round"
        />
        <path
          d="M 31 102 A 74 74 0 0 1 179 102"
          fill="none"
          stroke={meta.ring}
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="kl-gauge-arc"
        />
        <text
          x="105"
          y="85"
          textAnchor="middle"
          className="fill-zinc-50 font-mono text-[34px] font-bold tabular-nums"
        >
          {safeScore}
        </text>
        <text
          x="105"
          y="104"
          textAnchor="middle"
          className="fill-zinc-400 font-mono text-[11px] font-medium tracking-[0.12em]"
        >
          SCORE / 100
        </text>
      </svg>
      <span
        className={`mt-1 inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-wider ${meta.badge}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} aria-hidden="true" />
        {meta.label}
      </span>
    </div>
  );
});

export const ScannerLab = memo(function ScannerLab({
  inputText,
  onInputChange,
  analysis,
  rules,
  onNavigateTab,
}: ScannerLabProps) {
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [xrayOpen, setXrayOpen] = useState<boolean>(false);
  const [xrayFilter, setXrayFilter] = useState<'anomalies' | 'non-ascii'>('anomalies');
  const [copiedUrlIdx, setCopiedUrlIdx] = useState<number | null>(null);

  const safeHighlights = useMemo(
    () => getSafeHighlights(inputText, analysis.highlights),
    [inputText, analysis.highlights]
  );

  useEffect(() => {
    setActiveIdx(0);
    setHoveredIdx(null);
    if (analysis.charAnomalies.length > 0) {
      setXrayOpen(true);
    }
  }, [inputText, safeHighlights.length, analysis.charAnomalies.length]);

  const focusedIdx = hoveredIdx ?? activeIdx;
  const activeHighlight = safeHighlights[focusedIdx] ?? safeHighlights[0] ?? null;
  const hasInput = inputText.trim().length > 0;
  const enabledRules = useMemo(() => rules.filter((r) => r.enabled).length, [rules]);
  const riskMeta = RISK_META[analysis.level];
  const detectedPattern =
    analysis.matchedRules[0]?.name ??
    (analysis.level === 'safe' ? 'No Threat Pattern' : 'Suspicious Signals');

  const handlePaste = useCallback(async () => {
    setPasteNotice(null);
    if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
      try {
        const text = await navigator.clipboard.readText();
        if (text) {
          onInputChange(text);
          setPasteNotice('Pasted and scanned locally in browser memory.');
        } else {
          setPasteNotice('Clipboard is empty. Copy a message first.');
        }
        return;
      } catch {
        // Permission denied or unsupported context
      }
    }
    setPasteNotice('Clipboard blocked by browser. Paste manually with Ctrl+V.');
  }, [onInputChange]);

  const handleCopyDefanged = useCallback(async (raw: string, idx: number) => {
    const ok = await copyPlainText(defangUrl(raw));
    if (ok) {
      setCopiedUrlIdx(idx);
      window.setTimeout(() => setCopiedUrlIdx(null), 1800);
    }
  }, []);

  const nonAsciiInventory = useMemo<NonAsciiInspectionItem[]>(() => {
    if (!inputText) return [];
    const flaggedByIndex = new Map(analysis.charAnomalies.map((item) => [item.index, item]));
    const items: NonAsciiInspectionItem[] = [];
    let utf16Index = 0;

    for (const ch of inputText) {
      const cp = ch.codePointAt(0);
      const flagged = flaggedByIndex.get(utf16Index);
      if (flagged) {
        items.push({
          index: flagged.index,
          char: flagged.char,
          codePoint: flagged.codePoint,
          name: flagged.name,
          kind: flagged.type,
          looksLike: flagged.looksLike,
        });
      } else if (cp !== undefined && cp > 0x7f) {
        items.push({
          index: utf16Index,
          char: ch,
          codePoint: `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`,
          name: 'Benign Non-ASCII Character (e.g. ₹ or Indic script)',
          kind: 'non-ascii',
        });
      }
      utf16Index += ch.length;
    }

    return items;
  }, [inputText, analysis.charAnomalies]);

  const displayedAnomalies = useMemo<NonAsciiInspectionItem[]>(() => {
    if (xrayFilter === 'anomalies') {
      return analysis.charAnomalies.map((a) => ({
        index: a.index,
        char: a.char,
        codePoint: a.codePoint,
        name: a.name,
        kind: a.type,
        looksLike: a.looksLike,
      }));
    }
    return nonAsciiInventory;
  }, [analysis.charAnomalies, nonAsciiInventory, xrayFilter]);

  const showWhySafeBanner =
    !hasInput ||
    analysis.level === 'safe' ||
    analysis.level === 'caution' ||
    analysis.safeSignals.length > 0;

  return (
    <div className="space-y-5 text-zinc-100">
      {/* Top Asymmetric Bento Row: Terminal Input (8 cols) + Live Risk Gauge Instrument (4 cols) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="flex flex-col justify-between rounded-xl border border-[#1E2536] bg-[#0D111A] p-4 sm:p-5 lg:col-span-8">
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[22px] font-semibold tracking-tight text-zinc-50 sm:text-2xl">
                  Threat Forensics Scanner
                </h2>
                <p className="mt-0.5 text-xs text-zinc-400 sm:text-sm">
                  Paste any SMS, WhatsApp forward, UPI request, or URL for instant offline inspection.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void handlePaste();
                  }}
                  className="kl-pressable inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#283249] bg-[#121826] px-3.5 py-1.5 text-xs font-medium text-zinc-100 hover:border-sky-400/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[36px]"
                >
                  <ClipboardPaste className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
                  Paste
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPasteNotice(null);
                    onInputChange('');
                  }}
                  className="kl-pressable inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-lg border border-[#1E2536] bg-[#05070B] px-3.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-[#2C3752] hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[36px]"
                >
                  <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Clear
                </button>
              </div>
            </div>

            {/* Terminal Recessed Input Strip */}
            <div className="-mx-4 border-y border-[#171D2B] bg-[#05070B] px-4 transition-colors duration-150 focus-within:border-sky-400/50 sm:-mx-5 sm:px-5">
              <div className="flex items-center justify-between border-b border-[#171D2B] py-2 font-mono text-[11px] text-zinc-400">
                <span className="inline-flex items-center gap-1.5">
                  <Terminal className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
                  LOCAL INPUT BUFFER
                </span>
                <span className="tabular-nums">
                  {inputText.length.toLocaleString()} chars · {enabledRules} rules
                </span>
              </div>
              <label htmlFor="kl-scanner-input" className="sr-only">
                Paste suspicious message or URL
              </label>
              <textarea
                id="kl-scanner-input"
                name="messageInput"
                autoComplete="off"
                spellCheck={false}
                value={inputText}
                onChange={(e) => onInputChange(e.target.value)}
                rows={4}
                placeholder="URGENT: Dear SBI Customer, your YONO KYC will expire today. Update PAN immediately at http://sbі-kyc-update.top/verify…"
                className="w-full resize-y bg-transparent py-3 font-mono text-base leading-relaxed text-zinc-100 placeholder:text-zinc-400 focus:outline-none sm:text-[13px]"
              />
            </div>

            {/* 6 Scannable Bento Demo Sample Chips */}
            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="font-mono text-[11px] font-medium text-zinc-400">
                  SAMPLE SCENARIOS (ANONYMIZED INDIA CORPUS)
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {DEMO_SAMPLES.map((sample) => {
                  const active = inputText === sample.text;
                  const dotClass =
                    sample.tone === 'critical'
                      ? 'bg-rose-400'
                      : sample.tone === 'warning'
                        ? 'bg-amber-400'
                        : 'bg-emerald-400';
                  const tagClass =
                    sample.tone === 'safe'
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                      : sample.tone === 'warning'
                        ? 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                        : 'border-rose-500/35 bg-rose-500/10 text-rose-300';

                  return (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => {
                        setPasteNotice(null);
                        onInputChange(sample.text);
                      }}
                      aria-pressed={active}
                      className={`kl-pressable flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                        active
                          ? 'border-sky-400/60 bg-[#121826] text-zinc-50'
                          : 'border-[#1E2536] bg-[#05070B]/80 text-zinc-300 hover:border-[#2C3752] hover:bg-[#121826]/70 hover:text-zinc-100'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} aria-hidden="true" />
                        <span className="truncate">{sample.label}</span>
                      </span>
                      <span
                        className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${tagClass}`}
                      >
                        {sample.tag}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#1E2536] pt-3">
            <p role="status" className="text-xs text-zinc-400">
              {pasteNotice ?? 'Zero bytes leave your browser · Synchronous deterministic matching.'}
            </p>
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              {hasInput && onNavigateTab && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('visualizer')}
                  className="kl-pressable inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#283249] bg-[#121826] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-sky-400/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[40px] sm:flex-initial"
                >
                  <Box className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
                  3D Attack Path
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (!hasInput && DEMO_SAMPLES[0]) {
                    onInputChange(DEMO_SAMPLES[0].text);
                  } else if (onNavigateTab) {
                    onNavigateTab('action');
                  }
                }}
                className="kl-pressable inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 sm:min-h-[40px] sm:flex-initial"
              >
                <Shield className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{hasInput ? 'Action Kit & Report' : 'Try Sample & Scan'}</span>
                {hasInput && <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
              </button>
            </div>
          </div>
        </section>

        {/* Right Bento Card: Risk Gauge Instrument */}
        <section
          className={`flex flex-col justify-between rounded-xl border bg-[#0D111A] p-4 sm:p-5 lg:col-span-4 ${
            hasInput ? riskMeta.accentBorder : 'border-[#1E2536]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-zinc-100">Risk Telemetry</h3>
            <span className="rounded border border-[#1E2536] bg-[#05070B] px-2 py-0.5 font-mono text-[11px] text-sky-300 tabular-nums">
              {analysis.latencyMs.toFixed(2)} ms
            </span>
          </div>

          <RiskGauge score={analysis.score} level={analysis.level} />

          <div className="space-y-2.5 border-t border-[#1E2536] pt-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-zinc-400">Primary Vector</span>
              <span className="max-w-[65%] truncate rounded border border-[#283249] bg-[#121826] px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-100">
                {hasInput ? detectedPattern : 'Awaiting Input'}
              </span>
            </div>

            <dl className="grid grid-cols-3 divide-x divide-[#171D2B] rounded-lg bg-[#05070B] py-2 text-center font-mono text-xs tabular-nums">
              <div className="px-2">
                <dt className="text-[11px] text-zinc-400">RULES</dt>
                <dd className="font-semibold text-zinc-100">{analysis.matchedRules.length}</dd>
              </div>
              <div className="px-2">
                <dt className="text-[11px] text-zinc-400">URLS</dt>
                <dd className="font-semibold text-zinc-100">{analysis.urls.length}</dd>
              </div>
              <div className="px-2">
                <dt className="text-[11px] text-zinc-400">X-RAY</dt>
                <dd
                  className={`font-semibold ${
                    analysis.charAnomalies.length > 0 ? 'text-rose-300' : 'text-emerald-300'
                  }`}
                >
                  {analysis.charAnomalies.length}
                </dd>
              </div>
            </dl>

            <p className="text-xs leading-relaxed text-zinc-400">{analysis.summary}</p>
          </div>
        </section>
      </div>

      {/* Lower Asymmetric Bento Row (5 / 7) when input is present */}
      {hasInput && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left (5 cols): Color-Coded URL Anatomy Dissection */}
          <section className="rounded-xl border border-[#1E2536] bg-[#0D111A] p-4 sm:p-5 lg:col-span-5">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-zinc-100">URL Anatomy Dissector</h3>
                <p className="text-xs text-zinc-400">Defanged plain text · Never clickable</p>
              </div>
              <Link2Off className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
            </div>

            {analysis.urls.length === 0 ? (
              <div className="rounded-lg border border-[#1E2536] bg-[#05070B] p-4 text-xs text-zinc-400">
                No URLs or domain links detected in this message.
              </div>
            ) : (
              <div className="space-y-4" data-testid="url-breakdown-section">
                {analysis.urls.map((u, idx) => {
                  const hasRisk = u.riskContribution > 0;
                  const isVerified = !hasRisk && u.flags.includes('verified_official_domain');
                  const isRiskyTld = u.flags.includes('risky_tld');
                  const isInsecureHttp =
                    u.protocol.toLowerCase() === 'http:' || u.protocol.toLowerCase() === 'hxxp:';

                  return (
                    <div
                      key={`${u.raw}-${idx}`}
                      className="space-y-3 rounded-lg border border-[#171D2B] bg-[#05070B] p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          translate="no"
                          className="select-all break-all font-mono text-xs text-zinc-200"
                        >
                          {defangUrl(u.raw)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            void handleCopyDefanged(u.raw, idx);
                          }}
                          className={`kl-pressable inline-flex min-h-[44px] min-w-[84px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded border px-2.5 py-1 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[30px] ${
                            copiedUrlIdx === idx
                              ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                              : 'border-[#283249] bg-[#121826] text-zinc-200 hover:border-sky-400/50 hover:text-white'
                          }`}
                        >
                          <Copy className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>{copiedUrlIdx === idx ? 'Copied ✓' : 'Copy'}</span>
                        </button>
                      </div>

                      {/* Color-Coded Proportional Dissection Bar */}
                      <div
                        className="flex flex-wrap items-center gap-1 rounded-md border border-[#171D2B] bg-[#090D15] p-1.5 font-mono text-[11px]"
                        aria-label="Color-coded URL anatomy bar"
                      >
                        <span
                          className={`rounded px-1.5 py-0.5 ${
                            isInsecureHttp && !isVerified
                              ? 'bg-amber-500/15 text-amber-300'
                              : 'bg-zinc-800/80 text-zinc-300'
                          }`}
                        >
                          {u.protocol || 'no-scheme'}
                        </span>
                        {u.userinfo && (
                          <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-rose-200">
                            {u.userinfo}@
                          </span>
                        )}
                        {u.subdomain && (
                          <span
                            className={`rounded px-1.5 py-0.5 ${
                              hasRisk ? 'bg-orange-500/20 text-orange-200' : 'bg-zinc-800/80 text-zinc-300'
                            }`}
                          >
                            {u.subdomain}.
                          </span>
                        )}
                        <span
                          className={`rounded px-1.5 py-0.5 font-semibold ${
                            isVerified
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : hasRisk
                                ? 'bg-rose-500/20 text-rose-200'
                                : 'bg-zinc-800 text-zinc-100'
                          }`}
                        >
                          {u.domain.replace(/\./g, '[.]')}
                        </span>
                        {u.path && (
                          <span className="truncate rounded bg-zinc-900 px-1.5 py-0.5 text-zinc-400">
                            {u.path}
                          </span>
                        )}
                      </div>

                      {/* 2x2 Structural Cards */}
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div
                          className={`rounded-lg border p-2.5 ${
                            isInsecureHttp && !isVerified
                              ? 'border-amber-500/40 bg-amber-500/10'
                              : 'border-[#1E2536] bg-[#0D111A]'
                          }`}
                        >
                          <p className="break-all font-mono text-xs font-semibold text-zinc-100">
                            {u.protocol || '(none)'}
                          </p>
                          <p
                            className={`mt-0.5 text-[11px] ${
                              isInsecureHttp && !isVerified ? 'text-amber-300' : 'text-zinc-400'
                            }`}
                          >
                            {isInsecureHttp && !isVerified ? 'HTTP-only warning' : 'Protocol'}
                          </p>
                        </div>

                        <div
                          className={`rounded-lg border p-2.5 ${
                            hasRisk
                              ? 'border-rose-500/45 bg-rose-500/10'
                              : isVerified
                                ? 'border-emerald-500/40 bg-emerald-500/10'
                                : 'border-[#1E2536] bg-[#0D111A]'
                          }`}
                        >
                          <p className="break-all font-mono text-xs font-semibold text-zinc-100">
                            {(u.subdomain ? `${u.subdomain}.` : '') + u.domain.replace(/\./g, '[.]')}
                          </p>
                          <p
                            className={`mt-0.5 text-[11px] ${
                              hasRisk
                                ? 'text-rose-300'
                                : isVerified
                                  ? 'text-emerald-300'
                                  : 'text-zinc-400'
                            }`}
                          >
                            {isVerified
                              ? 'Verified Official Domain'
                              : u.isPunycode
                                ? 'Punycode / Non-ASCII'
                                : u.isIpAddress
                                  ? 'Raw IP Host'
                                  : u.isShortener
                                    ? 'URL Shortener'
                                    : u.flags[0] ?? 'Domain host'}
                          </p>
                        </div>

                        <div
                          className={`rounded-lg border p-2.5 ${
                            isRiskyTld
                              ? 'border-rose-500/45 bg-rose-500/10'
                              : 'border-[#1E2536] bg-[#0D111A]'
                          }`}
                        >
                          <p className="break-all font-mono text-xs font-semibold text-zinc-100">
                            {u.tld ? `.${u.tld}` : '(none)'}
                          </p>
                          <p className={`mt-0.5 text-[11px] ${isRiskyTld ? 'text-rose-300' : 'text-zinc-400'}`}>
                            {isRiskyTld ? 'Suspicious TLD' : 'Top-level domain'}
                          </p>
                        </div>

                        <div className="rounded-lg border border-[#1E2536] bg-[#0D111A] p-2.5">
                          <p className="break-all font-mono text-xs font-semibold text-zinc-100">
                            {u.path || '/'}{u.query}
                          </p>
                          <p className="mt-0.5 text-[11px] text-zinc-400">Path &amp; query</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right (7 cols): Interactive Citations + Tooltip + Raw Char X-Ray */}
          <div className="space-y-5 lg:col-span-7">
            <section className="rounded-xl border border-[#1E2536] bg-[#0D111A] p-4 sm:p-5">
              {/* Flag Stepper Bar */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safeHighlights.length <= 1}
                    onClick={() =>
                      setActiveIdx((prev) => (prev <= 0 ? safeHighlights.length - 1 : prev - 1))
                    }
                    className="kl-pressable inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-lg border border-[#283249] bg-[#121826] px-3 text-xs font-medium text-zinc-200 hover:border-sky-400/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-[34px] sm:px-2.5"
                  >
                    <ChevronLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Prev
                  </button>
                  <span className="px-1 font-mono text-xs text-zinc-300 tabular-nums">
                    {safeHighlights.length > 0
                      ? `Flag ${activeIdx + 1} of ${safeHighlights.length}`
                      : '0 flagged spans'}
                  </span>
                  <button
                    type="button"
                    disabled={safeHighlights.length <= 1}
                    onClick={() =>
                      setActiveIdx((prev) => (prev >= safeHighlights.length - 1 ? 0 : prev + 1))
                    }
                    className="kl-pressable inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-lg border border-[#283249] bg-[#121826] px-3 text-xs font-medium text-zinc-200 hover:border-sky-400/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-[34px] sm:px-2.5"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </button>
                </div>

                {activeHighlight && (
                  <span
                    className={`rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${SEVERITY_STYLE[activeHighlight.severity].pill}`}
                  >
                    {activeHighlight.category.replace(/_/g, ' ')}
                  </span>
                )}
              </div>

              {/* Recessed Monospace Highlighted Evidence Well */}
              <div className="whitespace-pre-wrap break-words rounded-lg border border-[#1E2536] bg-[#05070B] p-4 font-mono text-[13px] leading-relaxed text-zinc-100">
                {(() => {
                  const nodes: ReactNode[] = [];
                  let cursor = 0;
                  safeHighlights.forEach((h, i) => {
                    if (h.start > cursor) {
                      nodes.push(<span key={`txt-${cursor}`}>{inputText.slice(cursor, h.start)}</span>);
                    }
                    const style = SEVERITY_STYLE[h.severity];
                    const isActive = i === focusedIdx;
                    nodes.push(
                      <mark
                        key={`${h.ruleId}-${h.start}-${i}`}
                        role="button"
                        tabIndex={0}
                        title={h.reason}
                        onClick={() => setActiveIdx(i)}
                        onMouseEnter={() => setHoveredIdx(i)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setActiveIdx(i);
                          }
                        }}
                        className={`kl-pressable cursor-pointer rounded px-1 py-0.5 ${style.mark} ${
                          isActive ? 'ring-2 ring-sky-300/90' : 'opacity-90 hover:opacity-100'
                        }`}
                      >
                        {inputText.slice(h.start, h.end)}
                      </mark>
                    );
                    cursor = h.end;
                  });
                  if (cursor < inputText.length) {
                    nodes.push(<span key={`tail-${cursor}`}>{inputText.slice(cursor)}</span>);
                  }
                  return nodes;
                })()}
              </div>

              {/* Live Hover/Tap Forensic Tooltip Bar */}
              {activeHighlight && (
                <div
                  role="status"
                  className={`mt-2.5 flex items-start gap-2.5 rounded-lg border bg-[#05070B] px-3.5 py-2.5 text-xs ${SEVERITY_STYLE[activeHighlight.severity].border}`}
                >
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
                  <div className="min-w-0">
                    <span className="font-mono font-semibold text-zinc-100">
                      [{activeHighlight.ruleId}]
                    </span>{' '}
                    <span className="text-zinc-300">{activeHighlight.reason}</span>
                  </div>
                </div>
              )}

              {/* Accordion Finding Cards */}
              {safeHighlights.length > 0 && (
                <div className="mt-3.5 space-y-2">
                  {safeHighlights.map((h, i) => {
                    const isOpen = i === activeIdx;
                    const style = SEVERITY_STYLE[h.severity];
                    return (
                      <div
                        key={`${h.ruleId}-${h.start}-${i}`}
                        className={`overflow-hidden rounded-lg border transition-[border-color,background-color] duration-150 ${
                          isOpen
                            ? `${style.border} bg-[#121826]`
                            : 'border-[#1E2536] bg-[#05070B]/70 hover:border-[#2C3752]'
                        }`}
                      >
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setActiveIdx(i)}
                          className="kl-pressable flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400"
                        >
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <code
                              translate="no"
                              className="rounded border border-[#1E2536] bg-[#05070B] px-2 py-0.5 font-mono text-[11px] font-semibold text-zinc-300"
                            >
                              {h.ruleId}
                            </code>
                            <span className="truncate text-xs font-semibold text-zinc-100 sm:text-sm">
                              {h.text.length > 36 ? `${h.text.slice(0, 34)}…` : h.text}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span
                              className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase ${style.pill}`}
                            >
                              {h.severity}
                            </span>
                            <ChevronDown
                              aria-hidden="true"
                              className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-150 ${
                                isOpen ? 'rotate-180 text-zinc-100' : ''
                              }`}
                            />
                          </div>
                        </button>
                        <div className="kl-accordion-grid" data-open={isOpen ? 'true' : 'false'}>
                          <div className="kl-accordion-inner">
                            <div className="border-t border-[#1E2536] bg-[#05070B]/80 px-3.5 py-2.5 text-xs leading-relaxed text-zinc-300">
                              {h.reason}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Collapsible Raw Character X-Ray */}
            <section
              aria-label="Raw Character X-Ray Inspector"
              className="rounded-xl border border-[#1E2536] bg-[#0D111A]"
            >
              <button
                type="button"
                aria-expanded={xrayOpen}
                onClick={() => setXrayOpen((prev) => !prev)}
                className="kl-pressable flex min-h-[48px] w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-[#121826]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400 sm:px-5"
              >
                <div className="flex items-center gap-2.5">
                  <Microscope className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
                  <h3 className="text-base font-semibold text-zinc-100">Raw Character X-Ray</h3>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                      analysis.charAnomalies.length > 0
                        ? 'border-rose-500/45 bg-rose-500/15 text-rose-300'
                        : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                    }`}
                  >
                    {analysis.charAnomalies.length > 0
                      ? `${analysis.charAnomalies.length} flagged`
                      : 'ASCII clean'}
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-150 ${
                      xrayOpen ? 'rotate-180 text-zinc-100' : ''
                    }`}
                  />
                </div>
              </button>

              <div className="kl-accordion-grid" data-open={xrayOpen ? 'true' : 'false'}>
                <div className="kl-accordion-inner">
                  <div className="space-y-3 border-t border-[#1E2536] p-4 sm:p-5">
                    <div className="inline-flex rounded-lg border border-[#1E2536] bg-[#05070B] p-1">
                      <button
                        type="button"
                        aria-pressed={xrayFilter === 'anomalies'}
                        onClick={() => setXrayFilter('anomalies')}
                        className={`kl-pressable min-h-[44px] cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[34px] ${
                          xrayFilter === 'anomalies'
                            ? 'bg-[#121826] text-zinc-50'
                            : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        Flagged Anomalies ({analysis.charAnomalies.length})
                      </button>
                      <button
                        type="button"
                        aria-pressed={xrayFilter === 'non-ascii'}
                        onClick={() => setXrayFilter('non-ascii')}
                        className={`kl-pressable min-h-[44px] cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[34px] ${
                          xrayFilter === 'non-ascii'
                            ? 'bg-[#121826] text-zinc-50'
                            : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        All Non-ASCII ({nonAsciiInventory.length})
                      </button>
                    </div>

                    {displayedAnomalies.length === 0 ? (
                      <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-200">
                        {xrayFilter === 'anomalies'
                          ? 'No suspicious homoglyphs, zero-width invisibles, or BiDi override characters detected.'
                          : 'All characters are standard printable ASCII.'}
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {displayedAnomalies.map((a, idx) => {
                          const isBenign = a.kind === 'non-ascii';
                          const isZwsp = a.kind === 'zwsp' || a.kind === 'bidi' || a.kind === 'control';
                          return (
                            <div
                              key={`${a.codePoint}-${a.index}-${idx}`}
                              className={`flex items-start gap-3 rounded-lg border p-3 ${
                                isBenign
                                  ? 'border-emerald-500/30 bg-emerald-500/10'
                                  : isZwsp
                                    ? 'border-amber-500/40 bg-amber-500/10'
                                    : 'border-rose-500/45 bg-rose-500/10'
                              }`}
                            >
                              <span
                                translate="no"
                                className="inline-flex h-9 min-w-[38px] shrink-0 items-center justify-center rounded-md border border-[#283249] bg-[#05070B] px-1.5 font-mono text-xs font-bold text-zinc-100"
                              >
                                {isZwsp ? a.kind.toUpperCase() : a.char}
                              </span>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <code
                                    translate="no"
                                    className="rounded bg-[#05070B] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-zinc-100"
                                  >
                                    {a.codePoint}
                                  </code>
                                  <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                                    pos {a.index}
                                  </span>
                                </div>
                                <p className="mt-1 text-xs leading-snug text-zinc-200">
                                  {a.name}
                                  {a.looksLike ? ` (looks like '${a.looksLike}')` : ''}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Reassuring Emerald "Why Safe?" Card */}
      {showWhySafeBanner && (
        <section className="rounded-xl border border-emerald-500/35 bg-[#061812] p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
            <div className="space-y-2">
              <h3 className="text-base font-semibold text-emerald-200">
                {hasInput && analysis.safeSignals.length > 0
                  ? 'Why Safe? — Passed Local Trust Checks'
                  : 'How "Why Safe?" Verifies Genuine Bank Alerts'}
              </h3>
              {hasInput && analysis.safeSignals.length > 0 ? (
                <ul className="grid grid-cols-1 gap-2 text-xs text-emerald-100/90 sm:grid-cols-2">
                  {analysis.safeSignals.map((sig) => (
                    <li
                      key={sig.id}
                      className="rounded-lg border border-emerald-500/25 bg-[#04110D] p-2.5"
                    >
                      <p className="font-semibold text-emerald-200">{sig.label}</p>
                      <p className="mt-0.5 text-emerald-100/80">{sig.detail}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs leading-relaxed text-emerald-100/85 sm:text-sm">
                  Low-risk messages highlight verified DLT sender headers, official bank or `.gov.in` domains, anti-fraud disclaimers, and absence of urgency traps. Text scanning cannot inspect phone calls or screenshots.
                </p>
              )}
            </div>
          </div>
        </section>
      )}
      {/* Bottom Action Kit CTA Banner */}
      <section className="flex flex-col justify-between gap-4 rounded-xl border border-[#1E2536] bg-[#0D111A] p-4 sm:flex-row sm:items-center sm:p-5">
        <div>
          <h3 className="text-base font-semibold tracking-tight text-zinc-50 sm:text-lg">
            Suspicious or already lost money? Prepare an official report in 60 seconds.
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            Organize your 12-digit UTR, bank freeze helpline, and 1930 / cybercrime.gov.in checklist locally.
          </p>
        </div>
        {onNavigateTab && (
          <button
            type="button"
            onClick={() => onNavigateTab('action')}
            className="kl-pressable inline-flex min-h-[44px] w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 sm:w-auto"
          >
            <span>Open India Action Kit</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </button>
        )}
      </section>
    </div>
  );
});

export default ScannerLab;
