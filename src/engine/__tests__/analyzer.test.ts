import { describe, expect, it, vi } from 'vitest';
import {
  analyzeMessage,
  analyzeUrls,
  evaluateDataset,
  extractSafeSignals,
  inspectCharAnomalies,
  normalizeObfuscatedText,
} from '../index';
import type { DatasetSample, ScamRule } from '../../types';

describe('KavachLens Core Engine', () => {
  it('does not trust official hosts with redirect, embedded URL, APK, or plain HTTP indicators', () => {
    for (const candidate of [
      'https://sbi.co.in/?redirect=https://evil.site/a.apk',
      'https://sbi.co.in/?next=evil.apk',
      'http://sbi.co.in/account',
    ]) {
      const url = analyzeUrls(candidate)[0];
      expect(url.riskContribution).toBeGreaterThan(0);
      expect(url.flags).not.toContain('known_official_domain_format');
    }
  });

  it('recognizes multi-label official hosts and common bare domains without substring brand false positives', () => {
    expect(analyzeUrls('https://pay.google.com')[0]?.riskContribution).toBe(0);
    expect(analyzeUrls('sbikyc.site/login')[0]?.riskContribution).toBeGreaterThan(0);
    expect(analyzeUrls('maxis.com')[0]?.flags).not.toContain('brand_lookalike_domain:axis');
  });

  it('marks overlong message analysis as limited after the 20,000 character cap', () => {
    const result = analyzeMessage(`${'a'.repeat(20_001)} https://evil.site`);
    expect(result.inspectionLimited).toBe(true);
    expect(result.inspectionLimitReason).toMatch(/20,000/);
    expect(result.urls).toHaveLength(0);
  });

  describe('Indian scam detection', () => {
    it('flags urgent SBI KYC phishing SMS with spoofed subdomain as critical', () => {
      const msg =
        'URGENT: Dear SBI user, your KYC has expired and account will be blocked today. Update immediately at http://sbi.verify-kyc.xyz/login';
      const result = analyzeMessage(msg);

      expect(result.score).toBeGreaterThanOrEqual(75);
      expect(result.level).toBe('critical');
      expect(result.urls).toHaveLength(1);
      expect(result.urls[0].subdomain).toBe('sbi');
      expect(result.urls[0].domain).toBe('verify-kyc.xyz');
      expect(result.attackPath).toHaveLength(5);
      expect(result.attackPath[4].status).toBe('critical');
      expect(result.safeSignals).toHaveLength(0);
    });

    it('detects UPI Collect / QR receive money PIN trap even without a URL', () => {
      const msg =
        'Cashback approved Rs.2,500! Approve the UPI collect request and enter your UPI PIN to receive money into your account.';
      const result = analyzeMessage(msg);

      expect(result.score).toBeGreaterThanOrEqual(50);
      expect(['suspicious', 'critical']).toContain(result.level);
      expect(result.matchedRules.some((r) => r.category === 'upi_payment')).toBe(true);
    });

    it('detects late-night electricity disconnection SMS scam', () => {
      const msg =
        'Dear Consumer, your electricity power supply will be disconnected tonight at 9:30 PM because previous month bill not updated. Call electricity officer 9876543210.';
      const result = analyzeMessage(msg);

      expect(result.score).toBeGreaterThanOrEqual(50);
      expect(['suspicious', 'critical']).toContain(result.level);
      expect(result.matchedRules.some((r) => r.ruleId === 'IN_ELECTRICITY_DISCONNECT')).toBe(true);
    });

    it('detects Digital Arrest / CBI narcotics parcel coercion scam', () => {
      const msg =
        'Mumbai Cyber Cell CBI officer notice: narcotics parcel linked to your Aadhaar. You are under digital arrest; join Skype video verification immediately.';
      const result = analyzeMessage(msg);

      expect(result.score).toBeGreaterThanOrEqual(50);
      expect(['suspicious', 'critical']).toContain(result.level);
      expect(result.matchedRules.some((r) => r.ruleId === 'IN_DIGITAL_ARREST_COERCION')).toBe(true);
    });

    it('detects AnyDesk / malicious APK remote-access traps', () => {
      const msg =
        'Refund team: please install AnyDesk QuickSupport or download support-kyc.apk and share OTP to finish verification.';
      const result = analyzeMessage(msg);

      expect(result.score).toBeGreaterThanOrEqual(75);
      expect(result.level).toBe('critical');
      expect(result.matchedRules.some((r) => r.category === 'remote_access')).toBe(true);
    });

    it('produces strictly non-overlapping highlight spans with accurate offsets', () => {
      const msg =
        'Urgent: SBI KYC expired! Approve collect request and enter UPI PIN to receive at http://sbi.kyc-fix.xyz/login';
      const result = analyzeMessage(msg);

      expect(result.highlights.length).toBeGreaterThanOrEqual(2);
      for (let i = 0; i < result.highlights.length; i += 1) {
        const span = result.highlights[i];
        expect(span.start).toBeGreaterThanOrEqual(0);
        expect(span.end).toBeGreaterThan(span.start);
        expect(msg.slice(span.start, span.end)).toBe(span.text);
        if (i > 0) {
          expect(span.start).toBeGreaterThanOrEqual(result.highlights[i - 1].end);
        }
      }
    });
  });

  describe('Tricky legitimate Indian alerts and Why Safe signals', () => {
    it('keeps real HDFC OTP warning safe and explains trust signals', () => {
      const msg =
        'AX-HDFCBK: OTP 482910 for Rs.1,499 at Amazon. Valid 5 mins. NEVER share OTP with anyone including bank staff.';
      const result = analyzeMessage(msg);

      expect(result.score).toBeLessThan(25);
      expect(result.level).toBe('safe');
      expect(result.safeSignals.length).toBeGreaterThanOrEqual(3);
      expect(result.safeSignals.some((s) => s.id === 'safe-dlt-header')).toBe(true);
      expect(result.safeSignals.some((s) => s.id === 'safe-security-disclaimer')).toBe(true);
    });

    it('keeps genuine SBI debit alert with official domain safe', () => {
      const msg =
        'VM-SBIINB: Dear Customer, A/c XX4321 debited by Rs.2,500 on 29Dec. UPI Ref 436120984512. If not done by you, visit https://sbi.co.in.';
      const result = analyzeMessage(msg);

      expect(result.score).toBeLessThan(25);
      expect(result.level).toBe('safe');
      expect(result.urls).toHaveLength(1);
      expect(result.urls[0].riskContribution).toBe(0);
      expect(result.safeSignals.some((s) => s.id === 'safe-official-domain')).toBe(true);
    });

    it('keeps genuine IRCTC PNR booking confirmation safe', () => {
      const msg =
        'VK-IRCTCi: Ticket PNR 4521897612 confirmed for Train 12951. Check status at https://www.irctc.co.in. Never share OTP.';
      const result = analyzeMessage(msg);

      expect(result.score).toBeLessThan(25);
      expect(result.level).toBe('safe');
      expect(result.safeSignals.some((s) => s.id === 'safe-transactional-context')).toBe(true);
    });

    it('qualifies fake DLT header mimicry when paired with phishing indicators', () => {
      const msg =
        'VM-SBIINB: KYC blocked. Never share OTP, click http://sbi-update.xyz/kyc to verify.';
      const signals = extractSafeSignals(msg);

      expect(signals.every((s) => s.id === 'qualified-mimicry-warning')).toBe(true);
    });
  });

  describe('Homoglyph, ZWSP, and BiDi character X-Ray', () => {
    it('detects Cyrillic lookalikes, ZWSP, and BiDi override with exact indices', () => {
      // Cyrillic 'В' (U+0412) in SВI, ZWSP inside URL, and RLO U+202E
      const msg = 'S\u0412I alert: visit https://s\u200Bbi-kyc.xyz/\u202Egpj.exe';
      const anomalies = inspectCharAnomalies(msg);

      expect(anomalies.some((a) => a.type === 'homoglyph' && a.codePoint === 'U+0412' && a.looksLike === 'B')).toBe(true);
      expect(anomalies.some((a) => a.type === 'zwsp' && a.codePoint === 'U+200B')).toBe(true);
      expect(anomalies.some((a) => a.type === 'bidi' && a.codePoint === 'U+202E')).toBe(true);

      for (const anomaly of anomalies) {
        expect(msg.slice(anomaly.index, anomaly.index + anomaly.char.length)).toBe(anomaly.char);
      }

      expect(normalizeObfuscatedText('S\u0412I p\u0430ytm')).toBe('SBI paytm');

      const analysis = analyzeMessage(msg);
      expect(analysis.score).toBeGreaterThanOrEqual(75);
      expect(analysis.urls).toHaveLength(1);
      expect(analysis.urls[0].flags).toContain('homoglyph_or_invisible_in_url');
    });

    it('avoids false positives on legitimate Devanagari ZWJ/ZWNJ script text', () => {
      const hindi = 'आपका संदेश सुरक्षित है: क्ष\u200Dत्रिय सेवा।';
      const anomalies = inspectCharAnomalies(hindi);
      expect(anomalies).toHaveLength(0);
    });
  });

  describe('URL anatomy slicer', () => {
    it('slices subdomain brand spoofs, @ userinfo traps, IP URLs, Punycode, and shorteners', () => {
      const sample = [
        '1) https://sbi.co.in@evil-kit.top/auth?step=2',
        '2) http://192.168.1.45:8080/update.apk',
        '3) bit.ly/3xKyc',
        '4) https://xn--sbi-kyc-9ta.com/login',
        '5) hxxps://hdfc.secure-kyc[.]xyz/verify',
      ].join(' ');

      const urls = analyzeUrls(sample);
      expect(urls).toHaveLength(5);

      expect(urls[0].userinfo).toBe('sbi.co.in');
      expect(urls[0].domain).toBe('evil-kit.top');
      expect(urls[0].query).toBe('?step=2');
      expect(urls[0].flags).toContain('userinfo_credential_trap');

      expect(urls[1].isIpAddress).toBe(true);
      expect(urls[1].flags).toContain('raw_ip_address');
      expect(urls[1].flags).toContain('apk_malware_download');
      expect(urls[1].flags).toContain('non_standard_port:8080');

      expect(urls[2].isShortener).toBe(true);
      expect(urls[2].domain).toBe('bit.ly');

      expect(urls[3].isPunycode).toBe(true);
      expect(urls[3].flags).toContain('punycode_idn');

      expect(urls[4].subdomain).toBe('hdfc');
      expect(urls[4].tld).toBe('xyz');
      expect(urls[4].flags).toContain('defanged_obfuscation');
      expect(urls[4].flags).toContain('brand_in_subdomain:hdfc');
    });

    it('ignores decimal currency values and plain email addresses', () => {
      const text = 'Paid Rs.1,250.50 via UPI. Contact support@hdfcbank.com if needed.';
      const urls = analyzeUrls(text);
      expect(urls).toHaveLength(0);
    });
  });

  describe('Dataset evaluation, rule toggling, performance, and zero-network guarantee', () => {
    it('evaluates dataset samples and respects custom rule toggles', () => {
      const samples: DatasetSample[] = [
        {
          id: 'S1',
          label: 'scam',
          category: 'UPI',
          channel: 'SMS',
          text: 'Approve collect request and enter UPI PIN to receive Rs.5000 cashback.',
          notes: 'UPI collect trap',
        },
        {
          id: 'S2',
          label: 'scam',
          category: 'KYC',
          channel: 'SMS',
          text: 'SBI account blocked today. Update KYC at http://sbi.kyc-check.xyz/login',
          notes: 'KYC phishing link',
        },
        {
          id: 'L1',
          label: 'legit',
          category: 'OTP',
          channel: 'SMS',
          text: 'AX-HDFCBK: OTP 619204 for Rs.899 at Flipkart. Valid 5 mins. Never share OTP with anyone.',
          notes: 'Legitimate OTP alert',
        },
      ];

      const customRules: ScamRule[] = [
        {
          id: 'CUSTOM_UPI',
          name: 'UPI Trap',
          category: 'upi_payment',
          weight: 35,
          enabled: true,
          description: 'Detects UPI collect PIN lures',
          keywords: ['enter upi pin to receive', 'approve collect request'],
          indianContext: 'UPI Collect fraud',
        },
      ];

      const metrics = evaluateDataset(samples, customRules);
      expect(metrics.confusionMatrix).toEqual({ tp: 2, fp: 0, tn: 1, fn: 0 });
      expect(metrics.precision).toBe(1);
      expect(metrics.recall).toBe(1);
      expect(metrics.f1).toBe(1);
      expect(metrics.falsePositiveRate).toBe(0);

      const disabledRules = customRules.map((r) => ({ ...r, enabled: false }));
      const disabledResult = analyzeMessage(samples[0].text, disabledRules);
      expect(disabledResult.score).toBe(0);
    });

    it('runs well under 50ms and makes zero outbound network calls', () => {
      const fetchSpy = vi.fn();
      const xhrSpy = vi.fn();
      const globalRecord = globalThis as unknown as Record<string, unknown>;
      const originalFetch = globalThis.fetch;
      const originalXhr = globalRecord.XMLHttpRequest;

      globalThis.fetch = fetchSpy as unknown as typeof fetch;
      globalRecord.XMLHttpRequest = xhrSpy;

      try {
        const result = analyzeMessage(
          'URGENT: S\u0412I KYC blocked! Visit https://sbi.verify-kyc.xyz/login or enter UPI PIN to receive Rs.1000'
        );
        expect(result.latencyMs).toBeLessThan(50);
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
  });
});
