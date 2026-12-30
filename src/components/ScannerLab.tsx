import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent, ReactNode } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Copy,
  FileSearch,
  FileWarning,
  Fingerprint,
  Info,
  Link2Off,
  Microscope,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Upload,
  X,
} from 'lucide-react';
import {
  VT_UPLOAD_HOME_URL,
  buildVtDomainUrl,
  buildVtFileUrl,
  buildVtIpUrl,
  buildVtUrlReport,
  createDemoFileSample,
  inspectFile,
  inspectFileBuffer,
  normalizeUrlForVt,
} from '../engine';
import type {
  DemoFileSampleKind,
  FileXrayResult,
  HighlightSpan,
  RiskLevel,
  ScannerLabProps,
  Severity,
} from '../types';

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
    ring: '#8BA38C',
    badge: 'border-[#8BA38C]/50 bg-[#214231] text-[#EAE7DF]',
    dot: 'bg-[#8BA38C]',
    accentBorder: 'border-[#8BA38C]/40',
  },
  caution: {
    label: 'CAUTION',
    ring: '#CFA681',
    badge: 'border-[#CFA681]/50 bg-[#282728] text-[#CFA681]',
    dot: 'bg-[#CFA681]',
    accentBorder: 'border-[#CFA681]/45',
  },
  suspicious: {
    label: 'SUSPICIOUS',
    ring: '#C76B53',
    badge: 'border-[#C76B53]/55 bg-[#6D3628]/75 text-[#EAE7DF]',
    dot: 'bg-[#C76B53]',
    accentBorder: 'border-[#C76B53]/50',
  },
  critical: {
    label: 'CRITICAL',
    ring: '#D97888',
    badge: 'border-[#D97888]/55 bg-[#7B2A3B] text-[#EAE7DF]',
    dot: 'bg-[#D97888]',
    accentBorder: 'border-[#7B2A3B]',
  },
};

const SEVERITY_STYLE: Record<
  Severity,
  { pill: string; mark: string; border: string; activeRing: string }
> = {
  low: {
    pill: 'border-[#9B8662]/40 bg-[#282728] text-[#EAE7DF]',
    mark: 'bg-[#282728] text-[#EAE7DF] border-b-2 border-[#9B8662]',
    border: 'border-[#9B8662]/30',
    activeRing: 'ring-2 ring-[#DFC69B]',
  },
  medium: {
    pill: 'border-[#CFA681]/45 bg-[#282728] text-[#CFA681]',
    mark: 'bg-[#CFA681]/20 text-[#EAE7DF] border-b-2 border-[#CFA681]',
    border: 'border-[#CFA681]/40',
    activeRing: 'ring-2 ring-[#CFA681]',
  },
  high: {
    pill: 'border-[#C76B53]/55 bg-[#6D3628]/75 text-[#EAE7DF]',
    mark: 'bg-[#6D3628]/80 text-[#EAE7DF] border-b-2 border-[#C76B53]',
    border: 'border-[#C76B53]/45',
    activeRing: 'ring-2 ring-[#C76B53]',
  },
  critical: {
    pill: 'border-[#D97888]/55 bg-[#7B2A3B] text-[#EAE7DF]',
    mark: 'bg-[#7B2A3B] text-[#EAE7DF] border-b-2 border-[#D97888]',
    border: 'border-[#D97888]/45',
    activeRing: 'ring-2 ring-[#DFC69B]',
  },
};

const GAUGE_TICKS = Array.from({ length: 21 }, (_, i) => {
  const angle = Math.PI - (i / 20) * Math.PI;
  const isMajor = i % 5 === 0;
  const rOuter = 94;
  const rInner = isMajor ? 83 : 88;
  return {
    i,
    isMajor,
    x1: (105 + rInner * Math.cos(angle)).toFixed(2),
    y1: (102 - rInner * Math.sin(angle)).toFixed(2),
    x2: (105 + rOuter * Math.cos(angle)).toFixed(2),
    y2: (102 - rOuter * Math.sin(angle)).toFixed(2),
  };
});

