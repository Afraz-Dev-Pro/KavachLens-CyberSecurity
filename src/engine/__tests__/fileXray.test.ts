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
});
