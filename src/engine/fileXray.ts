import type {
  AnalysisResult,
  AttackStage,
  AttackStageStatus,
  DemoFileSampleKind,
  FileXrayFlag,
  FileXrayResult,
  MatchedRule,
  RiskLevel,
} from '../types';
import { inspectCharAnomalies } from './charXray';
import { buildVtFileUrl } from './vtLinks';

/** Safe upper limit (25 MB) for full local buffer hashing and full-file reads. */
export const MAX_LOCAL_INSPECT_BYTES = 25 * 1024 * 1024;
const MAGIC_HEX_PREVIEW_LIMIT = 12;
const HEADER_READ_LIMIT_OVERSIZED = 64 * 1024;
const TAIL_EOCD_READ_LIMIT = 22 + 65535;
const MAX_OVERSIZED_CD_BYTES = 4 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 4096;
/** Strict hard cap (512 KB) for decompressed AndroidManifest.xml inspection. */
export const MAX_MANIFEST_DECOMPRESSED_BYTES = 512 * 1024;

interface HighRiskPermissionMeta {
  permission: string;
  risk: string;
  critical: boolean;
}

const HIGH_RISK_APK_PERMISSIONS: HighRiskPermissionMeta[] = [
  {
    permission: 'android.permission.RECEIVE_SMS',
    risk: 'intercepts incoming SMS OTPs in real time',
    critical: true,
  },
  {
    permission: 'android.permission.READ_SMS',
    risk: 'reads stored bank alerts and OTP messages',
    critical: true,
  },
  {
    permission: 'android.permission.SEND_SMS',
    risk: 'sends SMS silently for SIM-binding hijacks or forwarding',
    critical: true,
  },
  {
    permission: 'android.permission.BIND_ACCESSIBILITY_SERVICE',
    risk: 'enables screen reading and tap injection to steal PINs or auto-approve UPI',
    critical: true,
  },
  {
    permission: 'android.permission.SYSTEM_ALERT_WINDOW',
    risk: 'draws fake overlay screens over banking apps to phish credentials',
    critical: true,
  },
  {
    permission: 'android.permission.REQUEST_INSTALL_PACKAGES',
    risk: 'prompts installation of secondary dropper APKs',
    critical: true,
  },
  {
    permission: 'android.permission.READ_CONTACTS',
    risk: 'harvests contacts for extortion or WhatsApp/SMS worm spreading',
    critical: false,
  },
];

interface ManifestEntryMeta {
  localHeaderOffset: number;
  compressionMethod: number;
  compressedSize: number;
  uncompressedSize: number;
}

type MagicFormatKind =
  | 'zip'
  | 'pe'
  | 'pdf'
  | 'elf'
  | 'png'
  | 'jpeg'
  | 'gif'
  | 'rar'
  | 'sevenzip'
  | 'script'
  | 'text'
  | 'empty'
  | 'unknown';

interface MagicSignatureMatch {
  kind: MagicFormatKind;
  label: string;
}

interface ZipInspectionSummary {
  entryNames: string[];
  apkMarkersFound: string[];
  nestedExecutables: string[];
  isOfficeContainer: boolean;
  isJarContainer: boolean;
  isApkLike: boolean;
  truncatedOrMalformed: boolean;
  limitReason?: string;
  manifestEntry?: ManifestEntryMeta;
}

export interface DemoFileSample {
  kind: DemoFileSampleKind;
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
}

const DECOY_EXTENSIONS = new Set([
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'ppt',
  'pptx',
  'txt',
  'rtf',
  'csv',
  'jpg',
  'jpeg',
  'png',
  'gif',
  'webp',
  'bmp',
  'svg',
  'mp4',
  'mp3',
  'wav',
]);

const HIGH_RISK_FINAL_EXTENSIONS = new Set([
  'apk',
  'exe',
  'msi',
  'bat',
  'cmd',
  'scr',
  'com',
  'pif',
  'vbs',
  'vbe',
  'js',
  'jse',
  'ps1',
  'psm1',
  'hta',
  'jar',
  'sh',
  'deb',
  'rpm',
  'dmg',
  'pkg',
  'iso',
  'img',
  'lnk',
  'elf',
  'bin',
  'dll',
  'sys',
]);

const NESTED_EXECUTABLE_EXTENSIONS = new Set([
  'apk',
  'exe',
  'dll',
  'msi',
  'bat',
  'cmd',
  'scr',
  'com',
  'pif',
  'vbs',
  'vbe',
  'js',
  'jse',
  'ps1',
  'hta',
  'jar',
  'sh',
  'elf',
]);

const DOCUMENT_OR_MEDIA_EXTENSIONS = new Set([
  '.pdf',
  '.jpg',
  '.jpeg',
  '.png',
  '.gif',
  '.webp',
  '.bmp',
  '.txt',
  '.csv',
  '.doc',
  '.rtf',
]);

const OFFICE_ZIP_EXTENSIONS = new Set(['.docx', '.xlsx', '.pptx', '.odt', '.ods', '.odp']);

const EXPECTED_EXTENSIONS_BY_FORMAT: Record<MagicFormatKind, Set<string>> = {
  zip: new Set(['.zip', '.apk', '.jar', '.docx', '.xlsx', '.pptx', '.odt', '.ods', '.odp', '.epub']),
  pe: new Set(['.exe', '.dll', '.sys', '.scr', '.ocx', '.cpl', '.efi']),
  pdf: new Set(['.pdf']),
  elf: new Set(['.elf', '.so', '.bin', '.out', '']),
  png: new Set(['.png']),
  jpeg: new Set(['.jpg', '.jpeg', '.jfif']),
  gif: new Set(['.gif']),
  rar: new Set(['.rar', '.cbr']),
  sevenzip: new Set(['.7z']),
  script: new Set(['.sh', '.bash', '.ps1', '.psm1', '.html', '.htm', '.js', '.mjs', '.vbs', '.bat', '.cmd', '.svg', '.xml']),
  text: new Set(['.txt', '.csv', '.log', '.md', '.json', '.xml', '.html', '.htm', '.js', '.ts', '.sh', '.ps1', '.bat', '.yml', '.yaml', '.ini', '.conf']),
  empty: new Set(),
  unknown: new Set(),
};

function classifyRiskLevel(score: number): RiskLevel {
  if (score >= 75) return 'critical';
  if (score >= 50) return 'suspicious';
  if (score >= 25) return 'caution';
  return 'safe';
}

function getBaseFileName(rawName: string): string {
  const parts = rawName.trim().split(/[/\\]/);
  return parts[parts.length - 1] ?? '';
}

function extractReportedExtension(baseName: string): string {
  const cleaned = baseName.trim();
  const dotIdx = cleaned.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === cleaned.length - 1) {
    return '';
  }
  return cleaned.slice(dotIdx).toLowerCase();
}

function detectDoubleExtension(baseName: string): {
  isDoubleExtension: boolean;
  decoyExt?: string;
  finalExt?: string;
} {
  const cleaned = baseName.trim();
  if (!cleaned) return { isDoubleExtension: false };

  const segments = cleaned.split('.').map((s) => s.trim().toLowerCase());
  if (segments.length < 3) {
    return { isDoubleExtension: false };
  }

  // Ignore leading empty segment for hidden dotfiles like ".config.json"
  const meaningful = segments[0] === '' ? segments.slice(1) : segments;
  if (meaningful.length < 3) {
    return { isDoubleExtension: false };
  }

  const finalExt = meaningful[meaningful.length - 1];
  if (!HIGH_RISK_FINAL_EXTENSIONS.has(finalExt)) {
    return { isDoubleExtension: false };
  }

  for (let i = 1; i < meaningful.length - 1; i += 1) {
    const candidate = meaningful[i];
    if (DECOY_EXTENSIONS.has(candidate) && candidate !== finalExt) {
      return {
        isDoubleExtension: true,
        decoyExt: `.${candidate}`,
        finalExt: `.${finalExt}`,
      };
    }
  }

  return { isDoubleExtension: false };
}

