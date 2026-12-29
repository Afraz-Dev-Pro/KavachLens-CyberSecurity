import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Box,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Eye,
  Link2,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { HighlightSpan, RiskLevel, ScannerLabProps, Severity } from '../types';

interface DemoSample {
  id: string;
  label: string;
  badge: string;
  text: string;
  isSafe?: boolean;
}

interface ScanHistoryEntry {
  id: string;
  label: string;
  score: number;
  level: RiskLevel;
  text: string;
}

const DEMO_SAMPLES: DemoSample[] = [
  {
    id: 'fake-kyc-homoglyph',
    label: 'Fake KYC SMS',
    badge: 'Homoglyph',
    text: 'Dear Customer, your SBI bank account will be blocked within 24 hours due to pending KYC update. Verify immediately at http://sb\u0456-kyc-update.top/verify to avoid suspension.',
  },
  {
    id: 'digital-arrest',
    label: 'Digital Arrest',
    badge: 'Coercion',
    text: 'URGENT: This is CBI Cyber Crime Branch. A parcel with illegal items is linked to your Aadhaar. Do not disconnect this video call. Transfer Rs. 45,000 to the RBI verification account immediately to avoid digital arrest.',
  },
  {
    id: 'upi-refund-qr',
    label: 'UPI Refund QR',
    badge: 'Zero-Width',
    text: 'Congratulations! Your order refund of ₹4,500 is approved.\u200B Scan QR code and enter your UPI PIN to receive money instantly. Track status: https://bit.ly/3refund-upi-now',
  },
  {
    id: 'courier-customs',
    label: 'Courier Customs',
    badge: 'IP Host',
    text: 'India Post Alert: Your parcel could not be delivered due to unpaid customs fee of Rs. 299. Pay now within 12 hrs at http://198.51.100.42/pay or package will be returned.',
  },
  {
    id: 'legit-bank-debit',
    label: 'Legit Bank Debit',
    badge: 'Safe',
    isSafe: true,
    text: 'Your A/c XX4821 is debited by INR 850.00 on 29-12-26 at FRESH MART via UPI Ref 636412345678. Not you? Call your bank helpline on the back of your card or SMS BLOCK.',
  },
  {
    id: 'legit-otp-reminder',
    label: 'Legit OTP Alert',
    badge: 'Safe',
    isSafe: true,
    text: 'Security Alert: Your login OTP is 482910. Valid for 5 minutes. Never share OTP, UPI PIN, or CVV with anyone. Our bank never asks for your PIN over a call or link.',
  },
];

const RISK_META: Record<
  RiskLevel,
  {
    label: string;
    ring: string;
    glow: string;
    badge: string;
    dot: string;
    panel: string;
  }
> = {
  safe: {
    label: 'Safe',
    ring: '#34d399',
    glow: 'rgba(52, 211, 153, 0.22)',
    badge: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200',
    dot: 'bg-emerald-400',
    panel: 'from-emerald-950/50 via-slate-900/70 to-slate-950/80 border-emerald-500/30',
  },
  caution: {
    label: 'Caution',
    ring: '#facc15',
    glow: 'rgba(250, 204, 21, 0.22)',
    badge: 'border-yellow-500/40 bg-yellow-500/15 text-yellow-200',
    dot: 'bg-yellow-400',
    panel: 'from-yellow-950/40 via-slate-900/70 to-slate-950/80 border-yellow-500/30',
  },
  suspicious: {
    label: 'Suspicious',
    ring: '#fb923c',
    glow: 'rgba(251, 146, 60, 0.24)',
    badge: 'border-amber-500/45 bg-amber-500/15 text-amber-200',
    dot: 'bg-amber-400',
    panel: 'from-amber-950/45 via-slate-900/70 to-slate-950/80 border-amber-500/35',
  },
  critical: {
    label: 'Critical Threat',
    ring: '#f43f5e',
    glow: 'rgba(244, 63, 94, 0.28)',
    badge: 'border-rose-500/50 bg-rose-500/20 text-rose-200',
    dot: 'bg-rose-500',
    panel: 'from-rose-950/55 via-slate-900/75 to-slate-950/85 border-rose-500/40',
  },
};

