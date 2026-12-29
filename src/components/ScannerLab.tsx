import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Box,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Copy,
  Link2Off,
  Microscope,
  Shield,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { HighlightSpan, RiskLevel, ScannerLabProps, Severity } from '../types';

interface DemoSample {
  id: string;
  label: string;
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
    tone: 'critical',
    text: 'URGENT: Dear SBI Customer, your YONO KYC will expire today. Update PAN immediately at http://sb\u0456-kyc-update.top/verify or account will be blocked.',
  },
  {
    id: 'digital-arrest',
    label: 'Digital Arrest Script',
    tone: 'critical',
    text: 'URGENT: This is CBI Cyber Crime Branch. A parcel with illegal items is linked to your Aadhaar. Do not disconnect this video call. Transfer Rs. 45,000 to the RBI verification account immediately to avoid digital arrest.',
  },
  {
    id: 'upi-refund-qr',
    label: 'UPI Refund QR',
    tone: 'critical',
    text: 'Congratulations! Your order refund of ₹4,500 is approved.\u200B Scan QR code and enter your UPI PIN to receive money instantly. Track status: https://bit.ly/3refund-upi-now',
  },
  {
    id: 'courier-customs',
    label: 'Courier Fee · IP URL',
    tone: 'warning',
    text: 'India Post Alert: Your parcel could not be delivered due to unpaid customs fee of Rs. 299. Pay now within 12 hrs at http://198.51.100.42/pay or package will be returned.',
  },
  {
    id: 'legit-bank-debit',
    label: 'Legit Bank Debit',
    tone: 'safe',
    text: 'Your A/c XX4821 is debited by INR 850.00 on 29-12-26 at FRESH MART via UPI Ref 636412345678. Not you? Call your bank helpline on the back of your card or SMS BLOCK.',
  },
  {
    id: 'legit-otp-reminder',
    label: 'Legit OTP Reminder',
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
  }
> = {
  safe: {
    label: 'SAFE',
    ring: '#0F766E',
    badge: 'bg-[#064E3B] text-[#A7F3D0] border border-[#0F766E]/60',
    dot: 'bg-[#10B981]',
  },
  caution: {
    label: 'CAUTION',
    ring: '#B45309',
    badge: 'bg-[#451A03] text-[#FDE68A] border border-[#B45309]/60',
    dot: 'bg-[#F59E0B]',
  },
  suspicious: {
    label: 'HIGH RISK',
    ring: '#B91C1C',
    badge: 'bg-[#450A0A] text-[#FECACA] border border-[#B91C1C]/70',
    dot: 'bg-[#EF4444]',
  },
  critical: {
    label: 'CRITICAL',
    ring: '#DC2626',
    badge: 'bg-[#450A0A] text-[#FECACA] border border-[#DC2626]/80',
    dot: 'bg-[#EF4444]',
  },
};

