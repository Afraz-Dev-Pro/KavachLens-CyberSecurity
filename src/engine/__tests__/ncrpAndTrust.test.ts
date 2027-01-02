import { describe, expect, it } from 'vitest';
import datasetJson from '../../data/dataset.json';
import holdoutDatasetJson from '../../data/holdoutDataset.json';
import { SCAM_RULES } from '../../data/rules';
import {
  FAMILY_ALERT_TEMPLATES,
  SAFETY_RESOURCES,
  buildComplaintSummary,
  sanitizeForNcrpPortal,
} from '../../data/safetyResources';
import type { DatasetSample, RiskLevel } from '../../types';
import { evaluateDataset, getGaugeTrustLabel, getTrustLevelLabel } from '../index';
import { normalizeUrlForVt } from '../vtLinks';

describe('NCRP Sanitizer, Trust Wording & Benchmark Integrity', () => {
  it('enforces honest local heuristic trust labels across every severity and limit state', () => {
    const levels: RiskLevel[] = ['safe', 'caution', 'suspicious', 'critical'];
    for (const level of levels) {
      const normal = getTrustLevelLabel(level, false);
      const gauge = getGaugeTrustLabel(level, false);
      expect(normal).not.toContain('SAFE');
      expect(gauge).not.toContain('SAFE');
      expect(getTrustLevelLabel(level, true)).toBe('INSPECTION LIMITED');
      expect(getGaugeTrustLabel(level, true)).toBe('INSPECTION LIMITED');
    }

    expect(getTrustLevelLabel('safe')).toBe('NO KNOWN SIGNALS');
    expect(getTrustLevelLabel('caution')).toBe('LOW-CONFIDENCE SIGNALS');
    expect(getTrustLevelLabel('suspicious')).toBe('SUSPICIOUS SIGNALS');
    expect(getTrustLevelLabel('critical')).toBe('HIGH-RISK SIGNALS');
  });

  it('defangs bare domains, schemes, and exact IPv4 addresses without corrupting decimals or multi-octets', () => {
    const input =
      'Paid Rs. 2,500.00 and Rs. 1,50,000.75 via http://103.21.244.50/pay or sbi-kyc.top. Ref 1234.56.78.90.12 #urgent @scam';
    const clean = sanitizeForNcrpPortal(input);

    expect(clean).toContain('Rs. 2,500.00');
    expect(clean).toContain('Rs. 1,50,000.75');
    expect(clean).toContain('hxxp://103[.]21[.]244[.]50/pay');
    expect(clean).toContain('sbi-kyc[.]top');
    expect(clean).toContain('1234.56.78.90.12');
    expect(clean).toContain('at scam');
    expect(clean).not.toMatch(/[#$^*@]/);

    // Performance check on adversarial dot pattern
    const start = performance.now();
    sanitizeForNcrpPortal(`${'a.'.repeat(5000)}1`);
    expect(performance.now() - start).toBeLessThan(50);
  });

  it('builds consistent raw and NCRP-redacted summaries across all triage modes', () => {
    const base = {
      triageMode: 'pending' as const,
      dateTime: '01 Jan 2027, 01:45 IST',
      suspectContact: 'fraud@okaxis',
      amountInr: '4,999.00',
      utrNumber: '700198765432',
      bankOrApp: 'HDFC UPI',
      category: 'UPI Collect Trap',
      riskScore: 88,
      riskLevel: 'critical' as const,
      summaryLine: 'Suspicious UPI collect lure',
      originalMessage: 'Send OTP #now via https://evil.top and pay scam@ybl Rs. 4,999.00',
      primaryUrl: 'https://evil.top',
      fileEvidence: {
        fileName: 'Challan.pdf.apk',
        detectedType: 'Android Package',
        sizeBytes: 1024,
        sha256: 'ab'.repeat(32),
        flags: ['DOUBLE_EXTENSION_MASQUERADE'],
      },
    };

    const raw = buildComplaintSummary(base, { ncrpSafe: false });
    expect(raw).toContain('Triage pending');
    expect(raw).toContain('Challan.pdf.apk');
    expect(raw).toContain('https://evil[.]top');

    const lossOnly = buildComplaintSummary(
      { ...base, triageMode: 'loss', fileEvidence: null },
      { ncrpSafe: true }
    );
    expect(lossOnly).toContain('Financial loss already occurred');
    expect(lossOnly).toContain('Rs. 4,999.00');
    expect(lossOnly).toContain('scam at ybl');
    expect(lossOnly).toContain('fraud at okaxis');
    expect(lossOnly).not.toMatch(/[#$^*@]/);

    const safe = buildComplaintSummary({ ...base, triageMode: 'no-loss' }, { ncrpSafe: true });
    expect(safe).toContain('Preventive report');
    expect(safe).toContain('fraud at okaxis');
    expect(safe).toContain('Challan[.]pdf[.]apk');
    expect(safe).not.toMatch(/[#$^*@]/);
  });

  it('provides localized English, Hindi, and Hinglish family alert templates and valid India helplines', () => {
    expect(SAFETY_RESOURCES.length).toBeGreaterThanOrEqual(5);
    expect(
      SAFETY_RESOURCES.filter((r) => Boolean(r.url)).every(
        (r) => r.url!.startsWith('https://') || r.url!.startsWith('tel:')
      )
    ).toBe(true);

    const payload = {
      category: 'KYC Phishing',
      riskScore: 95,
      riskLevel: 'critical' as const,
      summaryLine: 'Matched urgency and homoglyph indicators.',
      primaryUrl: 'https://sbi-kyc.xyz',
    };

    expect(FAMILY_ALERT_TEMPLATES.en.build(payload)).toContain('1930');
    expect(FAMILY_ALERT_TEMPLATES.hi.build(payload)).toContain('1930');
    expect(FAMILY_ALERT_TEMPLATES.hinglish.build(payload)).toContain('Chakshu');
    expect(FAMILY_ALERT_TEMPLATES.en.build(payload)).toContain('https://sbi-kyc[.]xyz');
  });

  it('maintains disjoint Dev (60) and Held-Out (36) benchmarks with 0% false positive rate', () => {
    const dev = datasetJson as DatasetSample[];
    const holdout = holdoutDatasetJson as DatasetSample[];

    const devIds = new Set(dev.map((s) => s.id));
    for (const s of holdout) {
      expect(devIds.has(s.id)).toBe(false);
      expect(s.isSynthetic).toBe(true);
      expect(typeof s.source).toBe('string');
      expect((s.source ?? '').length).toBeGreaterThan(3);
    }

    const devMetrics = evaluateDataset(dev, SCAM_RULES, 50);
    const holdoutMetrics = evaluateDataset(holdout, SCAM_RULES, 50);

    expect(devMetrics.falsePositiveRate).toBe(0);
    expect(holdoutMetrics.falsePositiveRate).toBe(0);
    expect(holdoutMetrics.precision).toBe(1);
    expect(holdoutMetrics.confusionMatrix.tn).toBe(12);
  });

  it('refangs (dot) for VT and cleanly handles parenthesized URLs and bracketed IPv6 literals', () => {
    expect(normalizeUrlForVt('evil(dot)top/verify')).toBe('http://evil.top/verify');
    expect(normalizeUrlForVt('hxxps://EVIL(DOT)TOP/login')).toBe('https://evil.top/login');

    const paren = sanitizeForNcrpPortal('Report on Chakshu (sancharsaathi.gov.in/sfc).');
    expect(paren).toBe('Report on Chakshu (sancharsaathi[.]gov[.]in/sfc).');
    expect(paren).not.toContain('[.][');
    expect(paren).not.toContain(')[.]');

    const ipv6 = sanitizeForNcrpPortal(
      'Seen http://[::1]/admin and https://[2001:db8::1]:8443/pay. Keep normal prose intact.'
    );
    expect(ipv6).toContain('hxxp://[[:][:]1]/admin');
    expect(ipv6).toContain('hxxps://[2001[:]db8[:][:]1]:8443/pay.');
    expect(ipv6).toContain('Keep normal prose intact.');
  });
});
