import { describe, it, expect } from 'vitest';
import datasetJson from '../data/dataset.json';
import holdoutDatasetJson from '../data/holdoutDataset.json';
import { FAILURE_CASES } from '../data/failureCases';
import { SCAM_RULES } from '../data/rules';
import {
  SAFETY_RESOURCES,
  buildComplaintSummary,
  sanitizeForNcrpPortal,
} from '../data/safetyResources';
import { HIGH_IMPACT_CATEGORIES, analyzeMessage, evaluateDataset } from './analyzer';
import type { DatasetSample } from '../types';

describe('integrated Phase 4 contracts and dataset evaluation', () => {
  it('validates 14 unique Indian ScamRule definitions and their RegExp patterns', () => {
    expect(SCAM_RULES.length).toBeGreaterThanOrEqual(12);
    expect(SCAM_RULES.length).toBeLessThanOrEqual(20);

    const seenIds = new Set<string>();
    for (const rule of SCAM_RULES) {
      expect(rule.id.length).toBeGreaterThan(0);
      expect(seenIds.has(rule.id)).toBe(false);
      seenIds.add(rule.id);
      expect(rule.weight).toBeGreaterThan(0);
      expect(rule.enabled).toBe(true);
      expect(rule.indianContext.length).toBeGreaterThan(0);

      for (const pattern of rule.patterns ?? []) {
        expect(() =>
          pattern instanceof RegExp ? pattern : new RegExp(pattern, 'gi')
        ).not.toThrow();
      }
    }

    expect(HIGH_IMPACT_CATEGORIES.has('authority')).toBe(true);
    expect(HIGH_IMPACT_CATEGORIES.has('upi_payment')).toBe(true);
  });

  it('validates the 60-sample dev dataset, 36-sample disjoint holdout dataset, failure cases, and safety resources', () => {
    const dataset = datasetJson as DatasetSample[];
    const holdout = holdoutDatasetJson as DatasetSample[];

    expect(dataset).toHaveLength(60);
    expect(dataset.filter((s) => s.label === 'scam')).toHaveLength(40);
    expect(dataset.filter((s) => s.label === 'legit')).toHaveLength(20);

    expect(holdout).toHaveLength(36);
    expect(holdout.filter((s) => s.label === 'scam')).toHaveLength(24);
    expect(holdout.filter((s) => s.label === 'legit')).toHaveLength(12);

    const devTexts = new Set(dataset.map((s) => s.text.trim()));
    const holdoutLangs = new Set(holdout.map((s) => s.language));
    expect(holdoutLangs).toEqual(new Set(['EN', 'HI', 'Hinglish']));

    for (const sample of [...dataset, ...holdout]) {
      expect(sample.id.length).toBeGreaterThan(0);
      expect(['SMS', 'WhatsApp', 'UPI', 'Email', 'Call']).toContain(sample.channel);
      expect(sample.text.trim().length).toBeGreaterThan(0);
      // Guard against accidental unmasked 10-digit Indian mobile PII
      expect(sample.text).not.toMatch(/(?<!\d)[6-9]\d{9}(?!\d)/);
    }

    for (const sample of holdout) {
      expect(devTexts.has(sample.text.trim())).toBe(false);
      expect(typeof sample.source).toBe('string');
      expect((sample.source ?? '').trim().length).toBeGreaterThan(0);
      expect(sample.isSynthetic).toBe(true);
    }

    expect(FAILURE_CASES.length).toBeGreaterThanOrEqual(4);
    expect(SAFETY_RESOURCES.length).toBeGreaterThanOrEqual(5);
  });

  it('preserves currency decimals and UPI VPAs while defanging URLs and stripping #$^* in NCRP summaries', () => {
    const raw =
      'Paid Rs. 2,500.00 #fraud $alert ^test *now to scammer@ybl via https://sbi.verify-kyc.example/login and http://198.51.100.42/pay';
    const sanitized = sanitizeForNcrpPortal(raw);

    expect(sanitized).toContain('Rs. 2,500.00');
    expect(sanitized).toContain('scammer at ybl');
    expect(sanitized).toContain('hxxps://sbi[.]verify-kyc[.]example/login');
    expect(sanitized).toContain('hxxp://198[.]51[.]100[.]42/pay');
    expect(sanitized).not.toMatch(/[#$^*@]/);

    const summary = buildComplaintSummary(
      {
        triageMode: 'loss',
        dateTime: '31 Dec 2026, 22:00 IST',
        suspectContact: 'scammer@ybl',
        amountInr: '2,500.00',
        utrNumber: '636412345678',
        bankOrApp: 'SBI UPI',
        category: 'KYC Urgency',
        riskScore: 90,
        riskLevel: 'critical',
        summaryLine: 'High-risk signals (90/100)',
        originalMessage: raw,
        primaryUrl: 'https://sbi.verify-kyc.example/login',
      },
      { ncrpSafe: true }
    );
    expect(summary).toContain('Rs. 2,500.00');
    expect(summary).toContain('scammer at ybl');
    expect(summary).not.toMatch(/[#$^*@]/);
  });

  it('achieves strong evaluation metrics across the 60-sample dev dataset and evaluates holdout cleanly', () => {
    const dataset = datasetJson as DatasetSample[];
    const holdout = holdoutDatasetJson as DatasetSample[];

    const metrics = evaluateDataset(dataset, SCAM_RULES, 50);
    expect(metrics.confusionMatrix).toEqual({ tp: 37, fp: 0, tn: 20, fn: 3 });
    expect(metrics.precision).toBeGreaterThanOrEqual(0.95);
    expect(metrics.recall).toBeGreaterThanOrEqual(0.88);
    expect(metrics.falsePositiveRate).toBe(0);
    expect(metrics.avgLatencyMs).toBeLessThan(15);

    const holdoutMetrics = evaluateDataset(holdout, SCAM_RULES, 50);
    expect(holdoutMetrics.perSampleResults).toHaveLength(36);
    expect(holdoutMetrics.confusionMatrix.fp).toBe(0);

    const legit1 = analyzeMessage(dataset.find((s) => s.id === 'LEGIT_002')!.text, SCAM_RULES);
    expect(legit1.level).toBe('safe');
  });
});
