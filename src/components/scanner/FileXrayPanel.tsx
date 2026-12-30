import { memo, useCallback, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Box,
  Check,
  Copy,
  FileSearch,
  FileWarning,
  Fingerprint,
  Info,
  Shield,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react';
import {
  VT_UPLOAD_HOME_URL,
  buildVtFileUrl,
  createDemoFileSample,
  inspectFile,
  inspectFileBuffer,
} from '../../engine';
import type {
  AppTab,
  DemoFileSampleKind,
  FileXrayResult,
  RiskLevel,
} from '../../types';
import { RiskGauge } from './RiskGauge';

export interface FileXrayPanelProps {
  fileResult: FileXrayResult | null;
  onFileResultChange: (result: FileXrayResult | null) => void;
  onNavigateTab?: (tab: AppTab) => void;
}

interface DemoFileChip {
  kind: DemoFileSampleKind;
  label: string;
  tag: string;
  tone: 'critical' | 'warning' | 'benign';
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
    label: 'Standard .pdf Receipt',
    tag: 'PDF Header',
    tone: 'benign',
  },
];

const SEVERITY_BADGE: Record<RiskLevel, string> = {
  safe: 'border-[#8BA38C]/50 bg-[#214231] text-[#EAE7DF]',
  caution: 'border-[#CFA681]/50 bg-[#282728] text-[#CFA681]',
  suspicious: 'border-[#C76B53]/55 bg-[#6D3628]/75 text-[#EAE7DF]',
  critical: 'border-[#D97888]/55 bg-[#7B2A3B] text-[#EAE7DF]',
};

const LEVEL_BORDER: Record<RiskLevel, string> = {
  safe: 'border-[#8BA38C]/40',
  caution: 'border-[#CFA681]/45',
  suspicious: 'border-[#C76B53]/50',
  critical: 'border-[#7B2A3B]',
};