function clampToCodePointBoundary(text: string, idx: number, direction: 'floor' | 'ceil'): number {
  const clamped = Math.max(0, Math.min(text.length, idx));
  if (clamped > 0 && clamped < text.length) {
    const code = text.charCodeAt(clamped);
    const prevCode = text.charCodeAt(clamped - 1);
    const isSplitPair = code >= 0xdc00 && code <= 0xdfff && prevCode >= 0xd800 && prevCode <= 0xdbff;
    if (isSplitPair) {
      return direction === 'floor' ? clamped - 1 : clamped + 1;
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

function describeNonAsciiCodePoint(cp: number): string {
  if (cp >= 0x0900 && cp <= 0x097f) return 'Devanagari Regional Character';
  if (cp === 0x20b9) return 'Indian Rupee Sign (₹)';
  if (cp >= 0x2000 && cp <= 0x206f) return 'Unicode Punctuation / Formatting Mark';
  return 'Extended Unicode Character';
}

function formatFileSizeBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface DemoFileChip {
  kind: DemoFileSampleKind;
  label: string;
  tag: string;
  tone: 'critical' | 'warning' | 'safe';
}

const DEMO_FILE_CHIPS: DemoFileChip[] = [
  {
    kind: 'fake-apk',
    label: 'Fake E-Challan .pdf.apk',
    tag: 'APK Trap',
    tone: 'critical',
  },
  {
    kind: 'fake-pdf-exe',
    label: 'Disguised .pdf.exe',
    tag: 'PE Binary',
    tone: 'warning',
  },
  {
    kind: 'legit-pdf',
    label: 'Clean .pdf Receipt',
    tag: 'Safe',
    tone: 'safe',
  },
];

function getToneClasses(tone: 'critical' | 'warning' | 'safe'): { dot: string; badge: string } {
  if (tone === 'critical') {
    return {
      dot: 'bg-[#D97888]',
      badge: 'border-[#D97888]/40 bg-[#7B2A3B] text-[#EAE7DF]',
    };
  }
  if (tone === 'warning') {
    return {
      dot: 'bg-[#CFA681]',
      badge: 'border-[#C76B53]/50 bg-[#6D3628] text-[#EAE7DF]',
    };
  }
  return {
    dot: 'bg-[#8BA38C]',
    badge: 'border-[#8BA38C]/45 bg-[#214231] text-[#EAE7DF]',
  };
}

const RiskGauge = memo(function RiskGauge({ score, level }: { score: number; level: RiskLevel }) {
  const safeScore = Math.max(0, Math.min(100, Math.round(score)));
  const radius = 74;
  const circumference = Math.PI * radius;
  const strokeDashoffset = circumference * (1 - safeScore / 100);
  const needleRotation = -90 + (safeScore / 100) * 180;
  const meta = RISK_META[level];

  return (
    <div className="flex flex-col items-center justify-center py-1">
      <svg
        viewBox="0 0 210 122"
        className="h-auto w-full max-w-[228px]"
        role="img"
        aria-label={`Risk score ${safeScore} out of 100, ${meta.label}`}
      >
        {/* Brushed Bronze Perimeter Calibrations */}
        {GAUGE_TICKS.map((tick) => (
          <line
            key={tick.i}
            x1={tick.x1}
            y1={tick.y1}
            x2={tick.x2}
            y2={tick.y2}
            stroke={tick.isMajor ? '#C7A67B' : 'rgba(155, 134, 98, 0.36)'}
            strokeWidth={tick.isMajor ? 1.8 : 1.05}
            strokeLinecap="round"
          />
        ))}

        {/* Recessed Charcoal Dial Track */}
        <path
          d="M 31 102 A 74 74 0 0 1 179 102"
          fill="none"
          stroke="#282728"
          strokeWidth="10"
          strokeLinecap="round"
        />

        {/* Dynamic Semantic Arc */}
        <path
          d="M 31 102 A 74 74 0 0 1 179 102"
          fill="none"
          stroke={meta.ring}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="kl-gauge-arc"
        />

        {/* Fine Horology Outer Bezel Marker (cleanly orbits above arc with zero text collision) */}
        <g
          className="kl-gauge-needle"
          style={{
            transform: `rotate(${needleRotation}deg)`,
            transformOrigin: '105px 102px',
          }}
        >
          <polygon points="105,25 101.4,16.5 108.6,16.5" fill="#DFC69B" />
        </g>

        {/* Central Editorial Serif Numeral */}
        <text
          x="105"
          y="85"
          textAnchor="middle"
          className="fill-[#EAE7DF] font-serif-display text-[40px] font-semibold tabular-nums"
        >
          {safeScore}
        </text>
        <text
          x="105"
          y="105"
          textAnchor="middle"
          className="fill-[#C7A67B] font-mono text-[11px] font-semibold tracking-[0.14em]"
        >
          RISK INDEX / 100
        </text>
      </svg>

      <span
        className={`mt-1 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold tracking-wider ${meta.badge}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} aria-hidden="true" />
        {meta.label}
      </span>
    </div>
  );
});

const FileXrayPanel = memo(function FileXrayPanel() {
  const [fileResult, setFileResult] = useState<FileXrayResult | null>(null);
  const [activeDemoFileKind, setActiveDemoFileKind] = useState<DemoFileSampleKind | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isInspectingFile, setIsInspectingFile] = useState<boolean>(false);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [shaCopied, setShaCopied] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleInspectRealFile = useCallback(async (file: File) => {
    setIsInspectingFile(true);
    setFileError(null);
    setActiveDemoFileKind(null);
    setShaCopied(false);
    try {
      const result = await inspectFile(file);
      setFileResult(result);
    } catch {
      setFileError(
        'Unable to inspect this file inside browser memory. Check file access permissions and try again.'
      );
    } finally {
      setIsInspectingFile(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }, []);

  const handleFileInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const selected = event.target.files?.[0];
      if (selected) {
        void handleInspectRealFile(selected);
      }
    },
    [handleInspectRealFile]
  );

  const handleFileDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      event.stopPropagation();
      setIsDragOver(false);
      const dropped = event.dataTransfer?.files?.[0];
      if (dropped) {
        void handleInspectRealFile(dropped);
      }
    },
    [handleInspectRealFile]
  );

  const handleRunDemoFile = useCallback(async (kind: DemoFileSampleKind) => {
    setIsInspectingFile(true);
    setFileError(null);
    setActiveDemoFileKind(kind);
    setShaCopied(false);
    try {
      const demo = createDemoFileSample(kind);
      const result = await inspectFileBuffer(demo.bytes, demo.fileName);
      setFileResult(result);
    } catch {
      setFileError('Unable to evaluate the synthetic specimen in this browser.');
    } finally {
      setIsInspectingFile(false);
    }
  }, []);

  const handleCopySha256 = useCallback(async () => {
    if (!fileResult?.sha256) return;
    const ok = await copyPlainText(fileResult.sha256);
    if (ok) {
      setShaCopied(true);
      window.setTimeout(() => setShaCopied(false), 2000);
    }
  }, [fileResult]);

  const handleClearFile = useCallback(() => {
    setFileResult(null);
    setActiveDemoFileKind(null);
    setFileError(null);
    setShaCopied(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left (8 cols): Tactile Brushed-Bronze Dropzone & Demo File Chips */}
        <section
          aria-label="Offline File and APK Dropzone"
          className="kl-atelier-card flex flex-col justify-between rounded-lg p-5 sm:p-6 lg:col-span-8"
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#9B8662]/22 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#9B8662]/35 bg-[#282728] text-[#C7A67B]">
                  <FileSearch className="h-4 w-4 shrink-0" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-serif-display text-xl font-semibold tracking-tight text-[#EAE7DF] sm:text-2xl">
                    Local File &amp; APK Forensic Dropzone
                  </h2>
                  <p className="text-xs text-[#B8B2A7]">
                    Inspect magic bytes, double extensions, ZIP/APK manifests, and SHA-256 in memory.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClearFile}
                disabled={!fileResult && !fileError}
                className="kl-pressable inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded border border-[#9B8662]/30 bg-[#141313] px-3 py-1.5 text-xs font-medium text-[#B8B2A7] hover:border-[#C76B53]/70 hover:text-[#EAE7DF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-[36px]"
              >
                <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>

            {fileError && (
              <p
                role="alert"
                className="mt-3 rounded border border-[#D97888]/45 bg-[#7B2A3B]/45 px-3 py-2 text-xs text-[#EAE7DF]"
              >
                {fileError}
              </p>
            )}

            <input
              ref={fileInputRef}
              id="kavach-file-xray-input"
              type="file"
              onChange={handleFileInputChange}
              className="sr-only"
            />

            <div
              onDragEnter={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (!isDragOver) setIsDragOver(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setIsDragOver(false);
                }
              }}
              onDrop={handleFileDrop}
              className={`mt-4 flex flex-col items-center justify-center rounded-md border border-dashed px-5 py-8 text-center transition-[border-color,background-color] duration-200 ease-[var(--kl-ease)] sm:py-10 ${
                isDragOver
                  ? 'border-[#C7A67B] bg-[#1D1C1C]'
                  : 'border-[#9B8662]/55 bg-[#141313]'
              }`}
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[#9B8662]/45 bg-[#1D1C1C] text-[#C7A67B]">
                <Upload className="h-5 w-5 shrink-0" aria-hidden="true" />
              </div>
              <p className="font-serif-display mt-3.5 text-lg font-semibold text-[#EAE7DF] sm:text-xl">
                {isInspectingFile
                  ? 'Inspecting Buffer Locally...'
                  : 'Drop any suspicious .apk, .pdf, .exe, or .zip here'}
              </p>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-[#B8B2A7]">
                Files remain strictly in browser memory via Web Crypto and Uint8Array inspection. Deep ZIP and SHA-256 scans cover files up to 25 MB.
              </p>

              <label
                htmlFor="kavach-file-xray-input"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className="kl-pressable mt-4 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-[#C7A67B]/75 bg-[#282728] px-4 py-2 text-xs font-semibold text-[#DFC69B] transition-[border-color,background-color,color,transform] duration-200 hover:border-[#DFC69B] hover:bg-[#1D1C1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
              >
                <FileSearch className="h-3.5 w-3.5 shrink-0 text-[#C7A67B]" aria-hidden="true" />
                <span>Choose File from Device</span>
              </label>
            </div>
          </div>

          <div className="mt-5 border-t border-[#9B8662]/20 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#C7A67B]">
                Synthetic In-Memory Demos (1-Tap Test)
              </span>
              <span className="font-mono text-xs text-[#B8B2A7]">
                Zero real malware &middot; Pure Uint8Array
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-2">
              {DEMO_FILE_CHIPS.map((chip) => {
                const active = activeDemoFileKind === chip.kind;
                const toneClasses = getToneClasses(chip.tone);

                return (
                  <button
                    key={chip.kind}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      void handleRunDemoFile(chip.kind);
                    }}
                    className={`kl-pressable kl-hover-lift inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-left text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] sm:min-h-[38px] ${
                      active
                        ? 'border-[#C7A67B] bg-[#282728] text-[#EAE7DF] shadow-[inset_0_1px_0_rgba(223,198,155,0.16)]'
                        : 'border-[#9B8662]/26 bg-[#141313] text-[#EAE7DF]/90 hover:border-[#C7A67B]/65 hover:bg-[#282728]/70'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${toneClasses.dot}`}
                      aria-hidden="true"
                    />
                    <span>{chip.label}</span>
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider ${toneClasses.badge}`}
                    >
                      {chip.tag}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right (4 cols): Horology Threat Calibration for File X-Ray */}
        <section
          aria-label="File Forensic Risk Calibration"
          className={`kl-atelier-card flex flex-col justify-between rounded-lg p-5 sm:p-6 lg:col-span-4 ${
            fileResult ? RISK_META[fileResult.level].accentBorder : ''
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2 border-b border-[#9B8662]/22 pb-3">
              <h2 className="font-serif-display text-xl font-semibold tracking-tight text-[#EAE7DF]">
                File Threat Calibration
              </h2>
              <span className="rounded border border-[#9B8662]/30 bg-[#141313] px-2.5 py-0.5 font-mono text-xs text-[#B8B2A7] tabular-nums">
                {fileResult ? `${fileResult.latencyMs.toFixed(2)} ms` : '0.00 ms'}
              </span>
            </div>

            <div className="my-4 flex justify-center py-2">
              <RiskGauge
                score={fileResult?.riskScore ?? 0}
                level={fileResult?.level ?? 'safe'}
              />
            </div>

            <dl className="grid grid-cols-2 divide-x divide-y divide-[#9B8662]/22 border-y border-[#9B8662]/22 text-xs">
              <div className="py-3 pr-3">
                <dt className="text-xs text-[#B8B2A7]">Forensic Flags</dt>
                <dd className="mt-1 font-mono text-base font-semibold text-[#EAE7DF] tabular-nums">
                  {fileResult ? fileResult.flags.length : 0}
                </dd>
              </div>
              <div className="py-3 pl-3">
                <dt className="text-xs text-[#B8B2A7]">APK Internals</dt>
                <dd
                  className={`mt-1 font-mono text-base font-semibold ${
                    fileResult?.isApkLike ? 'text-[#D97888]' : 'text-[#8BA38C]'
                  }`}
                >
                  {fileResult ? (fileResult.isApkLike ? 'Detected' : 'None') : 'Standby'}
                </dd>
              </div>
              <div className="col-span-2 pt-3 pb-2.5">
                <dt className="text-xs text-[#B8B2A7]">Detected Magic Signature</dt>
                <dd className="mt-1 truncate text-sm font-semibold text-[#EAE7DF]">
                  {fileResult ? fileResult.detectedType : 'Awaiting file or synthetic specimen'}
                </dd>
              </div>
            </dl>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-[#B8B2A7]">
            {fileResult
              ? fileResult.flags.length > 0
                ? `Flagged ${fileResult.flags.length} forensic indicator(s) across extension integrity, header magic bytes, and archive structure.`
                : 'Magic-byte header matches the claimed extension with zero executable or double-extension anomalies.'
              : 'Drop a local file or choose a synthetic specimen to inspect magic bytes, ZIP/APK contents, and SHA-256.'}
          </p>
        </section>
      </div>

      {fileResult && (
        <>
          {/* File Metadata Strip + Copyable SHA-256 Fingerprint */}
          <section
            aria-label="Inspected File Metadata and SHA-256"
            className="kl-atelier-card rounded-lg p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#9B8662]/22 pb-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <Fingerprint className="h-4 w-4 shrink-0 text-[#C7A67B]" aria-hidden="true" />
                <h3 className="font-serif-display truncate text-lg font-semibold text-[#EAE7DF] sm:text-xl">
                  Binary Metadata &amp; SHA-256 Fingerprint
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {fileResult.isDoubleExtension && (
                  <span className="rounded-full border border-[#D97888]/50 bg-[#7B2A3B] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#EAE7DF]">
                    Double Extension
                  </span>
                )}
                {fileResult.isExtensionMismatch && (
                  <span className="rounded-full border border-[#C76B53]/55 bg-[#6D3628] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#EAE7DF]">
                    Magic Mismatch
                  </span>
                )}
                {fileResult.isApkLike && (
                  <span className="rounded-full border border-[#D97888]/50 bg-[#7B2A3B] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#EAE7DF]">
                    Android APK Payload
                  </span>
                )}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 divide-y divide-[#9B8662]/20 rounded-md border border-[#9B8662]/26 bg-[#141313] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
              <div className="min-w-0 p-3.5">
                <p className="text-xs text-[#B8B2A7]">Filename</p>
                <p
                  title={fileResult.fileName}
                  className="mt-1 break-all font-mono text-xs font-semibold text-[#EAE7DF]"
                >
                  {fileResult.fileName}
                </p>
              </div>

              <div className="min-w-0 p-3.5">
                <p className="text-xs text-[#B8B2A7]">Size</p>
                <p className="mt-1 font-mono text-xs font-semibold text-[#DFC69B] tabular-nums">
                  {formatFileSizeBytes(fileResult.sizeBytes)}{' '}
                  <span className="font-normal text-[#B8B2A7]">
                    ({fileResult.sizeBytes.toLocaleString('en-IN')} bytes)
                  </span>
                </p>
              </div>

              <div className="min-w-0 p-3.5">
                <p className="text-xs text-[#B8B2A7]">Claimed vs. Detected Format</p>
                <p className="mt-1 break-words font-mono text-xs font-semibold text-[#EAE7DF]">
                  <span className="text-[#CFA681]">
                    {fileResult.reportedExtension || '(none)'}
                  </span>{' '}
                  <span className="text-[#9B8662]" aria-hidden="true">
                    &rarr;
                  </span>{' '}
                  <span>{fileResult.detectedType}</span>
                </p>
              </div>

              <div className="min-w-0 p-3.5">
                <p className="text-xs text-[#B8B2A7]">Magic Bytes (Hex)</p>
                <p className="mt-1 break-words font-mono text-xs font-semibold text-[#DFC69B] tabular-nums">
                  {fileResult.magicHex || 'None (0 bytes)'}
                </p>
              </div>
            </div>

            <div className="kl-recessed mt-4 rounded-md p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#C7A67B]">
                  SHA-256 Fingerprint (Computed Locally via Web Crypto)
                </span>
                {fileResult.sha256 && (
                  <button
                    type="button"
                    onClick={() => {
                      void handleCopySha256();
                    }}
                    className={`kl-pressable inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded border px-3 py-1 font-mono text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] sm:min-h-[36px] ${
                      shaCopied
                        ? 'border-[#8BA38C]/60 bg-[#214231] text-[#EAE7DF]'
                        : 'border-[#9B8662]/35 bg-[#282728] text-[#DFC69B] hover:border-[#DFC69B]'
                    }`}
                  >
                    {shaCopied ? (
                      <Check className="h-3 w-3 shrink-0 text-[#8BA38C]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3 w-3 shrink-0" aria-hidden="true" />
                    )}
                    <span>{shaCopied ? 'Copied ✓' : 'Copy SHA-256'}</span>
                  </button>
                )}
              </div>

              {fileResult.sha256 ? (
                <code className="mt-2.5 block break-all rounded border border-[#9B8662]/20 bg-[#1D1C1C] px-3 py-2.5 font-mono text-xs text-[#EAE7DF] select-all">
                  {fileResult.sha256}
                </code>
              ) : (
                <p className="mt-2 text-xs text-[#CFA681]">
                  {fileResult.sizeCapNotice ??
                    'SHA-256 hashing skipped because the file exceeded the 25 MB memory-safety cap.'}
                </p>
              )}
            </div>
          </section>

          {/* Forensic Flag Cards OR Calm Forest Green Safe Signature Card */}
          {fileResult.flags.length > 0 ? (
            <section
              aria-label="File Forensic Findings"
              className="kl-atelier-card rounded-lg p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#9B8662]/22 pb-3.5">
                <div className="flex items-center gap-2.5">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-[#D97888]" aria-hidden="true" />
                  <h3 className="font-serif-display text-lg font-semibold text-[#EAE7DF] sm:text-xl">
                    Forensic Flag Report ({fileResult.flags.length})
                  </h3>
                </div>
                <span className="font-mono text-xs text-[#B8B2A7]">
                  100% deterministic local heuristics
                </span>
              </div>

              <div className="mt-4 space-y-3">
                {fileResult.flags.map((flag) => {
                  const badgeStyle = RISK_META[flag.severity].badge;
                  const borderTone =
                    flag.severity === 'critical'
                      ? 'border-[#D97888]/45'
                      : flag.severity === 'suspicious'
                        ? 'border-[#C76B53]/45'
                        : flag.severity === 'caution'
                          ? 'border-[#CFA681]/40'
                          : 'border-[#8BA38C]/40';

                  return (
                    <div
                      key={flag.id}
                      className={`rounded-md border bg-[#141313] p-4 ${borderTone}`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase ${badgeStyle}`}
                        >
                          {flag.severity}
                        </span>
                        <h4 className="text-xs font-semibold text-[#EAE7DF] sm:text-sm">
                          {flag.title}
                        </h4>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-[#B8B2A7]">
                        {flag.detail}
                      </p>
                    </div>
                  );
                })}
              </div>

              {fileResult.apkMarkersFound.length > 0 && (
                <div className="mt-4 rounded-md border border-[#D97888]/40 bg-[#141313] p-4">
                  <div className="flex items-center gap-2">
                    <FileWarning className="h-4 w-4 shrink-0 text-[#D97888]" aria-hidden="true" />
                    <p className="text-xs font-semibold text-[#EAE7DF]">
                      ZIP Central Directory APK Markers Detected ({fileResult.apkMarkersFound.length})
                    </p>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {fileResult.apkMarkersFound.map((marker) => (
                      <code
                        key={marker}
                        className="rounded border border-[#D97888]/40 bg-[#7B2A3B]/55 px-2 py-0.5 font-mono text-[11px] text-[#EAE7DF]"
                      >
                        {marker}
                      </code>
                    ))}
                  </div>
                </div>
              )}
            </section>
          ) : (
            <section
              aria-label="Clean File Signature"
              className="kl-vault-sanctuary rounded-lg p-5 sm:p-6"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-[#8BA38C]/45 bg-[#214231] text-[#8BA38C]">
                  <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-serif-display text-lg font-semibold text-[#EAE7DF] sm:text-xl">
                    Clean File Signature
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#EAE7DF]/90">
                    Header magic bytes ({fileResult.magicHex || 'verified'}) align with{' '}
                    <span className="font-mono font-semibold text-[#DFC69B]">
                      {fileResult.reportedExtension || fileResult.detectedType}
                    </span>
                    . No double-extension masking, BiDi filename spoofing, or hidden APK/PE executables were detected locally.
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* Opt-In VirusTotal Handoff Footer */}
          <section
            aria-label="Opt-In VirusTotal Hash Verification"
            className="kl-charcoal-card rounded-lg p-5 sm:p-6"
          >
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div className="min-w-0">
                <h3 className="font-serif-display text-lg font-semibold text-[#EAE7DF] sm:text-xl">
                  Optional Second-Opinion Lookup on VirusTotal
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#B8B2A7]">
                  Verify only the SHA-256 hash reputation externally without uploading the file, or open VirusTotal manually when safe.
                </p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                {fileResult.sha256 && (
                  <a
                    href={fileResult.vtFileUrl || buildVtFileUrl(fileResult.sha256)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="kl-pressable inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-[#C7A67B] bg-[#141313] px-4 py-2 text-xs font-semibold text-[#DFC69B] transition-[border-color,background-color,color,transform] duration-200 hover:border-[#DFC69B] hover:bg-[#1D1C1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
                  >
                    <span>Verify SHA-256 on VirusTotal</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </a>
                )}

                <a
                  href={VT_UPLOAD_HOME_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="kl-pressable inline-flex min-h-[44px] items-center justify-center gap-1 rounded-md border border-[#9B8662]/35 bg-[#1D1C1C] px-3.5 py-2 text-xs font-medium text-[#EAE7DF] transition-[border-color,color,background-color,transform] duration-200 hover:border-[#DFC69B] hover:text-[#DFC69B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
                >
                  <span>Open VirusTotal Upload Page</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#C7A67B]" aria-hidden="true" />
                </a>
              </div>
            </div>

            <p className="mt-3 border-t border-[#9B8662]/20 pt-2.5 text-[11px] leading-relaxed text-[#B8B2A7]">
              External link &mdash; VirusTotal shares manually uploaded files with its security
              community. Do not upload personal bank statements or IDs.
            </p>
          </section>
        </>
      )}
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
  const [scannerMode, setScannerMode] = useState<'message' | 'file'>('message');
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
  }, [inputText, safeHighlights.length]);

  const focusedIdx = hoveredIdx ?? activeIdx;
  const activeHighlight = safeHighlights[focusedIdx] ?? safeHighlights[0] ?? null;
  const hasInput = inputText.trim().length > 0;
  const enabledRules = useMemo(() => rules.filter((r) => r.enabled).length, [rules]);
  const riskMeta = RISK_META[analysis.level];
  const detectedPattern =
    analysis.matchedRules[0]?.name ??
    (analysis.safeSignals.length > 0 && hasInput ? 'Verified Safe Context' : 'No Threats Detected');

  const handlePaste = useCallback(async () => {
    setPasteNotice(null);
    if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
      try {
        const text = await navigator.clipboard.readText();
        if (text) {
          onInputChange(text);
          return;
        }
        setPasteNotice('Clipboard is empty — paste manually into the buffer.');
        return;
      } catch {
        // Fall through to focus prompt
      }
    }
    setPasteNotice('Use Ctrl+V / Cmd+V in the message box below (clipboard access restricted).');
  }, [onInputChange]);

  const handleCopyDefanged = useCallback(async (raw: string, idx: number) => {
    const ok = await copyPlainText(defangUrl(raw));
    if (ok) {
      setCopiedUrlIdx(idx);
      window.setTimeout(() => setCopiedUrlIdx((prev) => (prev === idx ? null : prev)), 2000);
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
      } else if (cp !== undefined && (cp > 0x7e || cp < 0x20) && cp !== 0x0a && cp !== 0x0d && cp !== 0x09) {
        items.push({
          index: utf16Index,
          char: ch,
          codePoint: `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`,
          name: describeNonAsciiCodePoint(cp),
          kind: 'non-ascii',
        });
      }
      utf16Index += ch.length;
    }

    return items;
  }, [analysis.charAnomalies, inputText]);

  const displayedAnomalies = useMemo<NonAsciiInspectionItem[]>(() => {
    if (xrayFilter === 'non-ascii') {
      return nonAsciiInventory;
    }
    return nonAsciiInventory.filter((item) => item.kind !== 'non-ascii');
  }, [nonAsciiInventory, xrayFilter]);

  const showWhySafeBanner =
    analysis.safeSignals.length > 0 &&
    (analysis.level === 'safe' || analysis.level === 'caution' || analysis.score < 50);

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
              ? 'Deterministic SMS, WhatsApp, UPI, and URL anatomy inspection with 0 bytes transmitted.'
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
            onClick={() => setScannerMode('message')}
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
            onClick={() => setScannerMode('file')}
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
      {/* Editorial Asymmetric Top Bento: Forensic Input Terminal (8 cols) + Horology Telemetry (4 cols) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Input Buffer & Heritage Scenario Chips */}
        <section
          aria-label="Message Forensic Input"
          className="kl-atelier-card flex flex-col justify-between rounded-lg p-5 sm:p-6 lg:col-span-8"
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#9B8662]/22 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#9B8662]/35 bg-[#282728] text-[#C7A67B]">
                  <Terminal className="h-4 w-4 shrink-0" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-serif-display text-xl font-semibold tracking-tight text-[#EAE7DF] sm:text-2xl">
                    Forensic Message Inspection Buffer
                  </h2>
                  <p className="text-xs text-[#B8B2A7]">
                    SMS, WhatsApp, email, or UPI payload evaluated 100% locally.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void handlePaste();
                  }}
                  className="kl-pressable inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded border border-[#9B8662]/40 bg-[#282728] px-3 py-1.5 text-xs font-medium text-[#EAE7DF] hover:border-[#DFC69B] hover:text-[#DFC69B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] sm:min-h-[36px]"
                >
                  <ClipboardPaste className="h-3.5 w-3.5 shrink-0 text-[#C7A67B]" aria-hidden="true" />
                  <span>Paste</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onInputChange('');
                    setPasteNotice(null);
                  }}
                  disabled={!hasInput}
                  className="kl-pressable inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded border border-[#9B8662]/30 bg-[#141313] px-3 py-1.5 text-xs font-medium text-[#B8B2A7] hover:border-[#C76B53]/70 hover:text-[#EAE7DF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-[36px]"
                >
                  <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              </div>
            </div>

            {pasteNotice && (
              <p
                role="status"
                className="mt-3 rounded border border-[#CFA681]/40 bg-[#282728] px-3 py-2 text-xs text-[#CFA681]"
              >
                {pasteNotice}
              </p>
            )}

            <label htmlFor="kavach-message-input" className="sr-only">
              Paste SMS, WhatsApp, email, or UPI message to analyze locally
            </label>
            <textarea
              id="kavach-message-input"
              value={inputText}
              onChange={(e) => onInputChange(e.target.value)}
              spellCheck={false}
              rows={5}
              placeholder="Paste any suspicious SMS, KYC warning, UPI refund message, courier fee notice, or official bank alert here for instant offline inspection..."
              className="kl-recessed mt-4 w-full resize-y rounded-md p-4 font-mono text-xs leading-relaxed text-[#EAE7DF] placeholder:font-sans placeholder:text-[#B8B2A7]/70 focus:border-[#C7A67B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] sm:text-[13px]"
            />
          </div>

          <div className="mt-5 border-t border-[#9B8662]/20 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#C7A67B]">
                Curated Indian Scenarios (1-Tap Test)
              </span>
              <span className="font-mono text-xs text-[#B8B2A7] tabular-nums">
                {inputText.length} chars &middot; {enabledRules} rules armed
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-2">
              {DEMO_SAMPLES.map((sample) => {
                const active = inputText === sample.text;
                const toneClasses =
                  sample.tone === 'critical'
                    ? {
                        dot: 'bg-[#D97888]',
                        badge: 'border-[#D97888]/40 bg-[#7B2A3B] text-[#EAE7DF]',
                      }
                    : sample.tone === 'warning'
                      ? {
                          dot: 'bg-[#CFA681]',
                          badge: 'border-[#C76B53]/50 bg-[#6D3628] text-[#EAE7DF]',
                        }
                      : {
                          dot: 'bg-[#8BA38C]',
                          badge: 'border-[#8BA38C]/45 bg-[#214231] text-[#EAE7DF]',
                        };

                return (
                  <button
                    key={sample.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onInputChange(sample.text)}
                    className={`kl-pressable kl-hover-lift inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-left text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] sm:min-h-[36px] ${
                      active
                        ? 'border-[#C7A67B] bg-[#282728] text-[#EAE7DF] shadow-[inset_0_1px_0_rgba(223,198,155,0.16)]'
                        : 'border-[#9B8662]/26 bg-[#141313] text-[#EAE7DF]/90 hover:border-[#C7A67B]/65 hover:bg-[#282728]/70'
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${toneClasses.dot}`} aria-hidden="true" />
                    <span>{sample.label}</span>
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wider uppercase ${toneClasses.badge}`}
                    >
                      {sample.tag}
                    </span>
                  </button>
                );
              })}
            </div>

            {onNavigateTab && (
              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigateTab('visualizer')}
                  className="kl-pressable inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded border border-[#9B8662]/40 bg-[#282728] px-3 py-1.5 text-xs font-medium text-[#DFC69B] hover:border-[#DFC69B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
                >
                  <Box className="h-3.5 w-3.5 shrink-0 text-[#C7A67B]" aria-hidden="true" />
                  <span>Inspect 3D Attack Path</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('action')}
                  className="kl-pressable inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded border border-[#9B8662]/40 bg-[#214231] px-3 py-1.5 text-xs font-medium text-[#EAE7DF] hover:border-[#DFC69B] hover:bg-[#284e3b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
                >
                  <Shield className="h-3.5 w-3.5 shrink-0 text-[#DFC69B]" aria-hidden="true" />
                  <span>Open Action Kit &amp; 1930 Draft</span>
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Right: Horology Threat Index Card */}
        <section
          aria-label="Threat Verdict and Telemetry"
          className={`kl-atelier-card flex flex-col justify-between rounded-lg p-5 sm:p-6 lg:col-span-4 ${riskMeta.accentBorder}`}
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

            <div className="my-4 flex justify-center py-2">
              <RiskGauge score={analysis.score} level={analysis.level} />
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

          <p className="mt-3 text-xs leading-relaxed text-[#B8B2A7]">
            {analysis.summary}
          </p>
        </section>
      </div>

      {/* URL Anatomy Dissector (when links/domains are extracted) */}
      {analysis.urls.length > 0 && (
        <section
          aria-label="URL Anatomy Dissector"
          className="kl-atelier-card rounded-lg p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#9B8662]/22 pb-3.5">
            <div className="flex items-center gap-2.5">
              <Link2Off className="h-4 w-4 shrink-0 text-[#C7A67B]" aria-hidden="true" />
              <h3 className="font-serif-display text-lg font-semibold text-[#EAE7DF] sm:text-xl">
                Defanged URL Anatomy Dissector ({analysis.urls.length})
              </h3>
            </div>
            <span className="font-mono text-xs text-[#B8B2A7]">
              Auto-defanged (`hxxp` / `[.]`) &middot; Safe copy
            </span>
          </div>

          <div className="mt-4 space-y-4">
            {analysis.urls.map((u, idx) => {
              const hasRisk = u.riskContribution > 0;
              const isVerified = !hasRisk && u.flags.includes('verified_official_domain');
              const isRiskyTld = u.flags.includes('risky_tld');
              const isInsecureHttp = u.protocol === 'http:';

              return (
                <div
                  key={`${u.raw}-${idx}`}
                  className="rounded-md border border-[#9B8662]/26 bg-[#141313] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <code
                        translate="no"
                        className="max-w-full break-all font-mono text-xs font-medium text-[#EAE7DF]"
                      >
                        {defangUrl(u.raw)}
                      </code>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                          hasRisk
                            ? 'border-[#D97888]/45 bg-[#7B2A3B] text-[#EAE7DF]'
                            : isVerified
                              ? 'border-[#8BA38C]/45 bg-[#214231] text-[#EAE7DF]'
                              : 'border-[#9B8662]/35 bg-[#282728] text-[#DFC69B]'
                        }`}
                      >
                        {hasRisk
                          ? `+${u.riskContribution} pts Risk`
                          : isVerified
                            ? 'Verified Official'
                            : 'Neutral Domain'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          void handleCopyDefanged(u.raw, idx);
                        }}
                        className={`kl-pressable inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded border px-3 py-1 font-mono text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] sm:min-h-[38px] ${
                          copiedUrlIdx === idx
                            ? 'border-[#8BA38C]/60 bg-[#214231] text-[#EAE7DF]'
                            : 'border-[#9B8662]/35 bg-[#282728] text-[#DFC69B] hover:border-[#DFC69B]'
                        }`}
                      >
                        <Copy className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{copiedUrlIdx === idx ? 'Copied ✓' : 'Copy Defanged'}</span>
                      </button>

                      {u.protocol !== 'upi:' && (
                        <>
                          <a
                            href={buildVtUrlReport(normalizeUrlForVt(u.raw))}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Opt-in external lookup: inspect this URL on VirusTotal"
                            className="kl-pressable inline-flex min-h-[44px] items-center gap-1 rounded border border-[#9B8662]/35 bg-[#1D1C1C] px-2.5 py-1 font-mono text-[11px] font-medium text-[#EAE7DF] transition-[border-color,color,background-color,transform] duration-200 hover:border-[#DFC69B] hover:text-[#DFC69B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] sm:min-h-[38px]"
                          >
                            <span>Check URL</span>
                            <ArrowUpRight className="h-3 w-3 shrink-0 text-[#C7A67B]" aria-hidden="true" />
                          </a>

                          {u.isIpAddress && u.domain ? (
                            <a
                              href={buildVtIpUrl(u.domain)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Opt-in external lookup: inspect IP reputation on VirusTotal"
                              className="kl-pressable inline-flex min-h-[44px] items-center gap-1 rounded border border-[#9B8662]/35 bg-[#1D1C1C] px-2.5 py-1 font-mono text-[11px] font-medium text-[#EAE7DF] transition-[border-color,color,background-color,transform] duration-200 hover:border-[#DFC69B] hover:text-[#DFC69B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] sm:min-h-[38px]"
                            >
                              <span>Check IP</span>
                              <ArrowUpRight className="h-3 w-3 shrink-0 text-[#C7A67B]" aria-hidden="true" />
                            </a>
                          ) : u.domain ? (
                            <a
                              href={buildVtDomainUrl(u.domain)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Opt-in external lookup: inspect domain details on VirusTotal"
                              className="kl-pressable inline-flex min-h-[44px] items-center gap-1 rounded border border-[#9B8662]/35 bg-[#1D1C1C] px-2.5 py-1 font-mono text-[11px] font-medium text-[#EAE7DF] transition-[border-color,color,background-color,transform] duration-200 hover:border-[#DFC69B] hover:text-[#DFC69B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] sm:min-h-[38px]"
                            >
                              <span>Check Domain</span>
                              <ArrowUpRight className="h-3 w-3 shrink-0 text-[#C7A67B]" aria-hidden="true" />
                            </a>
                          ) : null}
                        </>
                      )}
                    </div>
                  </div>

                  {/* Proportional Architectural Anatomy Bar */}
                  <div
                    role="region"
                    aria-label="Color-coded URL anatomy bar"
                    className="mt-3 flex flex-wrap gap-1.5 rounded border border-[#9B8662]/20 bg-[#1D1C1C] p-2 font-mono text-[11px]"
                  >
                    {u.protocol && (
                      <span
                        className={`rounded border px-2 py-1 ${
                          isInsecureHttp
                            ? 'border-[#C76B53]/50 bg-[#6D3628]/75 text-[#EAE7DF]'
                            : 'border-[#9B8662]/35 bg-[#282728] text-[#DFC69B]'
                        }`}
                      >
                        <strong className="mr-1 text-[#C7A67B]">proto:</strong>
                        {u.protocol}
                      </span>
                    )}
                    {u.userinfo && (
                      <span className="rounded border border-[#D97888]/50 bg-[#7B2A3B] px-2 py-1 text-[#EAE7DF]">
                        <strong className="mr-1">userinfo@-trap:</strong>
                        {u.userinfo}
                      </span>
                    )}
                    {u.subdomain && (
                      <span
                        className={`rounded border px-2 py-1 ${
                          u.flags.includes('brand_in_subdomain')
                            ? 'border-[#D97888]/50 bg-[#7B2A3B] text-[#EAE7DF]'
                            : 'border-[#CFA681]/40 bg-[#282728] text-[#CFA681]'
                        }`}
                      >
                        <strong className="mr-1">sub:</strong>
                        {u.subdomain}
                      </span>
                    )}
                    {u.domain && (
                      <span
                        className={`rounded border px-2 py-1 ${
                          hasRisk
                            ? 'border-[#C76B53]/55 bg-[#6D3628]/80 text-[#EAE7DF]'
                            : isVerified
                              ? 'border-[#8BA38C]/50 bg-[#214231] text-[#EAE7DF]'
                              : 'border-[#9B8662]/35 bg-[#282728] text-[#EAE7DF]'
                        }`}
                      >
                        <strong className="mr-1">domain:</strong>
                        {u.domain}
                      </span>
                    )}
                    {u.path && u.path !== '/' && (
                      <span className="max-w-xs truncate rounded border border-[#9B8662]/25 bg-[#141313] px-2 py-1 text-[#B8B2A7]">
                        <strong className="mr-1 text-[#C7A67B]">path:</strong>
                        {u.path}
                      </span>
                    )}
                    {u.query && (
                      <span className="max-w-xs truncate rounded border border-[#9B8662]/25 bg-[#141313] px-2 py-1 text-[#B8B2A7]">
                        <strong className="mr-1 text-[#C7A67B]">query:</strong>
                        {u.query}
                      </span>
                    )}
                  </div>

                  {/* 4 Structural Dissection Columns (Flat Architectural Hairline Dividers) */}
                  <div className="mt-3.5 grid grid-cols-1 divide-y divide-[#9B8662]/20 border-t border-[#9B8662]/20 pt-3 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
                    <div className="py-2 sm:pr-3">
                      <p className="text-xs text-[#B8B2A7]">Protocol &amp; Auth Trap</p>
                      <p className="mt-1 font-mono text-xs font-medium text-[#EAE7DF]">
                        {u.protocol || 'none'}{' '}
                        {u.userinfo ? `· userinfo: ${u.userinfo}` : ''}
                      </p>
                    </div>
                    <div className="py-2 sm:px-3">
                      <p className="text-xs text-[#B8B2A7]">Subdomain Vector</p>
                      <p className="mt-1 truncate font-mono text-xs font-medium text-[#EAE7DF]">
                        {u.subdomain || 'None (apex domain)'}
                      </p>
                    </div>
                    <div className="py-2 sm:px-3">
                      <p className="text-xs text-[#B8B2A7]">Domain &amp; TLD</p>
                      <p
                        className={`mt-1 truncate font-mono text-xs font-medium ${
                          isRiskyTld ? 'text-[#D97888]' : 'text-[#EAE7DF]'
                        }`}
                      >
                        {u.domain || u.raw} {u.tld ? `(.${u.tld})` : ''}
                      </p>
                    </div>
                    <div className="py-2 sm:pl-3">
                      <p className="text-xs text-[#B8B2A7]">Detected Flags</p>
                      <p className="mt-1 truncate font-mono text-xs text-[#DFC69B]">
                        {u.flags.length > 0 ? u.flags.join(', ') : 'Clean structural profile'}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Inline Evidence Transcript & Rule Forensics */}
      {hasInput && (
        <section
          aria-label="Inline Highlight Forensics"
          className="kl-atelier-card rounded-lg p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#9B8662]/22 pb-3.5">
            <div>
              <h3 className="font-serif-display text-lg font-semibold text-[#EAE7DF] sm:text-xl">
                Inline Evidence Highlighting ({safeHighlights.length})
              </h3>
              <p className="text-xs text-[#B8B2A7]">
                Hover or step through flagged substrings to read India threat reasoning.
              </p>
            </div>

            {safeHighlights.length > 0 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous highlight"
                  onClick={() =>
                    setActiveIdx((prev) =>
                      prev <= 0 ? safeHighlights.length - 1 : prev - 1
                    )
                  }
                  className="kl-pressable flex h-9 w-9 cursor-pointer items-center justify-center rounded border border-[#9B8662]/35 bg-[#282728] text-[#EAE7DF] hover:border-[#DFC69B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="min-w-[48px] text-center font-mono text-xs font-medium text-[#DFC69B] tabular-nums">
                  {activeIdx + 1} / {safeHighlights.length}
                </span>
                <button
                  type="button"
                  aria-label="Next highlight"
                  onClick={() =>
                    setActiveIdx((prev) =>
                      prev >= safeHighlights.length - 1 ? 0 : prev + 1
                    )
                  }
                  className="kl-pressable flex h-9 w-9 cursor-pointer items-center justify-center rounded border border-[#9B8662]/35 bg-[#282728] text-[#EAE7DF] hover:border-[#DFC69B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {safeHighlights.length === 0 ? (
            <div className="mt-4 rounded border border-[#9B8662]/20 bg-[#141313] p-4 text-xs text-[#B8B2A7]">
              No hostile keywords, spoofed URLs, or obfuscation spans matched the active ruleset.
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {/* Inline Highlighted Transcript */}
              <div className="rounded-md border border-[#9B8662]/25 bg-[#141313] p-4 font-mono text-xs leading-loose text-[#EAE7DF] sm:text-[13px]">
                {(() => {
                  const nodes: ReactNode[] = [];
                  let cursor = 0;

                  safeHighlights.forEach((h, i) => {
                    if (h.start > cursor) {
                      nodes.push(
                        <span key={`plain-${cursor}`}>{inputText.slice(cursor, h.start)}</span>
                      );
                    }
                    const style = SEVERITY_STYLE[h.severity];
                    const isActive = i === focusedIdx;

                    nodes.push(
                      <button
                        key={`mark-${h.start}-${h.end}-${h.ruleId}`}
                        type="button"
                        onClick={() => setActiveIdx(i)}
                        onMouseEnter={() => setHoveredIdx(i)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        onFocus={() => setActiveIdx(i)}
                        className={`inline cursor-pointer rounded px-1 py-0.5 text-left font-mono transition-shadow duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] ${style.mark} ${
                          isActive ? style.activeRing : ''
                        }`}
                      >
                        {inputText.slice(h.start, h.end)}
                      </button>
                    );
                    cursor = h.end;
                  });

                  if (cursor < inputText.length) {
                    nodes.push(<span key={`plain-end-${cursor}`}>{inputText.slice(cursor)}</span>);
                  }
                  return nodes;
                })()}
              </div>

              {/* Active Span Forensic Callout */}
              {activeHighlight && (
                <div className="rounded-md border border-[#C7A67B]/40 bg-[#282728] p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase ${SEVERITY_STYLE[activeHighlight.severity].pill}`}
                      >
                        {activeHighlight.severity}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-[#DFC69B]">
                        {activeHighlight.ruleId}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-[#B8B2A7] tabular-nums">
                      Span [{activeHighlight.start}..{activeHighlight.end}]
                    </span>
                  </div>
                  <p className="mt-2 leading-relaxed text-[#EAE7DF]">{activeHighlight.reason}</p>
                </div>
              )}

              {/* Clickable Highlight Reasoning Cards */}
              <div className="space-y-2">
                {safeHighlights.map((h, i) => {
                  const isOpen = i === activeIdx;
                  const style = SEVERITY_STYLE[h.severity];
                  const matchedMeta = analysis.matchedRules.find((r) => r.ruleId === h.ruleId);

                  return (
                    <div
                      key={`${h.ruleId}-${h.start}-${i}`}
                      className={`rounded-md border bg-[#141313] transition-colors duration-150 ${
                        isOpen ? 'border-[#C7A67B]/60' : style.border
                      }`}
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setActiveIdx(i)}
                        className="kl-pressable flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
                      >
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase ${style.pill}`}
                          >
                            {h.severity}
                          </span>
                          <code className="truncate font-mono text-xs font-medium text-[#DFC69B]">
                            &ldquo;{h.text}&rdquo;
                          </code>
                          <span className="hidden font-mono text-[11px] text-[#B8B2A7] sm:inline">
                            {h.ruleId}
                          </span>
                        </div>
                        <ChevronDown
                          aria-hidden="true"
                          className={`h-4 w-4 shrink-0 text-[#C7A67B] transition-transform duration-200 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      <div className="kl-accordion-grid" data-open={isOpen ? 'true' : 'false'}>
                        <div className="kl-accordion-inner">
                          <div className="space-y-2 border-t border-[#9B8662]/20 px-3.5 py-3 text-xs">
                            <p className="leading-relaxed text-[#EAE7DF]">{h.reason}</p>
                            {matchedMeta && (
                              <p className="rounded border border-[#9B8662]/20 bg-[#1D1C1C] p-2.5 text-[11px] leading-relaxed text-[#B8B2A7]">
                                <strong className="mr-1 font-mono uppercase text-[#C7A67B]">
                                  India Threat Context (+{matchedMeta.scoreContribution} pts):
                                </strong>
                                {matchedMeta.indianContext}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Collapsible Raw Character X-Ray Inspector */}
      {hasInput && (
        <section
          aria-label="Raw Character X-Ray Inspector"
          className="kl-atelier-card rounded-lg"
        >
          <button
            type="button"
            aria-expanded={xrayOpen}
            onClick={() => setXrayOpen((prev) => !prev)}
            className="kl-pressable flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#9B8662]/35 bg-[#282728] text-[#C7A67B]">
                <Microscope className="h-4 w-4 shrink-0" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#EAE7DF]">
                  Raw Character &amp; Homoglyph X-Ray Inspector
                </p>
                <p className="font-mono text-[11px] text-[#B8B2A7] tabular-nums">
                  {analysis.charAnomalies.length} adversarial code point
                  {analysis.charAnomalies.length === 1 ? '' : 's'} &middot;{' '}
                  {nonAsciiInventory.length} non-ASCII total
                </p>
              </div>
            </div>
            <ChevronDown
              aria-hidden="true"
              className={`h-4 w-4 shrink-0 text-[#C7A67B] transition-transform duration-200 ${
                xrayOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          <div className="kl-accordion-grid" data-open={xrayOpen ? 'true' : 'false'}>
            <div className="kl-accordion-inner">
              <div className="border-t border-[#9B8662]/22 p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex rounded border border-[#9B8662]/30 bg-[#141313] p-1">
                    <button
                      type="button"
                      aria-pressed={xrayFilter === 'anomalies'}
                      onClick={() => setXrayFilter('anomalies')}
                      className={`kl-pressable cursor-pointer rounded px-3 py-1 font-mono text-[11px] font-medium transition-colors ${
                        xrayFilter === 'anomalies'
                          ? 'bg-[#282728] text-[#DFC69B]'
                          : 'text-[#B8B2A7] hover:text-[#EAE7DF]'
                      }`}
                    >
                      Flagged Anomalies ({analysis.charAnomalies.length})
                    </button>
                    <button
                      type="button"
                      aria-pressed={xrayFilter === 'non-ascii'}
                      onClick={() => setXrayFilter('non-ascii')}
                      className={`kl-pressable cursor-pointer rounded px-3 py-1 font-mono text-[11px] font-medium transition-colors ${
                        xrayFilter === 'non-ascii'
                          ? 'bg-[#282728] text-[#DFC69B]'
                          : 'text-[#B8B2A7] hover:text-[#EAE7DF]'
                      }`}
                    >
                      All Non-ASCII ({nonAsciiInventory.length})
                    </button>
                  </div>
                </div>

                {displayedAnomalies.length === 0 ? (
                  <p className="rounded border border-[#9B8662]/20 bg-[#141313] p-3.5 text-xs text-[#B8B2A7]">
                    No {xrayFilter === 'anomalies' ? 'adversarial Unicode' : 'non-ASCII'} code
                    points present in the inspected message.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {displayedAnomalies.map((a, idx) => {
                      const isBenign = a.kind === 'non-ascii';
                      const isInvisible =
                        a.kind === 'zwsp' || a.kind === 'bidi' || a.kind === 'control';

                      return (
                        <div
                          key={`${a.codePoint}-${a.index}-${idx}`}
                          className={`rounded border p-3 text-xs ${
                            isBenign
                              ? 'border-[#8BA38C]/35 bg-[#172D22]/65'
                              : 'border-[#C76B53]/45 bg-[#141313]'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={`font-mono text-xs font-semibold ${
                                isBenign ? 'text-[#8BA38C]' : 'text-[#D97888]'
                              }`}
                            >
                              {a.codePoint}
                            </span>
                            <span className="font-mono text-[11px] text-[#B8B2A7] tabular-nums">
                              Index {a.index} &middot; {a.kind.toUpperCase()}
                            </span>
                          </div>
                          <p className="mt-1 font-medium text-[#EAE7DF]">{a.name}</p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[11px]">
                            <span className="rounded border border-[#9B8662]/30 bg-[#282728] px-2 py-0.5 text-[#DFC69B]">
                              {isInvisible ? '[INVISIBLE CODE POINT]' : `Char: "${a.char}"`}
                            </span>
                            {a.looksLike && (
                              <span className="text-[#CFA681]">
                                Spoofs ASCII &ldquo;{a.looksLike}&rdquo;
                              </span>
                            )}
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
      )}

      {/* Heritage Forest Sanctuary: "Why Safe?" Transparent Legitimacy Signals */}
      {showWhySafeBanner && (
        <section
          aria-label="Why Safe Legitimacy Signals"
          className="kl-vault-sanctuary rounded-lg p-5 sm:p-6"
        >
          <div className="flex items-start gap-3 border-b border-[#8BA38C]/25 pb-3.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#8BA38C]/45 bg-[#214231] text-[#8BA38C]">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-serif-display text-lg font-semibold text-[#EAE7DF] sm:text-xl">
                Why Safe? Verified Legitimate Cues ({analysis.safeSignals.length})
              </h3>
              <p className="text-xs text-[#8BA38C]">
                Positive verification signals confirming absence of coercion or phishing traps.
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {analysis.safeSignals.map((sig) => (
              <div
                key={sig.id}
                className="flex items-start gap-2.5 rounded-md border border-[#8BA38C]/30 bg-[#141313]/85 p-3.5 text-xs"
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
      )}

      {/* Preserved Next-Step Action Kit Strip */}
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
              Carry this forensic scan into the India Action Kit for an NCRP-ready complaint draft,
              evidence checklist, and multilingual WhatsApp family warnings.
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
          <FileXrayPanel />
        </div>
      )}
    </div>
  );
});

export default ScannerLab;