function toHexPreview(bytes: Uint8Array, limit = MAGIC_HEX_PREVIEW_LIMIT): string {
  if (bytes.length === 0) return '';
  const sliceLen = Math.min(bytes.length, limit);
  const parts: string[] = [];
  for (let i = 0; i < sliceLen; i += 1) {
    parts.push(bytes[i].toString(16).toUpperCase().padStart(2, '0'));
  }
  return parts.join(' ');
}

function bytesMatchPrefix(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  if (bytes.length < offset + signature.length) return false;
  for (let i = 0; i < signature.length; i += 1) {
    if (bytes[offset + i] !== signature[i]) return false;
  }
  return true;
}

function decodeLeadingAsciiText(bytes: Uint8Array, maxBytes = 512): { text: string; mostlyPrintable: boolean } {
  if (bytes.length === 0) return { text: '', mostlyPrintable: false };

  let start = 0;
  // Skip UTF-8 BOM if present
  if (bytesMatchPrefix(bytes, [0xef, 0xbb, 0xbf])) {
    start = 3;
  }

  const end = Math.min(bytes.length, start + maxBytes);
  let printableCount = 0;
  let totalCount = 0;
  let text = '';

  for (let i = start; i < end; i += 1) {
    const b = bytes[i];
    totalCount += 1;
    if (b === 0x00) {
      return { text, mostlyPrintable: false };
    }
    const isWhitespace = b === 0x09 || b === 0x0a || b === 0x0d;
    const isPrintableAscii = b >= 0x20 && b <= 0x7e;
    const isUtf8Multibyte = b >= 0x80;
    if (isWhitespace || isPrintableAscii || isUtf8Multibyte) {
      printableCount += 1;
    }
    text += String.fromCharCode(b);
  }

  const ratio = totalCount > 0 ? printableCount / totalCount : 0;
  return { text, mostlyPrintable: ratio >= 0.9 };
}

function sniffMagicSignature(bytes: Uint8Array): MagicSignatureMatch {
  if (bytes.length === 0) {
    return { kind: 'empty', label: 'Empty File (0 bytes)' };
  }

  // ZIP / APK / DOCX / JAR (Local File Header, Empty Archive EOCD, Spanned Archive)
  if (
    bytesMatchPrefix(bytes, [0x50, 0x4b, 0x03, 0x04]) ||
    bytesMatchPrefix(bytes, [0x50, 0x4b, 0x05, 0x06]) ||
    bytesMatchPrefix(bytes, [0x50, 0x4b, 0x07, 0x08])
  ) {
    return { kind: 'zip', label: 'ZIP / PK Container' };
  }

  // Windows PE / EXE / DLL (MZ)
  if (bytesMatchPrefix(bytes, [0x4d, 0x5a])) {
    return { kind: 'pe', label: 'Windows PE Executable (MZ)' };
  }

  // PDF (%PDF)
  if (bytesMatchPrefix(bytes, [0x25, 0x50, 0x44, 0x46])) {
    return { kind: 'pdf', label: 'PDF Document (%PDF)' };
  }

  // ELF Executable (\x7FELF)
  if (bytesMatchPrefix(bytes, [0x7f, 0x45, 0x4c, 0x46])) {
    return { kind: 'elf', label: 'ELF Linux / Native Binary' };
  }

  // PNG (\x89PNG)
  if (bytesMatchPrefix(bytes, [0x89, 0x50, 0x4e, 0x47])) {
    return { kind: 'png', label: 'PNG Image' };
  }

  // JPEG (\xFF\xD8\xFF)
  if (bytesMatchPrefix(bytes, [0xff, 0xd8, 0xff])) {
    return { kind: 'jpeg', label: 'JPEG Image' };
  }

  // GIF (GIF8)
  if (bytesMatchPrefix(bytes, [0x47, 0x49, 0x46, 0x38])) {
    return { kind: 'gif', label: 'GIF Image' };
  }

  // RAR (Rar!)
  if (bytesMatchPrefix(bytes, [0x52, 0x61, 0x72, 0x21])) {
    return { kind: 'rar', label: 'RAR Archive' };
  }

  // 7-Zip (7z\xBC\xAF\x27\x1C)
  if (bytesMatchPrefix(bytes, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c])) {
    return { kind: 'sevenzip', label: '7-Zip Archive' };
  }

  // Script or plain-text header checks
  const { text, mostlyPrintable } = decodeLeadingAsciiText(bytes);
  const trimmed = text.trimStart();
  const lower = trimmed.toLowerCase();

  if (trimmed.startsWith('#!')) {
    return { kind: 'script', label: 'Shell / Shebang Script (#!)' };
  }
  if (lower.startsWith('<script') || /<script[\s>]/i.test(lower)) {
    return { kind: 'script', label: 'HTML / Script Payload (<script>)' };
  }
  if (
    /\b(?:powershell(?:\.exe)?|invoke-expression|invoke-webrequest|new-object\s+net\.webclient|frombase64string)\b/i.test(
      lower
    )
  ) {
    return { kind: 'script', label: 'PowerShell Script Header' };
  }
  if (mostlyPrintable && trimmed.length > 0) {
    return { kind: 'text', label: 'Plain Text / UTF-8 Document' };
  }

  return { kind: 'unknown', label: 'Unrecognized Binary Stream' };
}

function readUint16LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function readUint32LE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

interface ZipParseDetails {
  entryNames: string[];
  truncatedOrMalformed: boolean;
  limitReason?: string;
  manifestEntry?: ManifestEntryMeta;
}

function findEocdOffset(bytes: Uint8Array): number {
  const minEocdOffset = Math.max(0, bytes.length - TAIL_EOCD_READ_LIMIT);
  for (let i = bytes.length - 22; i >= minEocdOffset; i -= 1) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      const commentLen = readUint16LE(bytes, i + 20);
      if (i + 22 + commentLen <= bytes.length) {
        return i;
      }
    }
  }
  return -1;
}

function parseCentralDirectoryEntries(
  bytes: Uint8Array,
  cdOffset: number,
  cdSize: number,
  entryCount: number
): ZipParseDetails {
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const names: string[] = [];
  const seen = new Set<string>();
  const cdEnd = cdOffset + cdSize;
  let cursor = cdOffset;
  let parsed = 0;
  let truncatedOrMalformed = false;
  let limitReason: string | undefined;
  let manifestEntry: ManifestEntryMeta | undefined;

  while (cursor + 46 <= cdEnd && parsed < entryCount) {
    if (parsed >= MAX_ZIP_ENTRIES) {
      truncatedOrMalformed = true;
      limitReason = `Archive Central Directory exceeded ${MAX_ZIP_ENTRIES} entries; entry inspection was capped safely.`;
      break;
    }
    if (
      bytes[cursor] !== 0x50 ||
      bytes[cursor + 1] !== 0x4b ||
      bytes[cursor + 2] !== 0x01 ||
      bytes[cursor + 3] !== 0x02
    ) {
      truncatedOrMalformed = true;
      limitReason = 'ZIP Central Directory contains malformed header markers.';
      break;
    }
    const compressionMethod = readUint16LE(bytes, cursor + 10);
    const compressedSize = readUint32LE(bytes, cursor + 20);
    const uncompressedSize = readUint32LE(bytes, cursor + 24);
    const nameLen = readUint16LE(bytes, cursor + 28);
    const extraLen = readUint16LE(bytes, cursor + 30);
    const commentLen = readUint16LE(bytes, cursor + 32);
    const localHeaderOffset = readUint32LE(bytes, cursor + 42);
    const nameStart = cursor + 46;
    const nameEnd = nameStart + nameLen;
    if (nameEnd > cdEnd) {
      truncatedOrMalformed = true;
      limitReason = 'ZIP Central Directory entry extends past archive boundary (truncated archive).';
      break;
    }

    const normalized = decoder.decode(bytes.subarray(nameStart, nameEnd)).replace(/\\/g, '/').trim();
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      names.push(normalized);
    }
    const lowerNorm = normalized.toLowerCase();
    if (!manifestEntry && (lowerNorm === 'androidmanifest.xml' || lowerNorm.endsWith('/androidmanifest.xml'))) {
      manifestEntry = {
        localHeaderOffset,
        compressionMethod,
        compressedSize,
        uncompressedSize,
      };
    }
    cursor = nameEnd + extraLen + commentLen;
    parsed += 1;
  }

  if (!truncatedOrMalformed && parsed < entryCount) {
    truncatedOrMalformed = true;
    limitReason = 'ZIP Central Directory ended before all declared entries were read.';
  }

  return { entryNames: names, truncatedOrMalformed, limitReason, manifestEntry };
}