const SEVERITY_STYLE: Record<Severity, { badge: string; mark: string; border: string }> = {
  low: {
    badge: 'border-sky-500/40 bg-sky-500/15 text-sky-200',
    mark: 'bg-sky-500/25 text-sky-100 border-b-2 border-sky-400',
    border: 'border-l-sky-400 border-slate-800',
  },
  medium: {
    badge: 'border-amber-500/40 bg-amber-500/15 text-amber-200',
    mark: 'bg-amber-500/25 text-amber-100 border-b-2 border-amber-400',
    border: 'border-l-amber-400 border-slate-800',
  },
  high: {
    badge: 'border-orange-500/45 bg-orange-500/20 text-orange-200',
    mark: 'bg-orange-500/30 text-orange-100 border-b-2 border-orange-400',
    border: 'border-l-orange-400 border-slate-800',
  },
  critical: {
    badge: 'border-rose-500/50 bg-rose-500/25 text-rose-100',
    mark: 'bg-rose-500/30 text-rose-50 border-b-2 border-rose-400',
    border: 'border-l-rose-500 border-rose-500/30',
  },
};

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

const GAUGE_TICKS = Array.from({ length: 21 }, (_, i) => {
  const angle = Math.PI - (i / 20) * Math.PI;
  const isMajor = i % 5 === 0;
  const rOuter = 94;
  const rInner = isMajor ? 84 : 88;
  return {
    i,
    isMajor,
    x1: 110 + rInner * Math.cos(angle),
    y1: 108 - rInner * Math.sin(angle),
    x2: 110 + rOuter * Math.cos(angle),
    y2: 108 - rOuter * Math.sin(angle),
  };
});

function RiskGauge({ score, level }: { score: number; level: RiskLevel }) {
  const safeScore = Math.max(0, Math.min(100, Math.round(score)));
  const radius = 74;
  const circumference = Math.PI * radius;
  const strokeDashoffset = circumference * (1 - safeScore / 100);
  const meta = RISK_META[level];

  return (
    <div className="flex flex-col items-center justify-center">
      <svg
        viewBox="0 0 220 126"
        className="h-auto w-full max-w-[230px]"
        role="img"
        aria-label={`Risk score ${safeScore} out of 100, ${meta.label}`}
      >
        <defs>
          <radialGradient id="klGaugeGlow" cx="50%" cy="85%" r="60%">
            <stop offset="0%" stopColor={meta.glow} />
            <stop offset="100%" stopColor="rgba(15,23,42,0)" />
          </radialGradient>
        </defs>
        <circle cx="110" cy="108" r="82" fill="url(#klGaugeGlow)" />
        {GAUGE_TICKS.map((tick) => (
          <line
            key={tick.i}
            x1={tick.x1}
            y1={tick.y1}
            x2={tick.x2}
            y2={tick.y2}
            stroke={tick.isMajor ? '#64748b' : '#334155'}
            strokeWidth={tick.isMajor ? 2 : 1.1}
            strokeLinecap="round"
          />
        ))}
        <path
          d="M 36 108 A 74 74 0 0 1 184 108"
          fill="none"
          stroke="#1e293b"
          strokeWidth="13"
          strokeLinecap="round"
        />
        <path
          d="M 36 108 A 74 74 0 0 1 184 108"
          fill="none"
          stroke={meta.ring}
          strokeWidth="13"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          style={{
            transition: 'stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1), stroke 300ms ease',
          }}
        />
        <text
          x="110"
          y="88"
          textAnchor="middle"
          className="fill-white text-[40px] font-bold"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {safeScore}
        </text>
        <text
          x="110"
          y="108"
          textAnchor="middle"
          className="fill-slate-400 text-[10px] font-semibold uppercase tracking-[0.14em]"
        >
          risk / 100
        </text>
      </svg>
    </div>
  );
}