function getToneClasses(tone: 'critical' | 'warning' | 'benign'): {
  dot: string;
  badge: string;
} {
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

function formatFileSizeBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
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

export const FileXrayPanel = memo(function FileXrayPanel({
  fileResult,
  onFileResultChange,
  onNavigateTab,
}: FileXrayPanelProps) {
  const [activeDemoFileKind, setActiveDemoFileKind] = useState<DemoFileSampleKind | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isInspectingFile, setIsInspectingFile] = useState<boolean>(false);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [shaCopied, setShaCopied] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleInspectRealFile = useCallback(
    async (file: File) => {
      setIsInspectingFile(true);
      setFileError(null);
      setActiveDemoFileKind(null);
      setShaCopied(false);
      try {
        const result = await inspectFile(file);
        onFileResultChange(result);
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
    },
    [onFileResultChange]
  );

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

  const handleRunDemoFile = useCallback(
    async (kind: DemoFileSampleKind) => {
      setIsInspectingFile(true);
      setFileError(null);
      setActiveDemoFileKind(kind);
      setShaCopied(false);
      try {
        const demo = createDemoFileSample(kind);
        const result = await inspectFileBuffer(demo.bytes, demo.fileName);
        onFileResultChange(result);
      } catch {
        setFileError('Unable to evaluate the synthetic specimen in this browser.');
      } finally {
        setIsInspectingFile(false);
      }
    },
    [onFileResultChange]
  );

  const handleCopySha256 = useCallback(async () => {
    if (!fileResult?.sha256) return;
    const ok = await copyPlainText(fileResult.sha256);
    if (ok) {
      setShaCopied(true);
      window.setTimeout(() => setShaCopied(false), 2000);
    }
  }, [fileResult]);

  const handleClearFile = useCallback(() => {
    onFileResultChange(null);
    setActiveDemoFileKind(null);
    setFileError(null);
    setShaCopied(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [onFileResultChange]);

  const panelAccentBorder = fileResult
    ? fileResult.inspectionLimited && fileResult.level === 'safe'
      ? 'border-[#CFA681]/50'
      : LEVEL_BORDER[fileResult.level]
    : '';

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
                    Inspect magic bytes, double extensions, ZIP/APK manifests, and SHA-256 in
                    memory.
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
                Files remain strictly in browser memory via Web Crypto and Uint8Array inspection.
                Deep ZIP and SHA-256 scans cover files up to 25 MB.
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
                const active = activeDemoFileKind === chip.kind && fileResult !== null;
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

        {/* Right (4 cols): Horology Threat Calibration for File X-Ray */}
        <section
          aria-label="File Forensic Risk Calibration"
          className={`kl-atelier-card flex flex-col justify-between rounded-lg p-5 sm:p-6 lg:col-span-4 ${panelAccentBorder}`}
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

            <div className="my-4 flex justify-center py-1">
              <RiskGauge
                score={fileResult?.riskScore ?? 0}
                level={fileResult?.level ?? 'safe'}
                inspectionLimited={fileResult?.inspectionLimited ?? false}
                inspectionLimitReason={fileResult?.inspectionLimitReason}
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
              ? fileResult.inspectionLimited
                ? `Partial local scan only: ${fileResult.inspectionLimitReason ?? 'deep inspection capped at 25 MB'}`
                : fileResult.flags.length > 0
                  ? `Flagged ${fileResult.flags.length} forensic indicator(s) across extension integrity, header magic bytes, and archive structure.`
                  : 'Magic-byte header matches the claimed extension with zero executable or double-extension rules triggered locally.'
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
                {fileResult.inspectionLimited && (
                  <span className="rounded-full border border-[#CFA681]/60 bg-[#282728] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#CFA681]">
                    INSPECTION LIMITED
                  </span>
                )}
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
                  {fileResult.inspectionLimitReason ??
                    fileResult.sizeCapNotice ??
                    'SHA-256 hashing skipped because the file exceeded the 25 MB memory-safety cap.'}
                </p>
              )}
            </div>
          </section>

          {/* Forensic Flag Cards OR Honest No-Known-Anomalies / Inspection Limited Card */}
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
                  const badgeStyle = SEVERITY_BADGE[flag.severity];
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
                      <p className="mt-2 text-xs leading-relaxed text-[#B8B2A7]">{flag.detail}</p>
                    </div>
                  );
                })}
              </div>

              {fileResult.apkMarkersFound.length > 0 && (
                <div className="mt-4 rounded-md border border-[#D97888]/40 bg-[#141313] p-4">
                  <div className="flex items-center gap-2">
                    <FileWarning className="h-4 w-4 shrink-0 text-[#D97888]" aria-hidden="true" />
                    <p className="text-xs font-semibold text-[#EAE7DF]">
                      ZIP Central Directory APK Markers Detected (
                      {fileResult.apkMarkersFound.length})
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
          ) : fileResult.inspectionLimited ? (
            <section
              aria-label="Inspection Limited Notice"
              className="rounded-lg border border-[#CFA681]/50 bg-[#282728] p-5 sm:p-6"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-[#CFA681]/50 bg-[#141313] text-[#CFA681]">
                  <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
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
                    {fileResult.inspectionLimitReason ??
                      'Only partial local header checks completed; treat this file as unverified until inspected with full endpoint/antivirus tooling.'}
                  </p>
                </div>
              </div>
            </section>
          ) : (
            <section
              aria-label="No Known File Anomalies Detected"
              className="kl-atelier-card rounded-lg border-[#9B8662]/35 p-5 sm:p-6"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-[#9B8662]/45 bg-[#282728] text-[#DFC69B]">
                  <Info className="h-5 w-5 shrink-0" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-serif-display text-lg font-semibold text-[#EAE7DF] sm:text-xl">
                    No Known File Anomalies Detected
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#B8B2A7]">
                    Header magic bytes ({fileResult.magicHex || 'parsed'}) align with{' '}
                    <span className="font-mono font-semibold text-[#DFC69B]">
                      {fileResult.reportedExtension || fileResult.detectedType}
                    </span>
                    . No double-extension masking, BiDi filename spoofing, or hidden APK/PE
                    executables matched local heuristics. Absence of local flags does not certify
                    the file is malicious-macro-free — verify sender identity before opening.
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
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-serif-display text-lg font-semibold text-[#EAE7DF] sm:text-xl">
                    Optional Second-Opinion Lookup on VirusTotal
                  </h3>
                  <span className="rounded border border-[#CFA681]/45 bg-[#141313] px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#CFA681]">
                    External Links
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#B8B2A7]">
                  Verify only the SHA-256 hash reputation externally without uploading the file, or
                  open VirusTotal manually when appropriate.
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
              External link disclosure &mdash; Clicking &ldquo;Verify SHA-256 on VirusTotal&rdquo;
              sends only the 64-character SHA-256 hash in the URL; manually uploading a file on
              VirusTotal shares it with VirusTotal&apos;s security community (never upload bank
              statements, Aadhaar, or personal IDs).
            </p>
          </section>
        </>
      )}
    </div>
  );
});