function parseZipEntriesDetailed(bytes: Uint8Array): ZipParseDetails {
  if (bytes.length < 22) {
    return {
      entryNames: [],
      truncatedOrMalformed: true,
      limitReason: 'ZIP container is truncated (shorter than 22-byte End of Central Directory).',
    };
  }

  const decoder = new TextDecoder('utf-8', { fatal: false });
  const names: string[] = [];
  const seen = new Set<string>();

  const pushName = (rawName: string) => {
    const normalized = rawName.replace(/\\/g, '/').trim();
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      names.push(normalized);
    }
  };

  const eocdOffset = findEocdOffset(bytes);

  if (eocdOffset >= 0) {
    const entryCount = readUint16LE(bytes, eocdOffset + 10);
    const cdSize = readUint32LE(bytes, eocdOffset + 12);
    const cdOffset = readUint32LE(bytes, eocdOffset + 16);

    if (entryCount === 0xffff || cdOffset === 0xffffffff || cdSize === 0xffffffff) {
      return {
        entryNames: [],
        truncatedOrMalformed: true,
        limitReason: 'ZIP64 archive header detected; full entry enumeration is limited in local browser triage.',
      };
    }

    if (cdOffset < bytes.length && cdOffset + cdSize <= bytes.length) {
      const cdResult = parseCentralDirectoryEntries(bytes, cdOffset, cdSize, entryCount);
      const isGenuineEmptyZip = entryCount === 0 && cdSize === 0 && cdOffset === 0 && eocdOffset === 0;
      if (cdResult.entryNames.length > 0 || isGenuineEmptyZip) {
        return cdResult;
      }
    }
  }

  // Fallback: walk Local File Headers (PK\x03\x04) if EOCD is missing or truncated
  let offset = 0;
  let scanned = 0;
  let fallbackManifestEntry: ManifestEntryMeta | undefined;

  while (offset + 30 <= bytes.length && scanned < 2048) {
    if (
      bytes[offset] === 0x50 &&
      bytes[offset + 1] === 0x4b &&
      bytes[offset + 2] === 0x03 &&
      bytes[offset + 3] === 0x04
    ) {
      const flags = readUint16LE(bytes, offset + 6);
      const compMethod = readUint16LE(bytes, offset + 8);
      const compSize = readUint32LE(bytes, offset + 18);
      const uncompSize = readUint32LE(bytes, offset + 22);
      const nameLen = readUint16LE(bytes, offset + 26);
      const extraLen = readUint16LE(bytes, offset + 28);
      const nameStart = offset + 30;
      const nameEnd = nameStart + nameLen;
      if (nameEnd > bytes.length) {
        break;
      }

      const decodedName = decoder.decode(bytes.subarray(nameStart, nameEnd));
      pushName(decodedName);
      const lowerDecoded = decodedName.replace(/\\/g, '/').trim().toLowerCase();
      if (
        !fallbackManifestEntry &&
        (lowerDecoded === 'androidmanifest.xml' || lowerDecoded.endsWith('/androidmanifest.xml'))
      ) {
        fallbackManifestEntry = {
          localHeaderOffset: offset,
          compressionMethod: compMethod,
          compressedSize: compSize,
          uncompressedSize: uncompSize,
        };
      }
      scanned += 1;

      const hasDataDescriptor = (flags & 0x08) !== 0;
      if (hasDataDescriptor && compSize === 0) {
        break;
      }
      const nextOffset = nameEnd + extraLen + compSize;
      if (nextOffset <= offset) break;
      offset = nextOffset;
    } else {
      break;
    }
  }

  return {
    entryNames: names,
    truncatedOrMalformed: true,
    limitReason:
      names.length > 0
        ? 'ZIP End of Central Directory is missing, truncated, or inconsistent with local headers; only local headers could be inspected.'
        : 'ZIP archive appears truncated or malformed; Central Directory entries could not be parsed.',
    manifestEntry: fallbackManifestEntry,
  };
}

/**
 * Pure-JS ZIP Central Directory parser (with Local File Header fallback for truncated archives).
 * Extracts entry names directly from the Uint8Array without inflating entries.
 */
export function parseZipEntryNames(bytes: Uint8Array): string[] {
  return parseZipEntriesDetailed(bytes).entryNames;
}

function summarizeZipEntries(
  entryNames: string[],
  truncatedOrMalformed: boolean,
  limitReason?: string
): ZipInspectionSummary {
  const apkMarkersFound: string[] = [];
  const nestedExecutables: string[] = [];
  let hasManifestOrDex = false;
  let isOfficeContainer = false;
  let isJarContainer = false;

  for (const entry of entryNames) {
    const lower = entry.toLowerCase();
    const base = lower.split('/').pop() ?? lower;

    if (lower === 'androidmanifest.xml' || lower.endsWith('/androidmanifest.xml')) {
      apkMarkersFound.push(entry);
      hasManifestOrDex = true;
    } else if (/^(?:.*\/)?classes\d*\.dex$/i.test(lower)) {
      apkMarkersFound.push(entry);
      hasManifestOrDex = true;
    } else if (lower === 'resources.arsc' || lower.endsWith('/resources.arsc')) {
      apkMarkersFound.push(entry);
    } else if (/^meta-inf\/.+\.(?:rsa|sf|dsa|ec)$/i.test(lower)) {
      apkMarkersFound.push(entry);
    } else if (/^lib\/[^/]+\/.+\.so$/i.test(lower)) {
      apkMarkersFound.push(entry);
    } else if (
      lower === 'word/document.xml' ||
      lower === 'xl/workbook.xml' ||
      lower === 'ppt/presentation.xml'
    ) {
      isOfficeContainer = true;
    } else if (lower === 'meta-inf/manifest.mf') {
      isJarContainer = true;
    }

    const dotIdx = base.lastIndexOf('.');
    if (dotIdx > 0) {
      const ext = base.slice(dotIdx + 1);
      if (NESTED_EXECUTABLE_EXTENSIONS.has(ext) && !lower.startsWith('lib/')) {
        nestedExecutables.push(entry);
      }
    }
  }

  return {
    entryNames,
    apkMarkersFound: Array.from(new Set(apkMarkersFound)),
    nestedExecutables: Array.from(new Set(nestedExecutables)),
    isOfficeContainer,
    isJarContainer,
    isApkLike: hasManifestOrDex,
    truncatedOrMalformed,
    limitReason,
  };
}

function inspectZipContainer(bytes: Uint8Array): ZipInspectionSummary {
  const details = parseZipEntriesDetailed(bytes);
  const summary = summarizeZipEntries(
    details.entryNames,
    details.truncatedOrMalformed,
    details.limitReason
  );
  if (details.manifestEntry) {
    summary.manifestEntry = details.manifestEntry;
  }
  return summary;
}

interface ManifestScanResult {
  permissions: HighRiskPermissionMeta[];
  truncatedOrLimited: boolean;
  limitReason?: string;
}