export function ScannerLab({
  inputText,
  onInputChange,
  analysis,
  rules,
  onNavigateTab,
}: ScannerLabProps) {
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [severityFilter, setSeverityFilter] = useState<'all' | Severity>('all');
  const [copiedUrlIdx, setCopiedUrlIdx] = useState<number | null>(null);
  const [history, setHistory] = useState<ScanHistoryEntry[]>([]);
  const findingRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    const trimmed = inputText.trim();
    if (!trimmed) return;
    setSeverityFilter('all');
    const isDemoPreset = DEMO_SAMPLES.some((sample) => sample.text === inputText);
    const delayMs = isDemoPreset ? 0 : 700;
    const timer = window.setTimeout(() => {
      const shortLabel = trimmed.length > 28 ? `${trimmed.slice(0, 26)}…` : trimmed;
      setHistory((prev) => {
        const next = prev.filter((item) => item.text !== inputText);
        return [
          {
            id: `${analysis.score}-${trimmed.slice(0, 20)}`,
            label: shortLabel,
            score: analysis.score,
            level: analysis.level,
            text: inputText,
          },
          ...next,
        ].slice(0, 4);
      });
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [inputText, analysis.score, analysis.level]);

  const safeHighlights = useMemo(
    () => getSafeHighlights(inputText, analysis.highlights),
    [inputText, analysis.highlights]
  );

  const severityCounts = useMemo(() => {
    const counts: Record<Severity, number> = { low: 0, medium: 0, high: 0, critical: 0 };
    for (const h of safeHighlights) counts[h.severity] += 1;
    return counts;
  }, [safeHighlights]);

  const riskMeta = RISK_META[analysis.level];
  const highlightedKey = activeKey ?? hoveredKey;
  const hasInput = inputText.trim().length > 0;
  const enabledRules = rules.filter((r) => r.enabled).length;

  const handlePaste = async () => {
    setPasteNotice(null);
    if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
      try {
        const text = await navigator.clipboard.readText();
        if (text) {
          onInputChange(text);
          setPasteNotice('Pasted from clipboard and analyzed locally.');
        } else {
          setPasteNotice('Clipboard is empty. Copy a message and try again.');
        }
        return;
      } catch {
        // Permission denied or unsupported context
      }
    }
    setPasteNotice('Clipboard blocked by browser. Paste manually with Ctrl+V / long-press.');
  };

  const handleCopyDefanged = async (raw: string, idx: number) => {
    const ok = await copyPlainText(defangUrl(raw));
    if (ok) {
      setCopiedUrlIdx(idx);
      window.setTimeout(() => setCopiedUrlIdx(null), 1800);
    }
  };

  const handleJumpToFinding = (key: string) => {
    setActiveKey(key);
    const el = findingRefs.current[key];
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Input Workbench */}
      <section className="rounded-2xl border border-cyan-500/20 bg-slate-900/70 p-4 shadow-[0_0_40px_rgba(8,145,178,0.08)] backdrop-blur sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-white sm:text-xl">
              <Search className="h-5 w-5 text-cyan-400" />
              Live Scam Scanner &amp; Forensics Lab
            </h2>
            <p className="text-xs text-slate-400 sm:text-sm">
              Paste any SMS, WhatsApp forward, UPI lure, or URL. Deterministic analysis runs 100% locally with {enabledRules} active rules.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-200 whitespace-nowrap">
            <ShieldCheck className="h-3.5 w-3.5" />
            0 bytes sent · Offline
          </span>
        </div>

        <label htmlFor="kavachlens-scanner-input" className="sr-only">
          Message or URL to analyze
        </label>
        <textarea
          id="kavachlens-scanner-input"
          value={inputText}
          onChange={(e) => onInputChange(e.target.value)}
          rows={5}
          placeholder="Paste suspicious Indian SMS, WhatsApp forward, UPI prompt, or URL here..."
          className="w-full resize-y rounded-xl border border-slate-700/80 bg-slate-950/90 px-4 py-3 font-mono text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 transition focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void handlePaste();
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-500/25 sm:text-sm"
            >
              <ClipboardPaste className="h-4 w-4" />
              Paste from Clipboard
            </button>
            <button
              type="button"
              onClick={() => {
                setPasteNotice(null);
                setActiveKey(null);
                setHoveredKey(null);
                onInputChange('');
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:text-white sm:text-sm"
            >
              <Trash2 className="h-4 w-4" />
              Clear
            </button>
          </div>

          <span className="font-mono text-xs text-slate-400" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {inputText.length.toLocaleString()} chars · {analysis.latencyMs.toFixed(2)} ms
          </span>
        </div>

        {pasteNotice && (
          <p role="status" className="mt-2.5 text-xs font-medium text-cyan-300">
            {pasteNotice}
          </p>
        )}

        {/* Demo Chips + Session History */}
        <div className="mt-4 border-t border-slate-800/80 pt-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Try anonymized India demo samples
            </p>
            {history.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto">
                <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Recent:
                </span>
                {history.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onInputChange(item.text)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-700 bg-slate-950/70 px-2.5 py-0.5 text-[11px] text-slate-300 transition hover:border-cyan-400/50 hover:text-white"
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${RISK_META[item.level].dot}`} />
                    <span className="max-w-[90px] truncate">{item.label}</span>
                    <span className="font-mono text-[10px] text-slate-400">{item.score}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:overflow-visible">
            {DEMO_SAMPLES.map((sample) => {
              const selected = inputText === sample.text;
              return (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => {
                    setPasteNotice(null);
                    setActiveKey(null);
                    onInputChange(sample.text);
                  }}
                  className={`flex min-h-[42px] shrink-0 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                    selected
                      ? 'border-cyan-400/70 bg-cyan-500/15 text-cyan-100 shadow-[0_0_18px_rgba(34,211,238,0.14)]'
                      : 'border-slate-800 bg-slate-950/70 text-slate-200 hover:border-slate-600 hover:bg-slate-900'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        sample.isSafe ? 'bg-emerald-400' : 'bg-rose-400'
                      }`}
                    />
                    <span className="truncate">{sample.label}</span>
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      sample.isSafe
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {sample.badge}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Risk Gauge & Verdict Overview */}
      {hasInput && (
        <>
          <section
            className={`rounded-2xl border bg-gradient-to-br p-4 sm:p-6 ${riskMeta.panel}`}
          >
            <div className="grid gap-6 md:grid-cols-[240px_1fr] md:items-center">
              <div className="flex flex-col items-center rounded-xl border border-slate-800/80 bg-slate-950/70 p-4">
                <RiskGauge score={analysis.score} level={analysis.level} />
                <span
                  className={`mt-1 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${riskMeta.badge}`}
                >
                  <span className={`h-2 w-2 rounded-full ${riskMeta.dot}`} />
                  {riskMeta.label}
                </span>
              </div>

              <div className="min-w-0 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg border border-cyan-500/35 bg-cyan-500/15 px-2.5 py-1 font-mono text-xs font-semibold text-cyan-200">
                    {analysis.latencyMs.toFixed(2)} ms local scan
                  </span>
                  <span className="rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1 text-xs font-medium text-slate-300">
                    {analysis.matchedRules.length} rule{analysis.matchedRules.length === 1 ? '' : 's'} triggered
                  </span>
                  <span className="rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1 text-xs font-medium text-slate-300">
                    {analysis.urls.length} URL{analysis.urls.length === 1 ? '' : 's'}
                  </span>
                  <span
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      analysis.charAnomalies.length > 0
                        ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                        : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                    }`}
                  >
                    {analysis.charAnomalies.length} Unicode anomal{analysis.charAnomalies.length === 1 ? 'y' : 'ies'}
                  </span>
                </div>

                <p className="text-base font-medium leading-relaxed text-white sm:text-lg">
                  {analysis.summary}
                </p>

                <div className="flex flex-wrap items-center gap-2.5">
                  {onNavigateTab && (
                    <>
                      <button
                        type="button"
                        onClick={() => onNavigateTab('action')}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-sm font-bold text-slate-950 transition hover:bg-cyan-400"
                      >
                        Open India Action Kit
                        <ArrowRight className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigateTab('visualizer')}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:border-cyan-400/60"
                      >
                        <Box className="h-4 w-4 text-cyan-400" />
                        Inspect 3D Attack Path
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Inline Highlighted Citations */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white">Highlighted Message Citations</h3>
                <p className="text-xs text-slate-400">
                  Hover or tap any highlighted phrase to cross-highlight its forensic evidence card.
                </p>
              </div>
              {safeHighlights.length === 0 ? (
                <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                  0 suspicious spans
                </span>
              ) : safeHighlights.length > 1 ? (
                <div className="flex flex-wrap gap-1.5">
                  {(['all', 'critical', 'high', 'medium', 'low'] as const).map((sev) => {
                    if (sev !== 'all' && severityCounts[sev] === 0) return null;
                    const active = severityFilter === sev;
                    return (
                      <button
                        key={sev}
                        type="button"
                        onClick={() => setSeverityFilter(sev)}
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize transition ${
                          active
                            ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                            : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {sev === 'all' ? `All (${safeHighlights.length})` : `${sev} (${severityCounts[sev]})`}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>

            <div className="whitespace-pre-wrap break-words rounded-xl border border-slate-800 bg-slate-950/90 p-4 font-mono text-sm leading-relaxed text-slate-200">
              {(() => {
                const nodes: ReactNode[] = [];
                let cursor = 0;
                safeHighlights.forEach((h, i) => {
                  const key = `${h.ruleId}-${h.start}-${h.end}-${i}`;
                  if (h.start > cursor) {
                    nodes.push(<span key={`txt-${cursor}`}>{inputText.slice(cursor, h.start)}</span>);
                  }
                  const style = SEVERITY_STYLE[h.severity];
                  const isFocused = highlightedKey === key;
                  nodes.push(
                    <mark
                      key={key}
                      onClick={() => handleJumpToFinding(key)}
                      onMouseEnter={() => setHoveredKey(key)}
                      onMouseLeave={() => setHoveredKey(null)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleJumpToFinding(key);
                        }
                      }}
                      className={`cursor-pointer rounded px-0.5 transition ${style.mark} ${
                        isFocused ? 'ring-2 ring-cyan-300 ring-offset-1 ring-offset-slate-950' : ''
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

            {safeHighlights.length > 0 && (
              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                {safeHighlights.map((h, i) => {
                  const key = `${h.ruleId}-${h.start}-${h.end}-${i}`;
                  if (severityFilter !== 'all' && h.severity !== severityFilter) return null;
                  const style = SEVERITY_STYLE[h.severity];
                  const isFocused = highlightedKey === key;
                  return (
                    <div
                      key={key}
                      ref={(el) => {
                        findingRefs.current[key] = el;
                      }}
                      onClick={() => setActiveKey(isFocused && activeKey === key ? null : key)}
                      onMouseEnter={() => setHoveredKey(key)}
                      onMouseLeave={() => setHoveredKey(null)}
                      className={`cursor-pointer rounded-xl border border-l-4 p-3.5 transition ${style.border} ${
                        isFocused
                          ? 'bg-slate-800/80 ring-1 ring-cyan-400/50'
                          : 'bg-slate-950/70 hover:bg-slate-900'
                      }`}
                    >
                      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${style.badge}`}
                        >
                          {h.severity}
                        </span>
                        <code className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-cyan-200">
                          {h.ruleId}
                        </code>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">{h.reason}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* URL Anatomy Breakdown (strictly non-clickable defanged text) */}
          {analysis.urls.length > 0 && (() => {
            const hasRiskyUrl = analysis.urls.some((item) => item.riskContribution > 0);
            return (
              <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-base font-bold text-white">
                    <Link2 className={`h-4 w-4 ${hasRiskyUrl ? 'text-amber-400' : 'text-emerald-400'}`} />
                    URL Anatomy Breakdown (Defanged — Non-Clickable)
                  </h3>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      hasRiskyUrl
                        ? 'border-amber-500/35 bg-amber-500/15 text-amber-200'
                        : 'border-emerald-500/35 bg-emerald-500/15 text-emerald-200'
                    }`}
                  >
                    {hasRiskyUrl ? 'Links neutralized' : 'Official domain verified'}
                  </span>
                </div>

                <div className="space-y-3" data-testid="url-breakdown-section">
                  {analysis.urls.map((u, idx) => {
                    const isCleanUrl = u.riskContribution === 0;
                    return (
                      <div
                        key={`${u.raw}-${idx}`}
                        className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/80 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p
                            className={`select-all break-all font-mono text-xs font-semibold sm:text-sm ${
                              isCleanUrl ? 'text-emerald-200' : 'text-amber-200'
                            }`}
                          >
                            {defangUrl(u.raw)}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              void handleCopyDefanged(u.raw, idx);
                            }}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-cyan-400/60"
                          >
                            <Copy className="h-3 w-3" />
                            {copiedUrlIdx === idx ? 'Copied!' : 'Copy Defanged'}
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                          <div className="min-w-0 rounded-lg border border-slate-800 bg-slate-900/70 p-2">
                            <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                              Protocol
                            </span>
                            <span className="break-all font-mono text-cyan-300">{u.protocol || '(none)'}</span>
                          </div>
                          <div className="min-w-0 rounded-lg border border-slate-800 bg-slate-900/70 p-2">
                            <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                              Subdomain
                            </span>
                            <span className="break-all font-mono text-slate-200">{u.subdomain || '(none)'}</span>
                          </div>
                          <div
                            className={`min-w-0 rounded-lg border p-2 ${
                              isCleanUrl
                                ? 'border-emerald-500/35 bg-emerald-500/10'
                                : 'border-amber-500/35 bg-amber-500/10'
                            }`}
                          >
                            <span
                              className={`block text-[10px] font-semibold uppercase tracking-wider ${
                                isCleanUrl ? 'text-emerald-300' : 'text-amber-300'
                              }`}
                            >
                              Domain / Host
                            </span>
                            <span
                              className={`break-all font-mono font-bold ${
                                isCleanUrl ? 'text-emerald-100' : 'text-amber-100'
                              }`}
                            >
                              {u.domain.replace(/\./g, '[.]')}
                            </span>
                          </div>
                          <div className="min-w-0 rounded-lg border border-slate-800 bg-slate-900/70 p-2">
                            <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                              Path / Query
                            </span>
                            <span className="break-all font-mono text-slate-200">
                              {u.path || '/'}{u.query}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {u.userinfo && (
                            <span className="rounded-full border border-rose-500/45 bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-rose-200">
                              @-userinfo trap: {u.userinfo}
                            </span>
                          )}
                          {u.isIpAddress && (
                            <span className="rounded-full border border-rose-500/45 bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-rose-200">
                              IP Host
                            </span>
                          )}
                          {u.isPunycode && (
                            <span className="rounded-full border border-rose-500/45 bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-rose-200">
                              Punycode xn--
                            </span>
                          )}
                          {u.isShortener && (
                            <span className="rounded-full border border-amber-500/45 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                              Shortener
                            </span>
                          )}
                          {u.flags.map((flag) => (
                            <span
                              key={flag}
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                flag === 'verified_official_domain'
                                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                                  : 'border-rose-500/35 bg-rose-500/15 text-rose-200'
                              }`}
                            >
                              {flag}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })()}

          {/* Collapsible Raw Char X-Ray */}
          <details className="group overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-4 transition hover:bg-slate-800/50 sm:px-6">
              <div className="min-w-0">
                <h3 className="flex items-center gap-2 text-base font-bold text-white">
                  <Eye className="h-4 w-4 text-cyan-400" />
                  Unicode &amp; Homoglyph X-Ray Inspector
                </h3>
                <p className="text-xs text-slate-400">
                  Shows Cyrillic/Greek look-alikes, zero-width invisibles, bidi overrides, and control chars.
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
                  analysis.charAnomalies.length > 0
                    ? 'bg-rose-500/20 text-rose-200 border border-rose-500/40'
                    : 'bg-emerald-500/15 text-emerald-200 border border-emerald-500/35'
                }`}
              >
                {analysis.charAnomalies.length > 0
                  ? `${analysis.charAnomalies.length} flagged`
                  : 'ASCII clean'}
              </span>
            </summary>

            <div className="border-t border-slate-800 bg-slate-950/60 px-4 py-4 sm:px-6">
              {analysis.charAnomalies.length === 0 ? (
                <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
                  No homoglyph, zero-width, bidi override, or control character anomalies detected.
                </p>
              ) : (
                <div className="space-y-2">
                  {analysis.charAnomalies.map((a, idx) => (
                    <div
                      key={`${a.codePoint}-${a.index}-${idx}`}
                      className="flex flex-wrap items-start gap-3 rounded-xl border border-rose-500/35 bg-rose-950/40 px-3.5 py-2.5 text-xs"
                    >
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-rose-400/40 bg-slate-950 font-mono text-sm font-bold text-rose-200">
                        {a.type === 'zwsp' || a.type === 'bidi' || a.type === 'control' ? '␣' : a.char}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <code className="rounded bg-rose-500/25 px-1.5 py-0.5 font-mono text-[11px] font-bold text-rose-100">
                            {a.codePoint}
                          </code>
                          <span className="font-semibold text-white">{a.name}</span>
                          <span className="font-mono text-slate-400">pos {a.index}</span>
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] uppercase text-slate-300">
                            {a.type}
                          </span>
                        </div>
                        {a.looksLike && (
                          <p className="mt-1 text-rose-200">
                            Mimics standard Latin character <code className="rounded bg-slate-900 px-1 font-mono">{a.looksLike}</code>.
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </details>

          {/* Triggered Rules Breakdown */}
          {analysis.matchedRules.length > 0 && (
            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6">
              <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-white">
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                Triggered Detection Rules ({analysis.matchedRules.length})
              </h3>
              <div className="space-y-2.5">
                {analysis.matchedRules.map((mr) => (
                  <div
                    key={mr.ruleId}
                    className="rounded-xl border border-slate-800 bg-slate-950/75 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-white">{mr.name}</span>
                        <code className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-cyan-200">
                          {mr.ruleId}
                        </code>
                      </div>
                      <span className="rounded-full border border-rose-500/35 bg-rose-500/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-rose-200">
                        +{mr.scoreContribution} pts
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-300 sm:text-sm">{mr.reason}</p>
                    {mr.indianContext && (
                      <p className="mt-1 text-[11px] text-cyan-300/90">
                        India context: {mr.indianContext}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Why Safe? Panel */}
          {(analysis.level === 'safe' || analysis.level === 'caution' || analysis.safeSignals.length > 0) && (
            <section className="rounded-2xl border border-emerald-500/30 bg-emerald-950/30 p-4 sm:p-6">
              <h3 className="flex items-center gap-2 text-base font-bold text-emerald-200">
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                Why Safe? (Positive Legitimacy Signals)
              </h3>
              {analysis.safeSignals.length > 0 ? (
                <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {analysis.safeSignals.map((sig) => (
                    <li
                      key={sig.id}
                      className="rounded-xl border border-emerald-500/25 bg-slate-950/60 p-3"
                    >
                      <p className="text-xs font-bold text-emerald-200 sm:text-sm">{sig.label}</p>
                      <p className="mt-0.5 text-xs text-slate-300">{sig.detail}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-emerald-100/90">
                  No strong scam heuristics fired on this text.
                </p>
              )}
              <p className="mt-3 rounded-xl border border-emerald-500/25 bg-slate-950/70 p-3 text-xs leading-relaxed text-slate-300">
                <strong className="text-emerald-200">Honest caveat:</strong> Clean text does not guarantee safety. A local text scan cannot catch voice calls, spoofed caller IDs, video-call coercion, or edited screenshots.
              </p>
            </section>
          )}
        </>
      )}
    </div>
  );
}

export default ScannerLab;
