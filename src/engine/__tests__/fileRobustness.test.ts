import { describe, expect, it } from 'vitest';
import {
  MAX_LOCAL_INSPECT_BYTES,
  buildSyntheticZipBuffer,
  inspectFile,
  inspectFileBuffer,
  mapFileResultToAnalysis,
  parseZipEntryNames,
} from '../index';

describe('Offline File & Archive Robustness Boundaries', () => {
  it('inspects ZIP Central Directory past tail slice via secondary file.slice() read when >25 MB', async () => {
    const zipApk = buildSyntheticZipBuffer([
      { name: 'AndroidManifest.xml', content: 'manifest-payload' },
      { name: 'classes.dex', content: 'dex-payload' },
    ]);
    // Extract central directory offset + size from EOCD (last 22 bytes)
    const eocdOffset = zipApk.byteLength - 22;
    const view = new DataView(zipApk.buffer, zipApk.byteOffset, zipApk.byteLength);
    const cdSize = view.getUint32(eocdOffset + 12, true);
    const cdOffsetOriginal = view.getUint32(eocdOffset + 16, true);
    const cdBytes = zipApk.subarray(cdOffsetOriginal, cdOffsetOriginal + cdSize);
    const eocdBytes = zipApk.slice(eocdOffset);

    // Place CD at offset 4096 (outside 64 KB tail slice) inside a 26 MB sparse mock file
    const sparseSize = MAX_LOCAL_INSPECT_BYTES + 1024 * 1024;
    const relocatedCdOffset = 4096;
    const eocdView = new DataView(eocdBytes.buffer);
    eocdView.setUint32(16, relocatedCdOffset, true);

    const sliceCalls: Array<[number, number]> = [];
    const remoteCdFile = {
      name: 'PMKisan_Benefit.pdf.apk',
      size: sparseSize,
      slice: (start = 0, end = sparseSize) => {
        sliceCalls.push([start, end]);
        const clampedStart = Math.max(0, start);
        const clampedEnd = Math.min(sparseSize, end);
        const out = new Uint8Array(Math.max(0, clampedEnd - clampedStart));
        for (let pos = clampedStart; pos < clampedEnd; pos += 1) {
          if (pos < 4) {
            out[pos - clampedStart] = [0x50, 0x4b, 0x03, 0x04][pos];
          } else if (pos >= relocatedCdOffset && pos < relocatedCdOffset + cdBytes.length) {
            out[pos - clampedStart] = cdBytes[pos - relocatedCdOffset];
          } else if (pos >= sparseSize - eocdBytes.length) {
            out[pos - clampedStart] = eocdBytes[pos - (sparseSize - eocdBytes.length)];
          }
        }
        return { arrayBuffer: async () => out.buffer } as Blob;
      },
      arrayBuffer: async () => {
        throw new Error('Oversized file must read via slice()');
      },
    } as unknown as File;

    const report = await inspectFile(remoteCdFile);
    expect(report.inspectionLimited).toBe(true);
    expect(report.isApkLike).toBe(true);
    expect(report.apkMarkersFound).toContain('AndroidManifest.xml');
    expect(report.apkMarkersFound).toContain('classes.dex');
    expect(sliceCalls.length).toBeGreaterThanOrEqual(3);
  });

  it('caps ZIP64 sentinels on oversized files cleanly without reading arbitrary memory', async () => {
    const oversizedSize = MAX_LOCAL_INSPECT_BYTES + 4096;
    const zip64Eocd = new Uint8Array(22);
    zip64Eocd.set([0x50, 0x4b, 0x05, 0x06], 0);
    const view = new DataView(zip64Eocd.buffer);
    view.setUint16(10, 0xffff, true);
    view.setUint32(12, 0xffffffff, true);
    view.setUint32(16, 0xffffffff, true);

    const mockFile = {
      name: 'Large_Archive.zip',
      size: oversizedSize,
      slice: (start = 0, end = oversizedSize) => {
        const clampedStart = Math.max(0, start);
        const clampedEnd = Math.min(oversizedSize, end);
        const out = new Uint8Array(Math.max(0, clampedEnd - clampedStart));
        for (let pos = clampedStart; pos < clampedEnd; pos += 1) {
          if (pos < 4) out[pos - clampedStart] = [0x50, 0x4b, 0x03, 0x04][pos];
          else if (pos >= oversizedSize - 22) {
            out[pos - clampedStart] = zip64Eocd[pos - (oversizedSize - 22)];
          }
        }
        return { arrayBuffer: async () => out.buffer } as Blob;
      },
    } as unknown as File;

    const report = await inspectFile(mockFile);
    expect(report.inspectionLimited).toBe(true);
    expect(report.inspectionLimitReason).toMatch(/25\.00 MB|ZIP64/i);
    expect(report.level).not.toBe('safe');
  });

  it('handles path traversal entries and ZIP nested executables inside archives safely', async () => {
    const maliciousZip = buildSyntheticZipBuffer([
      { name: '../../evil/payload.exe', content: 'stub' },
      { name: 'readme.txt', content: 'notes' },
    ]);
    const report = await inspectFileBuffer(maliciousZip, 'Statement_2026.zip');
    expect(report.flags.some((f) => f.id === 'ZIP_NESTED_EXECUTABLE')).toBe(true);
    const nestedFlag = report.flags.find((f) => f.id === 'ZIP_NESTED_EXECUTABLE');
    expect(nestedFlag?.detail).toContain('payload.exe');
    expect(report.riskScore).toBeGreaterThanOrEqual(40);
    expect(report.level).not.toBe('safe');
  });

  it('keeps legitimate Office DOCX archives free of APK malware flags', async () => {
    const docx = buildSyntheticZipBuffer([
      { name: '[Content_Types].xml', content: '<Types></Types>' },
      { name: 'word/document.xml', content: '<w:document />' },
    ]);
    const report = await inspectFileBuffer(docx, 'Quarterly_Report.docx');
    expect(report.isApkLike).toBe(false);
    expect(report.isExtensionMismatch).toBe(false);
    expect(report.flags.some((f) => f.id === 'ANDROID_APK_INTERNALS')).toBe(false);
    expect(report.riskScore).toBeLessThan(25);
  });

  it('detects native Windows PE (MZ) and Linux ELF headers masquerading as documents', async () => {
    const peBytes = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
    const peReport = await inspectFileBuffer(peBytes, 'Aadhaar_Form.pdf.exe');
    expect(peReport.detectedType).toBe('Windows PE Executable (MZ)');
    expect(peReport.flags.some((f) => f.id === 'NATIVE_EXECUTABLE_BINARY')).toBe(true);
    expect(peReport.flags.some((f) => f.id === 'DOUBLE_EXTENSION_MASQUERADE')).toBe(true);
    expect(peReport.riskScore).toBeGreaterThanOrEqual(75);

    const elfBytes = new Uint8Array([0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01]);
    const elfReport = await inspectFileBuffer(elfBytes, 'receipt.jpg');
    expect(elfReport.detectedType).toBe('ELF Linux / Native Binary');
    expect(elfReport.isExtensionMismatch).toBe(true);
    expect(elfReport.riskScore).toBeGreaterThanOrEqual(75);
  });

  it('detects BiDi filename overrides and falls back safely on malformed Local File Headers', async () => {
    const pdfBytes = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj');
    const bidiReport = await inspectFileBuffer(pdfBytes, 'Order_\u202Efdp.apk');
    expect(bidiReport.flags.some((f) => f.id === 'FILENAME_UNICODE_SPOOF')).toBe(true);

    // Genuine minimal 22-byte empty EOCD ZIP stays valid empty ZIP without APK markers
    const emptyEocd = new Uint8Array(22);
    emptyEocd.set([0x50, 0x4b, 0x05, 0x06], 0);
    expect(parseZipEntryNames(emptyEocd)).toEqual([]);

    // Valid PDF keeps zero file anomalies and maps cleanly to clear/no-known-signals
    const cleanPdf = await inspectFileBuffer(pdfBytes, 'Bank_Statement.pdf');
    const mapped = mapFileResultToAnalysis(cleanPdf);
    expect(cleanPdf.inspectionLimited).toBe(false);
    expect(cleanPdf.riskScore).toBe(0);
    expect(mapped.attackPath).toHaveLength(5);
    expect(mapped.attackPath.every((stage) => stage.status === 'clear')).toBe(true);
  });
});