async function inflateDeflateRawBounded(
  compressedBytes: Uint8Array,
  maxBytes: number
): Promise<{ bytes: Uint8Array; truncated: boolean; error?: string }> {
  if (typeof DecompressionStream === 'undefined') {
    return {
      bytes: new Uint8Array(0),
      truncated: true,
      error: 'Web DecompressionStream API is unavailable in this environment; deflate-compressed AndroidManifest.xml could not be inflated locally.',
    };
  }

  try {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(compressedBytes);
        controller.close();
      },
    }).pipeThrough(
      new DecompressionStream('deflate-raw') as unknown as TransformStream<Uint8Array, Uint8Array>
    );

    const reader = stream.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    let truncated = false;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;

      if (total + value.byteLength > maxBytes) {
        const remaining = maxBytes - total;
        if (remaining > 0) {
          chunks.push(value.subarray(0, remaining));
          total += remaining;
        }
        truncated = true;
        await reader.cancel().catch(() => undefined);
        break;
      }

      chunks.push(value);
      total += value.byteLength;
    }

    const out = new Uint8Array(total);
    let writeOffset = 0;
    for (const chunk of chunks) {
      out.set(chunk, writeOffset);
      writeOffset += chunk.byteLength;
    }

    return {
      bytes: out,
      truncated,
      error: truncated
        ? `AndroidManifest.xml exceeded the ${formatByteCount(maxBytes)} decompressed safety cap (ZIP-bomb guard); permission scan was bounded.`
        : undefined,
    };
  } catch {
    return {
      bytes: new Uint8Array(0),
      truncated: true,
      error: 'AndroidManifest.xml deflate stream was malformed or exceeded local safety bounds.',
    };
  }
}

function scanManifestBytesForPermissions(manifestBytes: Uint8Array): HighRiskPermissionMeta[] {
  if (manifestBytes.byteLength === 0) return [];

  const utf8Text = new TextDecoder('utf-8', { fatal: false }).decode(manifestBytes);
  const utf16EvenLen = manifestBytes.byteLength - (manifestBytes.byteLength % 2);
  const utf16EvenText =
    utf16EvenLen > 0
      ? new TextDecoder('utf-16le', { fatal: false }).decode(manifestBytes.subarray(0, utf16EvenLen))
      : '';
  const oddSlice = manifestBytes.byteLength > 1 ? manifestBytes.subarray(1) : new Uint8Array(0);
  const utf16OddLen = oddSlice.byteLength - (oddSlice.byteLength % 2);
  const utf16OddText =
    utf16OddLen > 0
      ? new TextDecoder('utf-16le', { fatal: false }).decode(oddSlice.subarray(0, utf16OddLen))
      : '';

  const found: HighRiskPermissionMeta[] = [];
  for (const meta of HIGH_RISK_APK_PERMISSIONS) {
    if (
      utf8Text.includes(meta.permission) ||
      utf16EvenText.includes(meta.permission) ||
      utf16OddText.includes(meta.permission)
    ) {
      found.push(meta);
    }
  }
  return found;
}

/**
 * Extracts and statically scans `AndroidManifest.xml` from an in-memory APK/ZIP buffer
 * using strict ZIP-bomb bounds (max 512 KB decompressed output).
 */
export async function extractAndScanApkManifest(
  bytes: Uint8Array,
  manifestEntry: ManifestEntryMeta
): Promise<ManifestScanResult> {
  const lfhOffset = manifestEntry.localHeaderOffset;
  if (
    lfhOffset + 30 > bytes.byteLength ||
    bytes[lfhOffset] !== 0x50 ||
    bytes[lfhOffset + 1] !== 0x4b ||
    bytes[lfhOffset + 2] !== 0x03 ||
    bytes[lfhOffset + 3] !== 0x04
  ) {
    return {
      permissions: [],
      truncatedOrLimited: true,
      limitReason: 'AndroidManifest.xml local file header is missing or malformed.',
    };
  }

  const lfhMethod = readUint16LE(bytes, lfhOffset + 8);
  const lfhCompSize = readUint32LE(bytes, lfhOffset + 18);
  const lfhNameLen = readUint16LE(bytes, lfhOffset + 26);
  const lfhExtraLen = readUint16LE(bytes, lfhOffset + 28);
  const dataStart = lfhOffset + 30 + lfhNameLen + lfhExtraLen;
  const method = manifestEntry.compressionMethod || lfhMethod;
  const declaredCompSize = manifestEntry.compressedSize > 0 ? manifestEntry.compressedSize : lfhCompSize;

  if (dataStart > bytes.byteLength) {
    return {
      permissions: [],
      truncatedOrLimited: true,
      limitReason: 'AndroidManifest.xml payload offset extends past archive boundary.',
    };
  }

  const availableEnd =
    declaredCompSize > 0 ? Math.min(bytes.byteLength, dataStart + declaredCompSize) : bytes.byteLength;
  const rawEntryBytes = bytes.subarray(dataStart, availableEnd);

  let manifestBytes: Uint8Array;
  let truncatedOrLimited = false;
  let limitReason: string | undefined;

  if (method === 0) {
    if (rawEntryBytes.byteLength > MAX_MANIFEST_DECOMPRESSED_BYTES) {
      manifestBytes = rawEntryBytes.subarray(0, MAX_MANIFEST_DECOMPRESSED_BYTES);
      truncatedOrLimited = true;
      limitReason = `AndroidManifest.xml exceeded the ${formatByteCount(MAX_MANIFEST_DECOMPRESSED_BYTES)} safety cap; static permission scan was bounded.`;
    } else {
      manifestBytes = rawEntryBytes;
    }
  } else if (method === 8) {
    const inflated = await inflateDeflateRawBounded(rawEntryBytes, MAX_MANIFEST_DECOMPRESSED_BYTES);
    manifestBytes = inflated.bytes;
    truncatedOrLimited = inflated.truncated;
    limitReason = inflated.error;
  } else {
    return {
      permissions: [],
      truncatedOrLimited: true,
      limitReason: `AndroidManifest.xml uses unsupported ZIP compression method (${method}); static permission scan skipped.`,
    };
  }

  const permissions = scanManifestBytesForPermissions(manifestBytes);
  return { permissions, truncatedOrLimited, limitReason };
}

function toExactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  if (
    bytes.buffer instanceof ArrayBuffer &&
    bytes.byteOffset === 0 &&
    bytes.byteLength === bytes.buffer.byteLength
  ) {
    return bytes.buffer;
  }
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

/**
 * Computes lowercase 64-char SHA-256 hex digest using Web Crypto `crypto.subtle.digest`.
 */
