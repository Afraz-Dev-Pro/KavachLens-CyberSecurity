import { describe, expect, it, vi } from 'vitest';
import {
  MAX_LOCAL_INSPECT_BYTES,
  VT_UPLOAD_HOME_URL,
  buildSyntheticZipBuffer,
  buildVtDomainUrl,
  buildVtFileUrl,
  buildVtIpUrl,
  buildVtUrlReport,
  computeSha256Hex,
  createDemoFileSample,
  inspectFile,
  inspectFileBuffer,
  mapFileResultToAnalysis,
  normalizeUrlForVt,
  parseZipEntryNames,
} from '../index';

describe('Offline File & APK X-Ray Engine and VirusTotal Link Builders', () => {
  it('computes accurate lowercase 64-char SHA-256 hex digest for a known buffer', async () => {
    const abcBytes = new TextEncoder().encode('abc');
    const digest = await computeSha256Hex(abcBytes);
    // NIST SHA-256("abc") test vector
    expect(digest).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
    expect(digest).toMatch(/^[0-9a-f]{64}$/);
  });

  it('detects double-extension traps such as RTO_EChallan.pdf.apk', async () => {
    const sample = createDemoFileSample('fake-apk');
    const result = await inspectFileBuffer(sample.bytes, 'RTO_EChallan.pdf.apk');

    expect(result.fileName).toBe('RTO_EChallan.pdf.apk');
    expect(result.reportedExtension).toBe('.apk');
    expect(result.isDoubleExtension).toBe(true);
    expect(result.isApkLike).toBe(true);
    expect(result.riskScore).toBeGreaterThanOrEqual(75);
    expect(result.level).toBe('critical');
    expect(result.flags.some((f) => f.id === 'DOUBLE_EXTENSION_MASQUERADE')).toBe(true);
    expect(result.vtFileUrl).toBe(buildVtFileUrl(result.sha256));
  });

  it('detects magic-byte mismatch when MZ executable bytes masquerade as .pdf', async () => {
    const mzPayload = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
    const result = await inspectFileBuffer(mzPayload, 'KYC_Update.pdf');

    expect(result.reportedExtension).toBe('.pdf');
    expect(result.magicHex.startsWith('4D 5A')).toBe(true);
    expect(result.isExtensionMismatch).toBe(true);
    expect(result.riskScore).toBeGreaterThanOrEqual(75);
    expect(result.level).toBe('critical');
    expect(result.flags.some((f) => f.id === 'MAGIC_EXTENSION_MISMATCH')).toBe(true);
    expect(result.flags.some((f) => f.id === 'NATIVE_EXECUTABLE_BINARY')).toBe(true);
  });

  it('flags synthetic .pdf.exe double-extension PE header demo as critical', async () => {
    const sample = createDemoFileSample('fake-pdf-exe');
    const result = await inspectFileBuffer(sample.bytes, sample.fileName);

    expect(result.fileName).toBe('Bank_Statement_2026.pdf.exe');
    expect(result.isDoubleExtension).toBe(true);
    expect(result.magicHex.startsWith('4D 5A')).toBe(true);
    expect(result.riskScore).toBeGreaterThanOrEqual(75);
    expect(result.level).toBe('critical');
  });

  it('parses synthetic ZIP/APK Central Directory for AndroidManifest.xml and classes.dex even if disguised as .pdf', async () => {
    const zipBytes = buildSyntheticZipBuffer([
      { name: 'AndroidManifest.xml', content: 'manifest-stub' },
      { name: 'classes.dex', content: 'dex-stub' },
      { name: 'META-INF/CERT.SF', content: 'sig-stub' },
      { name: 'resources.arsc', content: 'res-stub' },
    ]);

    const parsedNames = parseZipEntryNames(zipBytes);
    expect(parsedNames).toContain('AndroidManifest.xml');
    expect(parsedNames).toContain('classes.dex');
    expect(parsedNames).toContain('META-INF/CERT.SF');

    const disguisedResult = await inspectFileBuffer(zipBytes, 'Wedding_Invite.pdf');
    expect(disguisedResult.isApkLike).toBe(true);
    expect(disguisedResult.isExtensionMismatch).toBe(true);
    expect(disguisedResult.apkMarkersFound).toContain('AndroidManifest.xml');
    expect(disguisedResult.apkMarkersFound).toContain('classes.dex');
    expect(disguisedResult.riskScore).toBeGreaterThanOrEqual(75);
    expect(disguisedResult.level).toBe('critical');
  });

  it('constructs unpadded base64url VirusTotal URL reports without =, +, or / inside the identifier', () => {
    // URL chosen to exercise UTF-8 bytes, base64 '+' / '/' equivalents, and padding removal
    const testUrl = 'https://sbi.verify-kyc.xyz/login?ref=a+b/c&note=₹500';
    const reportUrl = buildVtUrlReport(testUrl);

    expect(reportUrl.startsWith('https://www.virustotal.com/gui/url/')).toBe(true);
    expect(reportUrl.endsWith('/details')).toBe(true);

    const id = reportUrl
      .replace('https://www.virustotal.com/gui/url/', '')
      .replace(/\/details$/, '');
    expect(id.length).toBeGreaterThan(0);
    expect(id).not.toContain('=');
    expect(id).not.toContain('+');
    expect(id).not.toContain('/');
    expect(id).toMatch(/^[A-Za-z0-9_-]+$/);

    expect(buildVtDomainUrl('Verify-KYC.xyz.')).toBe(
      'https://www.virustotal.com/gui/domain/verify-kyc.xyz/details'
    );
    expect(buildVtIpUrl('198.51.100.42')).toBe(
      'https://www.virustotal.com/gui/ip-address/198.51.100.42'
    );
    expect(normalizeUrlForVt('hxxps://hdfc.secure-kyc[.]xyz/verify')).toBe(
      'https://hdfc.secure-kyc.xyz/verify'
    );
    expect(VT_UPLOAD_HOME_URL).toBe('https://www.virustotal.com/gui/home/upload');
  });

  it('scores clean synthetic PDF receipt as safe with zero flags', async () => {
    const sample = createDemoFileSample('legit-pdf');
    const result = await inspectFileBuffer(sample.bytes, sample.fileName);

    expect(result.fileName).toBe('Sample_Verified_Receipt.pdf');
    expect(result.reportedExtension).toBe('.pdf');
    expect(result.magicHex.startsWith('25 50 44 46')).toBe(true);
    expect(result.isDoubleExtension).toBe(false);
    expect(result.isExtensionMismatch).toBe(false);
    expect(result.isApkLike).toBe(false);
    expect(result.riskScore).toBe(0);
    expect(result.level).toBe('safe');
    expect(result.flags).toHaveLength(0);
    expect(result.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('makes zero fetch() or XMLHttpRequest calls during file and APK inspection', async () => {
    const fetchSpy = vi.fn();
    const xhrSpy = vi.fn();
    const globalRecord = globalThis as unknown as Record<string, unknown>;
    const originalFetch = globalThis.fetch;
    const originalXhr = globalRecord.XMLHttpRequest;

    globalThis.fetch = fetchSpy as unknown as typeof fetch;
    globalRecord.XMLHttpRequest = xhrSpy;

    try {
      const fakeApk = createDemoFileSample('fake-apk');
      const fakeExe = createDemoFileSample('fake-pdf-exe');
      const cleanPdf = createDemoFileSample('legit-pdf');

      await inspectFileBuffer(fakeApk.bytes, fakeApk.fileName);
      await inspectFileBuffer(fakeExe.bytes, fakeExe.fileName);
      await inspectFileBuffer(cleanPdf.bytes, cleanPdf.fileName);

      expect(fetchSpy).not.toHaveBeenCalled();
      expect(xhrSpy).not.toHaveBeenCalled();
    } finally {
      globalThis.fetch = originalFetch;
      if (originalXhr === undefined) {
        delete globalRecord.XMLHttpRequest;
      } else {
        globalRecord.XMLHttpRequest = originalXhr;
      }
    }
  });

  it('maps FileXrayResult to 5-stage AnalysisResult and marks oversized scans as inspectionLimited', async () => {
    const fakeApk = createDemoFileSample('fake-apk');
    const apkReport = await inspectFileBuffer(fakeApk.bytes, fakeApk.fileName);
    const mapped = mapFileResultToAnalysis(apkReport);

    expect(mapped.score).toBe(apkReport.riskScore);
    expect(mapped.level).toBe('critical');
    expect(mapped.attackPath).toHaveLength(5);
    expect(mapped.attackPath[0].status).toBe('critical');
    expect(mapped.attackPath[3].status).toBe('critical');
    expect(mapped.attackPath[4].status).toBe('critical');

    const pdfHead = new TextEncoder().encode('%PDF-1.4\n1 0 obj <<>> endobj\n');
    const limited = await inspectFileBuffer(pdfHead, 'Large_Statement.pdf', {
      totalSizeBytes: MAX_LOCAL_INSPECT_BYTES + 1024,
      oversizedNotice: 'Exceeded 25 MB local cap; header-only inspection executed.',
    });
    expect(limited.inspectionLimited).toBe(true);
    expect(limited.riskScore).toBeGreaterThanOrEqual(25);
    expect(limited.level).not.toBe('safe');
  });

  it('inspects oversized >25 MB APK tail EOCD via file.slice() and flags truncated ZIPs as inspectionLimited', async () => {
    const zipApk = buildSyntheticZipBuffer([
      { name: 'AndroidManifest.xml', content: 'manifest-stub' },
      { name: 'classes.dex', content: 'dex-stub' },
    ]);
    const oversizedSize = MAX_LOCAL_INSPECT_BYTES + 128 * 1024;
    const fakeFile = {
      name: 'Oversized_Challan.pdf.apk',
      size: oversizedSize,
      slice: (start = 0, end = oversizedSize) => {
        const clampedStart = Math.max(0, start);
        const clampedEnd = Math.min(oversizedSize, end);
        const out = new Uint8Array(Math.max(0, clampedEnd - clampedStart));
        const tailStart = oversizedSize - zipApk.byteLength;
        for (let pos = clampedStart; pos < clampedEnd; pos += 1) {
          if (pos < 30 && pos < zipApk.byteLength) {
            out[pos - clampedStart] = zipApk[pos];
          } else if (pos >= tailStart) {
            const idx = pos - tailStart;
            if (idx >= zipApk.byteLength - 6 && idx < zipApk.byteLength - 2) {
              const view = new DataView(zipApk.buffer, zipApk.byteOffset, zipApk.byteLength);
              const originalCdOffset = view.getUint32(zipApk.byteLength - 6, true);
              const shifted = originalCdOffset + tailStart;
              out[pos - clampedStart] = (shifted >>> ((idx - (zipApk.byteLength - 6)) * 8)) & 0xff;
            } else {
              out[pos - clampedStart] = zipApk[idx];
            }
          }
        }
        return {
          arrayBuffer: async () => out.buffer,
        } as Blob;
      },
      arrayBuffer: async () => {
        throw new Error('Oversized file must use slice(), not full arrayBuffer()');
      },
    } as unknown as File;

    const oversizedReport = await inspectFile(fakeFile);
    expect(oversizedReport.inspectionLimited).toBe(true);
    expect(oversizedReport.sha256).toBe('');
    expect(oversizedReport.isApkLike).toBe(true);
    expect(oversizedReport.apkMarkersFound).toContain('AndroidManifest.xml');
    expect(oversizedReport.apkMarkersFound).toContain('classes.dex');
    expect(oversizedReport.riskScore).toBeGreaterThanOrEqual(75);

    const truncatedZip = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00]);
    const truncatedReport = await inspectFileBuffer(truncatedZip, 'Corrupt_Archive.zip');
    expect(truncatedReport.inspectionLimited).toBe(true);
    expect(truncatedReport.flags.some((f) => f.id === 'ZIP_TRUNCATED_OR_MALFORMED')).toBe(true);

    const mappedTruncated = mapFileResultToAnalysis(truncatedReport);
    const stage3 = mappedTruncated.attackPath.find((stage) => stage.id === 'delivery-vector');
    const stage5 = mappedTruncated.attackPath.find((stage) => stage.id === 'impact-defense');
    expect(stage3?.status).toBe('triggered');
    expect(stage3?.matchedRules).toContain('ZIP_TRUNCATED_OR_MALFORMED');
    expect(stage5?.description).not.toContain('SHA-256 hashing skipped');

    // Trailing forged 22-byte empty EOCD must not suppress LFH inspection of APK internals
    const fakeEmptyEocd = new Uint8Array(22);
    fakeEmptyEocd.set([0x50, 0x4b, 0x05, 0x06], 0);
    const forgedEocdApk = new Uint8Array(zipApk.length + fakeEmptyEocd.length);
    forgedEocdApk.set(zipApk, 0);
    forgedEocdApk.set(fakeEmptyEocd, zipApk.length);
    const forgedReport = await inspectFileBuffer(forgedEocdApk, 'Invoice.docx');
    expect(forgedReport.isApkLike).toBe(true);
    expect(forgedReport.apkMarkersFound).toContain('AndroidManifest.xml');
    expect(forgedReport.apkMarkersFound).toContain('classes.dex');
    expect(forgedReport.inspectionLimited).toBe(true);
    expect(forgedReport.flags.some((f) => f.id === 'ZIP_TRUNCATED_OR_MALFORMED')).toBe(true);
    expect(forgedReport.riskScore).toBeGreaterThanOrEqual(75);
  });

  async function deflateRawBytes(raw: Uint8Array): Promise<Uint8Array> {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(raw);
        controller.close();
      },
    }).pipeThrough(new CompressionStream('deflate-raw') as unknown as TransformStream<Uint8Array, Uint8Array>);
    const reader = stream.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        total += value.byteLength;
      }
    }
    const out = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      out.set(c, offset);
      offset += c.byteLength;
    }
    return out;
  }

  function buildCustomZip(
    entries: Array<{ name: string; method: number; compBytes: Uint8Array; uncompSize: number }>
  ): Uint8Array {
    const encoder = new TextEncoder();
    const built = entries.map((e) => ({
      nameBytes: encoder.encode(e.name),
      method: e.method,
      compBytes: e.compBytes,
      uncompSize: e.uncompSize,
      offset: 0,
    }));
    let localSize = 0;
    for (const b of built) {
      b.offset = localSize;
      localSize += 30 + b.nameBytes.length + b.compBytes.length;
    }
    let cdSize = 0;
    for (const b of built) {
      cdSize += 46 + b.nameBytes.length;
    }
    const out = new Uint8Array(localSize + cdSize + 22);
    const view = new DataView(out.buffer);
    for (const b of built) {
      const o = b.offset;
      view.setUint32(o, 0x04034b50, true);
      view.setUint16(o + 4, 20, true);
      view.setUint16(o + 8, b.method, true);
      view.setUint32(o + 18, b.compBytes.length, true);
      view.setUint32(o + 22, b.uncompSize, true);
      view.setUint16(o + 26, b.nameBytes.length, true);
      out.set(b.nameBytes, o + 30);
      out.set(b.compBytes, o + 30 + b.nameBytes.length);
    }
    let cursor = localSize;
    for (const b of built) {
      view.setUint32(cursor, 0x02014b50, true);
      view.setUint16(cursor + 4, 20, true);
      view.setUint16(cursor + 6, 20, true);
      view.setUint16(cursor + 10, b.method, true);
      view.setUint32(cursor + 20, b.compBytes.length, true);
      view.setUint32(cursor + 24, b.uncompSize, true);
      view.setUint16(cursor + 28, b.nameBytes.length, true);
      view.setUint32(cursor + 42, b.offset, true);
      out.set(b.nameBytes, cursor + 46);
      cursor += 46 + b.nameBytes.length;
    }
    view.setUint32(cursor, 0x06054b50, true);
    view.setUint16(cursor + 8, built.length, true);
    view.setUint16(cursor + 10, built.length, true);
    view.setUint32(cursor + 12, cdSize, true);
    view.setUint32(cursor + 16, localSize, true);
    return out;
  }

  function encodeUtf16LE(str: string): Uint8Array {
    const out = new Uint8Array(str.length * 2);
    const view = new DataView(out.buffer);
    for (let i = 0; i < str.length; i += 1) {
      view.setUint16(i * 2, str.charCodeAt(i), true);
    }
    return out;
  }

  it('extracts high-risk permissions from stored synthetic fake-apk AndroidManifest.xml', async () => {
    const sample = createDemoFileSample('fake-apk');
    const report = await inspectFileBuffer(sample.bytes, sample.fileName);
    const permFlag = report.flags.find((f) => f.id === 'APK_HIGH_RISK_PERMISSIONS');

    expect(permFlag).toBeDefined();
    expect(permFlag?.severity).toBe('critical');
    expect(permFlag?.detail).toContain('RECEIVE_SMS');
    expect(permFlag?.detail).toContain('REQUEST_INSTALL_PACKAGES');
    expect(permFlag?.detail).toContain('not dynamic sandboxing');
  });

  it('extracts UTF-16LE high-risk permissions from deflate-compressed AndroidManifest.xml', async () => {
    const axmlMock =
      'AXML_HEADER android.permission.BIND_ACCESSIBILITY_SERVICE android.permission.SYSTEM_ALERT_WINDOW';
    const utf16Bytes = encodeUtf16LE(axmlMock);
    const compressed = await deflateRawBytes(utf16Bytes);
    const zipBytes = buildCustomZip([
      { name: 'AndroidManifest.xml', method: 8, compBytes: compressed, uncompSize: utf16Bytes.length },
      { name: 'classes.dex', method: 0, compBytes: new Uint8Array([0x64, 0x65, 0x78]), uncompSize: 3 },
    ]);

    const report = await inspectFileBuffer(zipBytes, 'KYC_Update.apk');
    const permFlag = report.flags.find((f) => f.id === 'APK_HIGH_RISK_PERMISSIONS');

    expect(permFlag).toBeDefined();
    expect(permFlag?.detail).toContain('BIND_ACCESSIBILITY_SERVICE');
    expect(permFlag?.detail).toContain('SYSTEM_ALERT_WINDOW');
    expect(report.inspectionLimited).toBe(false);
  });

  it('bounds >512 KB deflate-compressed AndroidManifest.xml without crash or OOM (ZIP-bomb guard)', async () => {
    const oversizedManifest = new Uint8Array(640 * 1024);
    oversizedManifest.fill(0x41); // Highly compressible 640 KB payload
    const compressed = await deflateRawBytes(oversizedManifest);
    const zipBytes = buildCustomZip([
      {
        name: 'AndroidManifest.xml',
        method: 8,
        compBytes: compressed,
        uncompSize: oversizedManifest.length,
      },
      { name: 'classes.dex', method: 0, compBytes: new Uint8Array([0x64, 0x65, 0x78]), uncompSize: 3 },
    ]);

    const report = await inspectFileBuffer(zipBytes, 'Bomb_Test.apk');
    expect(report.inspectionLimited).toBe(true);
    expect(report.flags.some((f) => f.id === 'APK_MANIFEST_SCAN_LIMITED')).toBe(true);
  });

  it('handles non-APK ZIP archives gracefully without manifest permission flags', async () => {
    const zipBytes = buildSyntheticZipBuffer([
      { name: 'notes.txt', content: 'Harmless family photo metadata' },
      { name: 'readme.md', content: 'Safe archive' },
    ]);

    const report = await inspectFileBuffer(zipBytes, 'Photos.zip');
    expect(report.isApkLike).toBe(false);
    expect(report.flags.some((f) => f.id === 'APK_HIGH_RISK_PERMISSIONS')).toBe(false);
    expect(report.flags.some((f) => f.id === 'APK_MANIFEST_SCAN_LIMITED')).toBe(false);
  });
});