const SEVERITY_STYLE: Record<Severity, { pill: string; mark: string }> = {
  low: {
    pill: 'bg-[#172554] text-[#DBEAFE] border border-[#1D4ED8]/50',
    mark: 'bg-[#172554] text-[#DBEAFE] border-b-2 border-[#3B82F6]',
  },
  medium: {
    pill: 'bg-[#451A03] text-[#FDE68A] border border-[#B45309]/60',
    mark: 'bg-[#451A03] text-[#FDE68A] border-b-2 border-[#D97706]',
  },
  high: {
    pill: 'bg-[#450A0A] text-[#FECACA] border border-[#B91C1C]/70',
    mark: 'bg-[#450A0A] text-[#FECACA] border-b-2 border-[#DC2626]',
  },
  critical: {
    pill: 'bg-[#450A0A] text-[#FECACA] border border-[#DC2626]/80',
    mark: 'bg-[#7F1D1D] text-white border-b-2 border-[#EF4444]',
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

function RiskGauge({ score, level }: { score: number; level: RiskLevel }) {
  const safeScore = Math.max(0, Math.min(100, Math.round(score)));
  const radius = 74;
  const circumference = Math.PI * radius;
  const strokeDashoffset = circumference * (1 - safeScore / 100);
  const meta = RISK_META[level];

  return (
    <div className="flex flex-col items-center justify-center py-2">
      <svg
        viewBox="0 0 210 124"
        className="h-auto w-full max-w-[224px]"
        role="img"
        aria-label={`Risk score ${safeScore} out of 100, ${meta.label}`}
      >
        <path
          d="M 31 102 A 74 74 0 0 1 179 102"
          fill="none"
          stroke="#263554"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d="M 31 102 A 74 74 0 0 1 179 102"
          fill="none"
          stroke={meta.ring}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          style={{
            transition: 'stroke-dashoffset 260ms cubic-bezier(0.2, 0, 0, 1), stroke 200ms ease',
          }}
        />
        <text
          x="105"
          y="92"
          textAnchor="middle"
          className="fill-[#F1F5F9] text-[34px] font-bold"
          style={{
            fontFamily: 'Georgia, Cambria, "Times New Roman", serif',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {safeScore} / 100
        </text>
      </svg>
      <span className={`mt-1 rounded-full px-3 py-1 text-[11px] font-bold tracking-wider ${meta.badge}`}>
        {meta.label}
      </span>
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
  const [activeIdx, setActiveIdx] = useState(0);
  const [xrayFilter, setXrayFilter] = useState<'anomalies' | 'non-ascii'>('anomalies');
  const [copiedUrlIdx, setCopiedUrlIdx] = useState<number | null>(null);

  const safeHighlights = useMemo(
    () => getSafeHighlights(inputText, analysis.highlights),
    [inputText, analysis.highlights]
  );

  useEffect(() => {
    setActiveIdx(0);
  }, [inputText, safeHighlights.length]);

  const activeHighlight = safeHighlights[activeIdx] ?? null;
  const hasInput = inputText.trim().length > 0;
  const enabledRules = rules.filter((r) => r.enabled).length;
  const detectedPattern =
    analysis.matchedRules[0]?.name ??
    (analysis.level === 'safe' ? 'No Threat Pattern' : 'Suspicious Signals');

  const handlePaste = async () => {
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
  };

  const handleCopyDefanged = async (raw: string, idx: number) => {
    const ok = await copyPlainText(defangUrl(raw));
    if (ok) {
      setCopiedUrlIdx(idx);
      window.setTimeout(() => setCopiedUrlIdx(null), 1800);
    }
  };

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
    <div className="mx-auto max-w-6xl space-y-6 pb-8 text-[#F1F5F9]">
      {/* Editorial Hero Header */}
      <header className="max-w-3xl space-y-2.5 pt-1">
        <h2
          className="text-[28px] font-bold leading-[1.15] tracking-tight text-[#F8FAFC] sm:text-[36px]"
          style={{ fontFamily: 'Georgia, Cambria, "Times New Roman", serif' }}
        >
          Check a suspicious SMS, WhatsApp forward, or link — privately.
        </h2>
        <p className="text-sm leading-relaxed text-[#94A3B8] sm:text-[15px]">
          Paste any message to spot Indian scam patterns, sneaky look-alike URLs, and hidden Unicode tricks in milliseconds.
        </p>
      </header>

      {/* Primary Input Card */}
      <section className="rounded-2xl border border-[#263554] bg-[#131E36] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.25)] sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <label
              htmlFor="kl-stitch-input"
              className="text-sm font-semibold text-[#F1F5F9]"
            >
              Paste suspicious message or URL
            </label>
            <span
              className="rounded-full border border-[#263554] bg-[#1C2A48] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#CBD5E1]"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {inputText.length} chars
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void handlePaste();
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#263554] bg-[#1C2A48] px-3.5 py-1.5 text-xs font-semibold text-[#F1F5F9] transition hover:border-[#384C75] hover:bg-[#243456]"
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              Paste
            </button>
            <button
              type="button"
              onClick={() => {
                setPasteNotice(null);
                onInputChange('');
              }}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#263554] bg-[#131E36] px-3.5 py-1.5 text-xs font-semibold text-[#CBD5E1] transition hover:border-[#384C75] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>
        </div>

        <textarea
          id="kl-stitch-input"
          value={inputText}
          onChange={(e) => onInputChange(e.target.value)}
          rows={4}
          placeholder="URGENT: Dear SBI Customer, your YONO KYC will expire today. Update PAN immediately at http://sbі-kyc-update.top/verify..."
          className="w-full resize-y rounded-xl border border-[#263554] bg-[#090F1D] px-4 py-3.5 font-mono text-[13px] leading-relaxed text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 sm:text-sm"
        />

        {/* Sample Pills */}
        <div className="mt-3.5 flex items-center gap-2 overflow-x-auto pb-1">
          <span className="shrink-0 text-xs font-medium text-[#94A3B8]">Try a sample:</span>
          {DEMO_SAMPLES.map((sample) => {
            const active = inputText === sample.text;
            const dotClass =
              sample.tone === 'critical'
                ? 'bg-[#EF4444]'
                : sample.tone === 'warning'
                  ? 'bg-[#F59E0B]'
                  : 'bg-[#10B981]';
            return (
              <button
                key={sample.id}
                type="button"
                onClick={() => {
                  setPasteNotice(null);
                  onInputChange(sample.text);
                }}
                className={`inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-[#1D4ED8] bg-[#172554] text-[#DBEAFE]'
                    : 'border-[#263554] bg-[#1C2A48]/70 text-[#CBD5E1] hover:border-[#384C75] hover:text-white'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${dotClass}`} />
                {sample.label}
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#263554] pt-4">
          <p className="text-xs text-[#94A3B8]">
            {pasteNotice ?? `Processed purely in browser memory · ${enabledRules} rules active.`}
          </p>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {hasInput && onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('visualizer')}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#263554] bg-[#1C2A48] px-4 py-2 text-xs font-semibold text-[#F1F5F9] transition hover:border-[#384C75] sm:flex-initial sm:text-sm"
              >
                <Box className="h-4 w-4 text-[#60A5FA]" />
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
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#1E40AF] sm:flex-initial"
            >
              <Shield className="h-4 w-4" />
              {hasInput ? 'Action Kit & Report' : 'Try Sample & Scan'}
            </button>
          </div>
        </div>
      </section>

      {/* Main 12-Column Forensics Grid (5 / 7) */}
      {hasInput && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column (5 cols): Risk Assessment + URL Anatomy */}
          <div className="space-y-6 lg:col-span-5">
            <section className="rounded-2xl border border-[#263554] bg-[#131E36] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.25)]">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-[#F1F5F9]">Risk Assessment</h3>
                <span
                  className="rounded-full border border-[#263554] bg-[#1C2A48] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#CBD5E1]"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {analysis.latencyMs.toFixed(1)} ms
                </span>
              </div>

              <RiskGauge score={analysis.score} level={analysis.level} />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#263554] pt-3.5 text-xs">
                <span className="text-[#94A3B8]">Detected pattern</span>
                <span className="rounded-full border border-[#263554] bg-[#1C2A48] px-3 py-1 font-semibold text-[#F1F5F9]">
                  {detectedPattern}
                </span>
              </div>
            </section>

            {/* URL Anatomy (Defanged, 2x2 grid, strictly non-clickable) */}
            <section className="rounded-2xl border border-[#263554] bg-[#131E36] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.25)]">
              <div className="mb-4 flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[#F1F5F9]">URL Anatomy</h3>
                  <p className="text-xs text-[#94A3B8]">Defanged plain text · Never clickable</p>
                </div>
                <Link2Off className="h-4 w-4 shrink-0 text-[#94A3B8]" aria-hidden="true" />
              </div>

              {analysis.urls.length === 0 ? (
                <div className="rounded-xl border border-[#263554] bg-[#090F1D] p-4 text-xs text-[#94A3B8]">
                  No URLs detected in this message.
                </div>
              ) : (
                <div className="space-y-4" data-testid="url-breakdown-section">
                  {analysis.urls.map((u, idx) => {
                    const hasRisk = u.riskContribution > 0;
                    const isVerified = !hasRisk && u.flags.includes('verified_official_domain');
                    const isRiskyTld = u.flags.includes('risky_tld');
                    const isInsecureHttp = u.protocol.toLowerCase() === 'http:' || u.protocol.toLowerCase() === 'hxxp:';

                    return (
                      <div key={`${u.raw}-${idx}`} className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#263554] bg-[#090F1D] px-3 py-2">
                          <span className="select-all break-all font-mono text-xs text-[#CBD5E1]">
                            {defangUrl(u.raw)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              void handleCopyDefanged(u.raw, idx);
                            }}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#263554] bg-[#1C2A48] px-2 py-1 text-[10px] font-semibold text-[#F1F5F9] transition hover:border-[#384C75]"
                          >
                            <Copy className="h-3 w-3" />
                            {copiedUrlIdx === idx ? 'Copied!' : 'Copy'}
                          </button>
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <div
                            className={`rounded-xl border p-3 ${
                              isInsecureHttp && !isVerified
                                ? 'border-[#B45309]/70 bg-[#451A03]'
                                : 'border-[#263554] bg-[#1C2A48]/70'
                            }`}
                          >
                            <p className="break-all font-mono text-xs font-semibold text-[#F8FAFC]">
                              {u.protocol || '(none)'}
                            </p>
                            <p
                              className={`mt-0.5 text-[11px] font-medium ${
                                isInsecureHttp && !isVerified ? 'text-[#FDE68A]' : 'text-[#94A3B8]'
                              }`}
                            >
                              {isInsecureHttp && !isVerified ? 'HTTP-only warning' : 'Scheme / protocol'}
                            </p>
                          </div>

                          <div
                            className={`rounded-xl border p-3 ${
                              hasRisk
                                ? 'border-[#B91C1C]/70 bg-[#450A0A]'
                                : isVerified
                                  ? 'border-[#0F766E]/70 bg-[#064E3B]'
                                  : 'border-[#263554] bg-[#1C2A48]/70'
                            }`}
                          >
                            <p className="break-all font-mono text-xs font-semibold text-[#F8FAFC]">
                              {(u.subdomain ? `${u.subdomain}.` : '') + u.domain.replace(/\./g, '[.]')}
                            </p>
                            <p
                              className={`mt-0.5 text-[11px] font-medium ${
                                hasRisk
                                  ? 'text-[#FECACA]'
                                  : isVerified
                                    ? 'text-[#A7F3D0]'
                                    : 'text-[#94A3B8]'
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
                            className={`rounded-xl border p-3 ${
                              isRiskyTld
                                ? 'border-[#B91C1C]/70 bg-[#450A0A]'
                                : 'border-[#263554] bg-[#1C2A48]/70'
                            }`}
                          >
                            <p className="break-all font-mono text-xs font-semibold text-[#F8FAFC]">
                              {u.tld ? `.${u.tld}` : '(none)'}
                            </p>
                            <p
                              className={`mt-0.5 text-[11px] font-medium ${
                                isRiskyTld ? 'text-[#FECACA]' : 'text-[#94A3B8]'
                              }`}
                            >
                              {isRiskyTld ? 'Suspicious TLD' : 'Top-level domain'}
                            </p>
                          </div>

                          <div className="rounded-xl border border-[#263554] bg-[#1C2A48]/70 p-3">
                            <p className="break-all font-mono text-xs font-semibold text-[#F8FAFC]">
                              {u.path || '/'}{u.query}
                            </p>
                            <p className="mt-0.5 text-[11px] font-medium text-[#94A3B8]">Path target</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Right Column (7 cols): Message Forensics Stepper + Raw Char X-Ray */}
          <div className="space-y-6 lg:col-span-7">
            <section className="rounded-2xl border border-[#263554] bg-[#131E36] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.25)]">
              {/* Stepper Bar */}
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safeHighlights.length <= 1}
                    onClick={() =>
                      setActiveIdx((prev) =>
                        prev <= 0 ? safeHighlights.length - 1 : prev - 1
                      )
                    }
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#263554] bg-[#1C2A48] px-2.5 text-xs font-semibold text-[#F1F5F9] transition hover:border-[#384C75] disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <span className="px-1 font-mono text-xs text-[#CBD5E1]">
                    {safeHighlights.length > 0
                      ? `Flag ${activeIdx + 1} of ${safeHighlights.length}`
                      : 'No flags'}
                  </span>
                  <button
                    type="button"
                    disabled={safeHighlights.length <= 1}
                    onClick={() =>
                      setActiveIdx((prev) =>
                        prev >= safeHighlights.length - 1 ? 0 : prev + 1
                      )
                    }
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#263554] bg-[#1C2A48] px-2.5 text-xs font-semibold text-[#F1F5F9] transition hover:border-[#384C75] disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {activeHighlight && (
                  <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${SEVERITY_STYLE[activeHighlight.severity].pill}`}>
                    {activeHighlight.category.replace(/_/g, ' ')}
                  </span>
                )}
              </div>

              {/* Obsidian Highlighted Message Panel */}
              <div className="whitespace-pre-wrap break-words rounded-xl border border-[#263554] bg-[#090F1D] p-4 font-mono text-[13px] leading-relaxed text-[#F8FAFC]">
                {(() => {
                  const nodes: ReactNode[] = [];
                  let cursor = 0;
                  safeHighlights.forEach((h, i) => {
                    if (h.start > cursor) {
                      nodes.push(<span key={`txt-${cursor}`}>{inputText.slice(cursor, h.start)}</span>);
                    }
                    const style = SEVERITY_STYLE[h.severity];
                    const isActive = i === activeIdx;
                    nodes.push(
                      <mark
                        key={`${h.ruleId}-${h.start}-${i}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => setActiveIdx(i)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setActiveIdx(i);
                          }
                        }}
                        className={`cursor-pointer rounded px-1 py-0.5 transition ${style.mark} ${
                          isActive ? 'ring-2 ring-white/80' : 'opacity-85 hover:opacity-100'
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

              {/* Accordion Finding Cards */}
              {safeHighlights.length > 0 && (
                <div className="mt-4 space-y-2.5">
                  {safeHighlights.map((h, i) => {
                    const isOpen = i === activeIdx;
                    const style = SEVERITY_STYLE[h.severity];
                    return (
                      <div
                        key={`${h.ruleId}-${h.start}-${i}`}
                        className={`overflow-hidden rounded-xl border transition ${
                          isOpen
                            ? 'border-[#B91C1C]/80 bg-[#450A0A]/50'
                            : 'border-[#263554] bg-[#1C2A48]/45 hover:border-[#384C75]'
                        }`}
                      >
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setActiveIdx(i)}
                          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                        >
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <code className="rounded bg-[#090F1D] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#94A3B8]">
                              {h.ruleId}
                            </code>
                            <span className="truncate text-sm font-semibold text-[#F8FAFC]">
                              {h.text.length > 36 ? `${h.text.slice(0, 34)}…` : h.text}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${style.pill}`}>
                              {h.severity}
                            </span>
                            <ChevronDown
                              className={`h-4 w-4 text-[#94A3B8] transition-transform ${
                                isOpen ? 'rotate-180 text-[#F8FAFC]' : ''
                              }`}
                            />
                          </div>
                        </button>
                        {isOpen && (
                          <div className="border-t border-[#B91C1C]/35 bg-[#090F1D]/60 px-4 py-3 text-xs leading-relaxed text-[#E2E8F0] sm:text-sm">
                            {h.reason}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Collapsible Raw Character X-Ray */}
            <details
              open={analysis.charAnomalies.length > 0}
              className="group overflow-hidden rounded-2xl border border-[#263554] bg-[#131E36]"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 transition hover:bg-[#1C2A48]/50">
                <div className="flex items-center gap-2.5">
                  <Microscope className="h-4 w-4 text-[#60A5FA]" />
                  <h3 className="text-base font-semibold text-[#F1F5F9]">Raw Character X-Ray</h3>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      analysis.charAnomalies.length > 0
                        ? 'bg-[#450A0A] text-[#FECACA] border border-[#B91C1C]/70'
                        : 'bg-[#064E3B] text-[#A7F3D0] border border-[#0F766E]/60'
                    }`}
                  >
                    {analysis.charAnomalies.length > 0
                      ? `${analysis.charAnomalies.length} flagged`
                      : 'ASCII clean'}
                  </span>
                  <ChevronDown className="h-4 w-4 text-[#94A3B8] transition-transform group-open:rotate-180" />
                </div>
              </summary>

              <div className="space-y-3 border-t border-[#263554] p-5">
                <div className="inline-flex rounded-xl border border-[#263554] bg-[#090F1D] p-1">
                  <button
                    type="button"
                    aria-pressed={xrayFilter === 'anomalies'}
                    onClick={() => setXrayFilter('anomalies')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      xrayFilter === 'anomalies'
                        ? 'bg-[#1C2A48] text-white'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    Flagged Anomalies ({analysis.charAnomalies.length})
                  </button>
                  <button
                    type="button"
                    aria-pressed={xrayFilter === 'non-ascii'}
                    onClick={() => setXrayFilter('non-ascii')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      xrayFilter === 'non-ascii'
                        ? 'bg-[#1C2A48] text-white'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    All Non-ASCII ({nonAsciiInventory.length})
                  </button>
                </div>

                {displayedAnomalies.length === 0 ? (
                  <p className="rounded-xl border border-[#0F766E]/50 bg-[#064E3B]/50 px-4 py-3 text-xs font-medium text-[#A7F3D0]">
                    {xrayFilter === 'anomalies'
                      ? 'No suspicious homoglyphs, zero-width invisibles, or BiDi override characters detected.'
                      : 'All characters are standard printable ASCII.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {displayedAnomalies.map((a, idx) => {
                      const isBenign = a.kind === 'non-ascii';
                      const isZwsp = a.kind === 'zwsp' || a.kind === 'bidi' || a.kind === 'control';
                      return (
                        <div
                          key={`${a.codePoint}-${a.index}-${idx}`}
                          className={`flex items-start gap-3 rounded-xl border p-3.5 ${
                            isBenign
                              ? 'border-[#0F766E]/60 bg-[#064E3B]/45'
                              : isZwsp
                                ? 'border-[#B45309]/70 bg-[#451A03]/70'
                                : 'border-[#B91C1C]/70 bg-[#450A0A]/70'
                          }`}
                        >
                          <span className="inline-flex h-10 min-w-[40px] shrink-0 items-center justify-center rounded-lg border border-white/15 bg-[#090F1D] px-1.5 font-mono text-xs font-bold text-[#F8FAFC]">
                            {isZwsp ? a.kind.toUpperCase() : a.char}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <code className="rounded bg-[#090F1D] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#F8FAFC]">
                                {a.codePoint}
                              </code>
                              <span className="text-[11px] text-[#CBD5E1]">pos {a.index}</span>
                            </div>
                            <p className="mt-1 text-xs font-medium leading-snug text-[#F1F5F9]">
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
            </details>
          </div>
        </div>
      )}

      {/* Full-Width "Why Safe?" Emerald Banner */}
      {showWhySafeBanner && (
        <section className="rounded-2xl border border-[#0F766E]/60 bg-[#064E3B] p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#A7F3D0]" />
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold text-[#A7F3D0] sm:text-base">
                {hasInput && analysis.safeSignals.length > 0
                  ? 'Why Safe? — Passed Local Checks'
                  : 'How "Why Safe?" works on genuine bank alerts'}
              </h3>
              {hasInput && analysis.safeSignals.length > 0 ? (
                <ul className="grid grid-cols-1 gap-1.5 text-xs text-[#D1FAE5] sm:grid-cols-2 sm:text-sm">
                  {analysis.safeSignals.map((sig) => (
                    <li key={sig.id} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#A7F3D0]" />
                      <span>
                        <strong>{sig.label}:</strong> {sig.detail}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs leading-relaxed text-[#D1FAE5] sm:text-sm">
                  Low-risk messages list passed checks (verified sender header, pure ASCII domain, no urgency traps). Clean text cannot detect voice calls, unknown callers, or forged screenshots.
                </p>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Bottom Action Kit CTA Card */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-[#263554] bg-[#131E36] p-5 sm:flex-row sm:items-center sm:p-6">
        <div>
          <h3
            className="text-lg font-bold text-[#F8FAFC] sm:text-xl"
            style={{ fontFamily: 'Georgia, Cambria, "Times New Roman", serif' }}
          >
            Suspicious or already lost money? Prepare an official report in 60 seconds.
          </h3>
          <p className="mt-1 text-xs text-[#94A3B8] sm:text-sm">
            Organize your 12-digit UTR, bank freeze helpline, and 1930 / cybercrime.gov.in checklist locally.
          </p>
        </div>
        {onNavigateTab && (
          <button
            type="button"
            onClick={() => onNavigateTab('action')}
            className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1E40AF] sm:w-auto"
          >
            Open India Action Kit →
          </button>
        )}
      </section>
    </div>
  );
}

export default ScannerLab;