export async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto subtle.digest is unavailable in this environment.');
  }
  const digest = await subtle.digest('SHA-256', toExactArrayBuffer(bytes));
  const hashBytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < hashBytes.length; i += 1) {
    hex += hashBytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function formatByteCount(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function resolveDetectedTypeLabel(
  signature: MagicSignatureMatch,
  zipSummary: ZipInspectionSummary | null
): string {
  if (signature.kind !== 'zip' || !zipSummary) {
    return signature.label;
  }
  if (zipSummary.isApkLike) {
    return 'Android Package (APK / ZIP Archive)';
  }
  if (zipSummary.isOfficeContainer) {
    return 'Office Open XML Document (DOCX/XLSX/PPTX)';
  }
  if (zipSummary.isJarContainer) {
    return 'Java Archive (JAR / ZIP)';
  }
  return 'ZIP Archive (PK Container)';
}

function evaluateExtensionMismatch(
  reportedExtension: string,
  signature: MagicSignatureMatch,
  zipSummary: ZipInspectionSummary | null
): boolean {
  if (!reportedExtension || signature.kind === 'empty' || signature.kind === 'unknown') {
    return false;
  }

  if (zipSummary?.isApkLike && reportedExtension !== '.apk') {
    return true;
  }

  if (signature.kind === 'zip') {
    if (OFFICE_ZIP_EXTENSIONS.has(reportedExtension)) {
      return Boolean(zipSummary && !zipSummary.isOfficeContainer && zipSummary.entryNames.length > 0);
    }
    return !EXPECTED_EXTENSIONS_BY_FORMAT.zip.has(reportedExtension);
  }

  const allowed = EXPECTED_EXTENSIONS_BY_FORMAT[signature.kind];
  if (allowed.size === 0) return false;
  return !allowed.has(reportedExtension);
}

/**
 * Inspects a local file buffer (Uint8Array or ArrayBuffer) 100% locally inside the browser.
 */
export async function inspectFileBuffer(
  input: Uint8Array | ArrayBuffer,
  fileName: string,
  options?: {
    totalSizeBytes?: number;
    oversizedNotice?: string;
    precomputedZipSummary?: ZipInspectionSummary | null;
  }
): Promise<FileXrayResult> {
  const startMs = performance.now();
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const baseName = getBaseFileName(fileName) || 'unnamed_file';
  const reportedExtension = extractReportedExtension(baseName);
  const totalSizeBytes = options?.totalSizeBytes ?? bytes.byteLength;
  const isOversizedBuffer =
    Boolean(options?.oversizedNotice) || bytes.byteLength > MAX_LOCAL_INSPECT_BYTES;

  const sizeCapNotice =
    options?.oversizedNotice ??
    (bytes.byteLength > MAX_LOCAL_INSPECT_BYTES
      ? `File (${formatByteCount(totalSizeBytes)}) exceeds the ${formatByteCount(MAX_LOCAL_INSPECT_BYTES)} browser deep-scan cap. Magic-byte header and filename checks ran locally; full ZIP entry enumeration and SHA-256 hashing were skipped to protect memory.`
      : undefined);

  const sha256 = isOversizedBuffer ? '' : await computeSha256Hex(bytes);
  const signature = sniffMagicSignature(bytes);
  const magicHex = toHexPreview(bytes);

  const doubleExt = detectDoubleExtension(baseName);
  const isDoubleExtension = doubleExt.isDoubleExtension;

  const zipSummary =
    options?.precomputedZipSummary !== undefined
      ? options.precomputedZipSummary
      : signature.kind === 'zip' && !isOversizedBuffer
        ? inspectZipContainer(bytes)
        : null;

  const manifestScan =
    zipSummary?.manifestEntry && !isOversizedBuffer
      ? await extractAndScanApkManifest(bytes, zipSummary.manifestEntry)
      : null;

  const hasArchiveLimitation =
    Boolean(zipSummary?.truncatedOrMalformed) || Boolean(manifestScan?.truncatedOrLimited);
  const inspectionLimited = isOversizedBuffer || hasArchiveLimitation;
  const inspectionLimitReason =
    [sizeCapNotice, zipSummary?.limitReason, manifestScan?.limitReason].filter(Boolean).join(' ') ||
    undefined;

  const apkMarkersFound = zipSummary?.apkMarkersFound ?? [];
  const isApkLike = Boolean(zipSummary?.isApkLike) || reportedExtension === '.apk';
  const isExtensionMismatch = evaluateExtensionMismatch(
    reportedExtension,
    signature,
    zipSummary
  );
  const detectedType = resolveDetectedTypeLabel(signature, zipSummary);

  const flags: FileXrayFlag[] = [];
  let riskScore = 0;

  // 1. Filename BiDi / Invisible Character Spoofing
  const fileNameAnomalies = inspectCharAnomalies(baseName);
  if (fileNameAnomalies.length > 0) {
    riskScore += 40;
    flags.push({
      id: 'FILENAME_UNICODE_SPOOF',
      severity: 'critical',
      title: 'Filename Unicode / BiDi Spoofing Detected',
      detail: `Contains ${fileNameAnomalies.length} adversarial code point(s) (${fileNameAnomalies.map((a) => a.codePoint).join(', ')}) used to reverse or disguise true file extensions.`,
    });
  }

  // 2. Double-Extension Masquerading (.pdf.apk, .jpg.apk, .pdf.exe)
  if (isDoubleExtension) {
    riskScore += 45;
    flags.push({
      id: 'DOUBLE_EXTENSION_MASQUERADE',
      severity: 'critical',
      title: `Double-Extension Trap (${doubleExt.decoyExt} → ${doubleExt.finalExt})`,
      detail: `Filename "${baseName}" uses a trusted decoy extension (${doubleExt.decoyExt}) before an executable or sideload package extension (${doubleExt.finalExt}) — a classic Indian RTO e-Challan, wedding invite, and KYC phishing lure.`,
    });
  }

  // 3. Magic-Byte Extension Mismatch
  if (isExtensionMismatch) {
    const disguisedPayload =
      signature.kind === 'pe' ||
      signature.kind === 'elf' ||
      Boolean(zipSummary?.isApkLike) ||
      (signature.kind === 'zip' && DOCUMENT_OR_MEDIA_EXTENSIONS.has(reportedExtension));

    const pts = disguisedPayload ? 50 : 30;
    riskScore += pts;
    flags.push({
      id: 'MAGIC_EXTENSION_MISMATCH',
      severity: disguisedPayload ? 'critical' : 'suspicious',
      title: `Format Mismatch: Claims ${reportedExtension} but Header Is ${detectedType}`,
      detail: `Leading magic bytes (${magicHex || 'none'}) reveal "${detectedType}" even though the filename claims "${reportedExtension}". Attackers rename APKs or executables as documents/images to trick victims.`,
    });
  }

  // 4. Android APK Internals or Sideloaded APK
  if (zipSummary?.isApkLike) {
    riskScore += 45;
    flags.push({
      id: 'ANDROID_APK_INTERNALS',
      severity: 'critical',
      title: 'Android APK Executable Package Detected',
      detail: `ZIP Central Directory exposes Android runtime markers (${apkMarkersFound.slice(0, 5).join(', ')}). Sideloaded APKs outside Google Play can request SMS/Accessibility permissions to intercept banking OTPs.`,
    });
  } else if (reportedExtension === '.apk') {
    riskScore += 35;
    flags.push({
      id: 'SIDELOAD_APK_EXTENSION',
      severity: 'suspicious',
      title: 'Android Application Package (.apk) Extension',
      detail:
        'Sideloaded .apk files distributed over WhatsApp or SMS are the primary delivery vector for Indian banking trojans (fake RTO e-Challan, PM Kisan, and bank KYC apps).',
    });
  }

  // 4b. Static AndroidManifest.xml High-Risk Permissions
  if (manifestScan && manifestScan.permissions.length > 0) {
    const hasCriticalPerm = manifestScan.permissions.some((p) => p.critical);
    const permPts = Math.min(35, manifestScan.permissions.length * 10);
    riskScore += permPts;
    const formattedPerms = manifestScan.permissions
      .map((p) => `${p.permission.replace('android.permission.', '')} (${p.risk})`)
      .join('; ');
    flags.push({
      id: 'APK_HIGH_RISK_PERMISSIONS',
      severity: hasCriticalPerm ? 'critical' : 'suspicious',
      title: `High-Risk APK Permissions in Manifest (${manifestScan.permissions.length})`,
      detail: `Static AndroidManifest.xml string scan found: ${formattedPerms}. Note: static string extraction is not dynamic sandboxing.`,
    });
  }

  if (manifestScan?.truncatedOrLimited) {
    flags.push({
      id: 'APK_MANIFEST_SCAN_LIMITED',
      severity: riskScore >= 25 ? 'suspicious' : 'caution',
      title: 'AndroidManifest.xml Scan Bounded (512 KB Safety Cap)',
      detail:
        manifestScan.limitReason ??
        'AndroidManifest.xml decompression exceeded local safety bounds and was halted cleanly.',
    });
    if (riskScore < 25) {
      riskScore = 25;
    }
  }

  // 5. Native Binary Executable (Windows PE / ELF)
  if (signature.kind === 'pe' || signature.kind === 'elf') {
    riskScore += 45;
    flags.push({
      id: 'NATIVE_EXECUTABLE_BINARY',
      severity: 'critical',
      title: `${detectedType} Header (${magicHex.slice(0, 5)})`,
      detail:
        'Contains executable machine-code headers capable of running programs directly on a desktop or Linux/Android host. Never open executables received via email, WhatsApp, or SMS.',
    });
  }

  // 6. Nested Executables Inside ZIP Archive
  if (zipSummary && zipSummary.nestedExecutables.length > 0) {
    riskScore += 40;
    flags.push({
      id: 'ZIP_NESTED_EXECUTABLE',
      severity: 'critical',
      title: `Executable Payload Inside Archive (${zipSummary.nestedExecutables.length})`,
      detail: `Archive contains executable entries: ${zipSummary.nestedExecutables.slice(0, 4).join(', ')}. Extracting and launching archive contents bypasses browser download warnings.`,
    });
  }

  // 7. Embedded / Leading Script Headers
  if (signature.kind === 'script') {
    riskScore += 35;
    flags.push({
      id: 'SCRIPT_PAYLOAD_HEADER',
      severity: 'suspicious',
      title: `Active Script Header (${detectedType})`,
      detail:
        'Leading file bytes contain executable script directives (#!, <script>, or PowerShell commands).',
    });
  }

  // 8. Generic Archive Caution (only when not already flagged for APK/nested/mismatch)
  if (
    (signature.kind === 'zip' || signature.kind === 'rar' || signature.kind === 'sevenzip') &&
    !zipSummary?.isApkLike &&
    !zipSummary?.isOfficeContainer &&
    (zipSummary?.nestedExecutables.length ?? 0) === 0 &&
    !isExtensionMismatch
  ) {
    riskScore += 15;
    flags.push({
      id: 'ARCHIVE_CONTAINER_CAUTION',
      severity: 'caution',
      title: `Compressed Archive Container (${detectedType})`,
      detail:
        zipSummary && zipSummary.entryNames.length > 0
          ? `Inspected ${zipSummary.entryNames.length} archive entry name(s) locally with no executable extensions found. Verify sender identity before extracting.`
          : 'Compressed archive format detected; verify the sender before extracting contents.',
    });
  }

  // 9. Oversized or Truncated/Malformed Archive Advisory
  if (zipSummary?.truncatedOrMalformed) {
    flags.push({
      id: 'ZIP_TRUNCATED_OR_MALFORMED',
      severity: riskScore >= 25 ? 'suspicious' : 'caution',
      title: 'Archive Inspection Limited (Truncated or Malformed ZIP)',
      detail:
        zipSummary.limitReason ??
        'ZIP Central Directory could not be fully parsed locally; archive contents remain only partially inspected.',
    });
    if (riskScore < 25) {
      riskScore = 25;
    }
  }

  if (sizeCapNotice) {
    flags.push({
      id: 'LOCAL_SIZE_CAP_NOTICE',
      severity: riskScore >= 25 ? 'suspicious' : 'caution',
      title: 'Deep Archive Inspection Capped at 25 MB',
      detail: sizeCapNotice,
    });
    if (riskScore < 25) {
      riskScore = 25;
    }
  }

  const normalizedScore = Math.max(0, Math.min(100, Math.round(riskScore)));
  const level = classifyRiskLevel(normalizedScore);
  const vtFileUrl = sha256 ? buildVtFileUrl(sha256) : '';
  const latencyMs = Number((performance.now() - startMs).toFixed(3));

  return {
    fileName: baseName,
    sizeBytes: totalSizeBytes,
    reportedExtension,
    detectedType,
    magicHex,
    sha256,
    isDoubleExtension,
    isExtensionMismatch,
    isApkLike,
    apkMarkersFound,
    riskScore: normalizedScore,
    level,
    flags,
    latencyMs,
    vtFileUrl,
    sizeCapNotice,
    inspectionLimited,
    inspectionLimitReason,
  };
}

async function inspectOversizedZipViaTailSlice(file: File): Promise<ZipInspectionSummary> {
  const tailStart = Math.max(0, file.size - TAIL_EOCD_READ_LIMIT);
  const tailBytes = new Uint8Array(await file.slice(tailStart, file.size).arrayBuffer());
  const eocdLocalOffset = findEocdOffset(tailBytes);

  if (eocdLocalOffset < 0) {
    return summarizeZipEntries(
      [],
      true,
      'Tail EOCD signature missing within last 64 KB slice; archive entry list could not be read.'
    );
  }

  const entryCount = readUint16LE(tailBytes, eocdLocalOffset + 10);
  const cdSize = readUint32LE(tailBytes, eocdLocalOffset + 12);
  const cdOffset = readUint32LE(tailBytes, eocdLocalOffset + 16);

  if (entryCount === 0xffff || cdOffset === 0xffffffff || cdSize === 0xffffffff) {
    return summarizeZipEntries(
      [],
      true,
      'ZIP64 archive header detected; full entry enumeration is capped in local browser triage.'
    );
  }

  if (entryCount === 0) {
    return summarizeZipEntries(
      [],
      true,
      'ZIP End of Central Directory reports zero entries on an oversized archive; entry enumeration is incomplete.'
    );
  }

  if (cdSize > MAX_OVERSIZED_CD_BYTES || cdOffset + cdSize > file.size) {
    return summarizeZipEntries(
      [],
      true,
      'ZIP Central Directory exceeds the 4 MB bounded slice limit or extends past EOF.'
    );
  }

  if (cdOffset >= tailStart && cdOffset + cdSize <= file.size) {
    const details = parseCentralDirectoryEntries(
      tailBytes,
      cdOffset - tailStart,
      cdSize,
      entryCount
    );
    return summarizeZipEntries(
      details.entryNames,
      details.truncatedOrMalformed,
      details.limitReason
    );
  }

  const cdBytes = new Uint8Array(await file.slice(cdOffset, cdOffset + cdSize).arrayBuffer());
  const details = parseCentralDirectoryEntries(cdBytes, 0, cdBytes.byteLength, entryCount);
  return summarizeZipEntries(
    details.entryNames,
    details.truncatedOrMalformed,
    details.limitReason
  );
}

/**
 * Inspects a browser `File` object completely offline, enforcing a 25 MB safe read cap
 * while still checking leading magic bytes + tail ZIP EOCD via `file.slice()`.
 */
export async function inspectFile(file: File): Promise<FileXrayResult> {
  if (file.size > MAX_LOCAL_INSPECT_BYTES) {
    const headBuffer = await file.slice(0, HEADER_READ_LIMIT_OVERSIZED).arrayBuffer();
    const headBytes = new Uint8Array(headBuffer);
    const headSignature = sniffMagicSignature(headBytes);
    const precomputedZipSummary =
      headSignature.kind === 'zip' ? await inspectOversizedZipViaTailSlice(file) : null;

    const tailNote =
      precomputedZipSummary && precomputedZipSummary.entryNames.length > 0
        ? ` and tail EOCD Central Directory slice parsed ${precomputedZipSummary.entryNames.length} entry name(s) via file.slice()`
        : '';

    return inspectFileBuffer(headBytes, file.name, {
      totalSizeBytes: file.size,
      precomputedZipSummary,
      oversizedNotice: `File (${formatByteCount(file.size)}) exceeds the ${formatByteCount(MAX_LOCAL_INSPECT_BYTES)} local deep-scan cap. Leading magic bytes (${formatByteCount(headBytes.byteLength)} slice)${tailNote} ran locally; full payload SHA-256 hashing was skipped to keep browser memory safe.`,
    });
  }

  const buffer = await file.arrayBuffer();
  return inspectFileBuffer(buffer, file.name, { totalSizeBytes: file.size });
}

function writeUint16LE(view: DataView, offset: number, value: number): void {
  view.setUint16(offset, value & 0xffff, true);
}

function writeUint32LE(view: DataView, offset: number, value: number): void {
  view.setUint32(offset, value >>> 0, true);
}

/**
 * Builds a tiny, completely harmless spec-compliant synthetic ZIP archive in memory
 * containing only benign placeholder bytes and the requested entry names.
 */
export function buildSyntheticZipBuffer(
  entries: Array<{ name: string; content?: string }>
): Uint8Array {
  const encoder = new TextEncoder();

  interface BuiltEntry {
    nameBytes: Uint8Array;
    dataBytes: Uint8Array;
    localHeaderOffset: number;
  }

  const builtEntries: BuiltEntry[] = [];
  let localAreaSize = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const dataBytes = encoder.encode(
      entry.content ?? `KavachLens harmless synthetic entry: ${entry.name}`
    );
    builtEntries.push({
      nameBytes,
      dataBytes,
      localHeaderOffset: localAreaSize,
    });
    localAreaSize += 30 + nameBytes.length + dataBytes.length;
  }

  let cdAreaSize = 0;
  for (const entry of builtEntries) {
    cdAreaSize += 46 + entry.nameBytes.length;
  }

  const totalSize = localAreaSize + cdAreaSize + 22;
  const output = new Uint8Array(totalSize);
  const view = new DataView(output.buffer);

  // Local File Headers + Data
  for (const entry of builtEntries) {
    const o = entry.localHeaderOffset;
    writeUint32LE(view, o, 0x04034b50); // PK\x03\x04
    writeUint16LE(view, o + 4, 20); // Version needed
    writeUint16LE(view, o + 6, 0x0800); // UTF-8 filename flag
    writeUint16LE(view, o + 8, 0); // Store (no compression)
    writeUint16LE(view, o + 10, 0);
    writeUint16LE(view, o + 12, 0);
    writeUint32LE(view, o + 14, 0); // Placeholder CRC for harmless demo
    writeUint32LE(view, o + 18, entry.dataBytes.length);
    writeUint32LE(view, o + 22, entry.dataBytes.length);
    writeUint16LE(view, o + 26, entry.nameBytes.length);
    writeUint16LE(view, o + 28, 0);
    output.set(entry.nameBytes, o + 30);
    output.set(entry.dataBytes, o + 30 + entry.nameBytes.length);
  }

  // Central Directory File Headers
  let cdCursor = localAreaSize;
  for (const entry of builtEntries) {
    writeUint32LE(view, cdCursor, 0x02014b50); // PK\x01\x02
    writeUint16LE(view, cdCursor + 4, 20);
    writeUint16LE(view, cdCursor + 6, 20);
    writeUint16LE(view, cdCursor + 8, 0x0800);
    writeUint16LE(view, cdCursor + 10, 0);
    writeUint16LE(view, cdCursor + 12, 0);
    writeUint16LE(view, cdCursor + 14, 0);
    writeUint32LE(view, cdCursor + 16, 0);
    writeUint32LE(view, cdCursor + 20, entry.dataBytes.length);
    writeUint32LE(view, cdCursor + 24, entry.dataBytes.length);
    writeUint16LE(view, cdCursor + 28, entry.nameBytes.length);
    writeUint16LE(view, cdCursor + 30, 0);
    writeUint16LE(view, cdCursor + 32, 0);
    writeUint16LE(view, cdCursor + 34, 0);
    writeUint16LE(view, cdCursor + 36, 0);
    writeUint32LE(view, cdCursor + 38, 0);
    writeUint32LE(view, cdCursor + 42, entry.localHeaderOffset);
    output.set(entry.nameBytes, cdCursor + 46);
    cdCursor += 46 + entry.nameBytes.length;
  }

  // End of Central Directory (PK\x05\x06)
  writeUint32LE(view, cdCursor, 0x06054b50);
  writeUint16LE(view, cdCursor + 4, 0);
  writeUint16LE(view, cdCursor + 6, 0);
  writeUint16LE(view, cdCursor + 8, builtEntries.length);
  writeUint16LE(view, cdCursor + 10, builtEntries.length);
  writeUint32LE(view, cdCursor + 12, cdAreaSize);
  writeUint32LE(view, cdCursor + 16, localAreaSize);
  writeUint16LE(view, cdCursor + 20, 0);

  return output;
}

/**
 * Generates harmless synthetic in-memory sample files for instant File & APK X-Ray testing.
 */
export function createDemoFileSample(kind: DemoFileSampleKind): DemoFileSample {
  const encoder = new TextEncoder();

  if (kind === 'fake-apk') {
    const syntheticManifest = [
      '<manifest package="in.fake.echallan.demo">',
      '  <uses-permission android:name="android.permission.RECEIVE_SMS" />',
      '  <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />',
      '  <!-- SYNTHETIC HARMLESS DEMO MANIFEST PLACEHOLDER -->',
      '</manifest>',
    ].join('\n');
    return {
      kind,
      fileName: 'RTO_EChallan_Notice.pdf.apk',
      mimeType: 'application/vnd.android.package-archive',
      bytes: buildSyntheticZipBuffer([
        { name: 'AndroidManifest.xml', content: syntheticManifest },
        { name: 'classes.dex', content: 'SYNTHETIC_HARMLESS_DEX_PLACEHOLDER' },
        { name: 'resources.arsc', content: 'SYNTHETIC_HARMLESS_RESOURCES_PLACEHOLDER' },
        { name: 'META-INF/CERT.RSA', content: 'SYNTHETIC_HARMLESS_CERT_PLACEHOLDER' },
      ]),
    };
  }

  if (kind === 'fake-pdf-exe') {
    const header = new Uint8Array([0x4d, 0x5a, 0x90, 0x00]); // MZ header
    const note = encoder.encode(
      ' KavachLens harmless synthetic PE header demo - non-executable simulation.'
    );
    const combined = new Uint8Array(header.length + note.length);
    combined.set(header, 0);
    combined.set(note, header.length);
    return {
      kind,
      fileName: 'Bank_Statement_2026.pdf.exe',
      mimeType: 'application/octet-stream',
      bytes: combined,
    };
  }

  const pdfBody =
    '%PDF-1.4\n% KavachLens harmless synthetic verified receipt\n1 0 obj << /Type /Catalog >> endobj\n%%EOF\n';
  return {
    kind: 'legit-pdf',
    fileName: 'Sample_Verified_Receipt.pdf',
    mimeType: 'application/pdf',
    bytes: encoder.encode(pdfBody),
  };
}

/**
 * Returns an idle `AnalysisResult` placeholder when File / APK X-Ray mode is active without a file.
 */
export function createIdleFileAnalysis(): AnalysisResult {
  return {
    score: 0,
    level: 'safe',
    latencyMs: 0,
    matchedRules: [],
    highlights: [],
    urls: [],
    charAnomalies: [],
    safeSignals: [],
    attackPath: [
      {
        id: 'lure-channel',
        step: 1,
        title: 'Lure & Channel',
        description: 'Awaiting local file or APK buffer to inspect filename masquerading.',
        status: 'clear',
        matchedRules: [],
      },
      {
        id: 'deception-layer',
        step: 2,
        title: 'Deception Layer',
        description: 'Checking magic-byte signature alignment and BiDi filename spoofing.',
        status: 'clear',
        matchedRules: [],
      },
      {
        id: 'delivery-vector',
        step: 3,
        title: 'Delivery Vector',
        description: 'Inspecting container structure and ZIP Central Directory entries.',
        status: 'clear',
        matchedRules: [],
      },
      {
        id: 'payload-action',
        step: 4,
        title: 'Payload / Action',
        description: 'Detecting Android APK internals, PE/ELF headers, or nested executables.',
        status: 'clear',
        matchedRules: [],
      },
      {
        id: 'impact-defense',
        step: 5,
        title: 'Impact & Defense',
        description: 'Local file triage ready; drop a file or pick a synthetic specimen.',
        status: 'clear',
        matchedRules: [],
      },
    ],
    summary: 'Drop a local file or select a synthetic specimen in File / APK X-Ray to inspect it locally.',
    inspectionLimited: false,
  };
}

/**
 * Maps an offline `FileXrayResult` into an `AnalysisResult` so Tab 2 (3D Attack Path)
 * and Tab 4 (India Action Kit) reflect file scans synchronously without stale message data.
 */
export function mapFileResultToAnalysis(fileResult: FileXrayResult): AnalysisResult {
  const hasFlag = (ids: string[]) => fileResult.flags.some((f) => ids.includes(f.id));
  const collectIds = (ids: string[]) =>
    fileResult.flags.filter((f) => ids.includes(f.id)).map((f) => f.id);

  const stage1Rules = collectIds([
    'DOUBLE_EXTENSION_MASQUERADE',
    'FILENAME_UNICODE_SPOOF',
    'SIDELOAD_APK_EXTENSION',
    'SCRIPT_PAYLOAD_HEADER',
  ]);
  const stage1Status: AttackStageStatus =
    fileResult.isDoubleExtension || hasFlag(['FILENAME_UNICODE_SPOOF'])
      ? 'critical'
      : stage1Rules.length > 0
        ? 'triggered'
        : 'clear';

  const stage2Rules = collectIds([
    'MAGIC_EXTENSION_MISMATCH',
    'DOUBLE_EXTENSION_MASQUERADE',
    'FILENAME_UNICODE_SPOOF',
  ]);
  const stage2Status: AttackStageStatus =
    fileResult.isExtensionMismatch || fileResult.isDoubleExtension || hasFlag(['FILENAME_UNICODE_SPOOF'])
      ? 'critical'
      : 'clear';

  const stage3Rules = collectIds([
    'ANDROID_APK_INTERNALS',
    'SIDELOAD_APK_EXTENSION',
    'NATIVE_EXECUTABLE_BINARY',
    'ZIP_NESTED_EXECUTABLE',
    'ARCHIVE_CONTAINER_CAUTION',
    'SCRIPT_PAYLOAD_HEADER',
    'ZIP_TRUNCATED_OR_MALFORMED',
    'LOCAL_SIZE_CAP_NOTICE',
  ]);
  const stage3Status: AttackStageStatus =
    hasFlag(['ANDROID_APK_INTERNALS', 'NATIVE_EXECUTABLE_BINARY', 'ZIP_NESTED_EXECUTABLE'])
      ? 'critical'
      : stage3Rules.length > 0
        ? 'triggered'
        : 'clear';

  const stage4Rules = collectIds([
    'ANDROID_APK_INTERNALS',
    'APK_HIGH_RISK_PERMISSIONS',
    'NATIVE_EXECUTABLE_BINARY',
    'ZIP_NESTED_EXECUTABLE',
    'SCRIPT_PAYLOAD_HEADER',
    'SIDELOAD_APK_EXTENSION',
  ]);
  const stage4Status: AttackStageStatus =
    hasFlag(['ANDROID_APK_INTERNALS', 'APK_HIGH_RISK_PERMISSIONS', 'NATIVE_EXECUTABLE_BINARY', 'ZIP_NESTED_EXECUTABLE'])
      ? 'critical'
      : stage4Rules.length > 0
        ? 'triggered'
        : 'clear';

  const stage5Rules = fileResult.flags.map((f) => f.id);
  const stage5Status: AttackStageStatus =
    fileResult.riskScore >= 75
      ? 'critical'
      : fileResult.riskScore >= 25 || fileResult.inspectionLimited
        ? 'triggered'
        : 'clear';

  const attackPath: AttackStage[] = [
    {
      id: 'lure-channel',
      step: 1,
      title: 'Lure & Channel',
      description:
        stage1Rules.length > 0
          ? `Filename "${fileResult.fileName}" exhibits masquerading, BiDi override, or sideload naming lure.`
          : `Filename "${fileResult.fileName}" shows no double-extension or filename Unicode lure.`,
      status: stage1Status,
      matchedRules: stage1Rules,
    },
    {
      id: 'deception-layer',
      step: 2,
      title: 'Deception Layer',
      description:
        stage2Rules.length > 0
          ? `Extension (${fileResult.reportedExtension || 'none'}) conflicts with detected ${fileResult.detectedType} signature.`
          : `Header magic bytes align with claimed extension (${fileResult.reportedExtension || fileResult.detectedType}).`,
      status: stage2Status,
      matchedRules: stage2Rules,
    },
    {
      id: 'delivery-vector',
      step: 3,
      title: 'Delivery Vector',
      description: hasFlag(['ZIP_TRUNCATED_OR_MALFORMED'])
        ? `Detected ${fileResult.detectedType} container with truncated or malformed archive headers${fileResult.apkMarkersFound.length > 0 ? ` (${fileResult.apkMarkersFound.slice(0, 3).join(', ')})` : ''}.`
        : stage3Rules.length > 0
          ? `Detected ${fileResult.detectedType} delivery container${fileResult.apkMarkersFound.length > 0 ? ` (${fileResult.apkMarkersFound.slice(0, 3).join(', ')})` : ''}.`
          : `Standard non-executable container (${fileResult.detectedType}) with no archive execution markers.`,
      status: stage3Status,
      matchedRules: stage3Rules,
    },
    {
      id: 'payload-action',
      step: 4,
      title: 'Payload / Action',
      description:
        stage4Rules.length > 0
          ? 'Executable runtime payload capable of Android OTP interception, native code execution, or script execution.'
          : 'No Android DEX/manifest, native PE/ELF binary, or nested archive executables found locally.',
      status: stage4Status,
      matchedRules: stage4Rules,
    },
    {
      id: 'impact-defense',
      step: 5,
      title: 'Impact & Defense',
      description: fileResult.inspectionLimited
        ? fileResult.inspectionLimitReason ??
          'Inspection reached a local safety or archive parsing limit; do not assume the file is clean.'
        : stage5Status === 'critical'
          ? 'High-risk file payload flagged locally before execution; do not install or open.'
          : stage5Status === 'triggered'
            ? 'Low-confidence file signals observed; verify sender authenticity before opening.'
            : 'No known file anomalies matched local signatures; verify sender via official channels.',
      status: stage5Status,
      matchedRules: stage5Rules,
    },
  ];

  const matchedRules: MatchedRule[] = fileResult.flags.map((flag) => ({
    ruleId: flag.id,
    name: flag.title,
    category: flag.id.includes('APK') || flag.id.includes('EXECUTABLE') ? 'remote_access' : 'obfuscation',
    weight: flag.severity === 'critical' ? 45 : flag.severity === 'suspicious' ? 30 : 15,
    scoreContribution: flag.severity === 'critical' ? 45 : flag.severity === 'suspicious' ? 30 : 15,
    matchedText: [fileResult.fileName],
    reason: flag.detail,
    indianContext:
      'Indian fraudsters circulate disguised .pdf.apk and .pdf.exe attachments on WhatsApp under fake RTO e-Challan, KYC, and wedding-invite lures.',
  }));

  const summary = fileResult.inspectionLimited
    ? `Inspection limited (${fileResult.riskScore}/100) for "${fileResult.fileName}": ${fileResult.inspectionLimitReason ?? 'local inspection limit reached'}`
    : fileResult.flags.length > 0
      ? `File X-Ray (${fileResult.riskScore}/100) flagged ${fileResult.flags.length} indicator(s) on "${fileResult.fileName}" (${fileResult.detectedType}).`
      : `No known file anomalies (${fileResult.riskScore}/100) for "${fileResult.fileName}" (${fileResult.detectedType}). Local header triage only.`;

  return {
    score: fileResult.riskScore,
    level: fileResult.level,
    latencyMs: fileResult.latencyMs,
    matchedRules,
    highlights: [],
    urls: [],
    charAnomalies: [],
    safeSignals: [],
    attackPath,
    summary,
    inspectionLimited: fileResult.inspectionLimited,
    inspectionLimitReason: fileResult.inspectionLimitReason,
  };
}
