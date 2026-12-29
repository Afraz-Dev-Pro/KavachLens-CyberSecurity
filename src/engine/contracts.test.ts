import { describe, it, expect } from 'vitest';
import datasetJson from '../data/dataset.json';
import { FAILURE_CASES } from '../data/failureCases';
import { SCAM_RULES } from '../data/rules';
import { SAFETY_RESOURCES } from '../data/safetyResources';
import { analyzeMessage, evaluateDataset } from './analyzer';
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
  });

  it('validates the 60-sample anonymized dataset, failure cases, and safety resources', () => {
    const dataset = datasetJson as DatasetSample[];
    expect(dataset).toHaveLength(60);
    expect(dataset.filter((s) => s.label === 'scam')).toHaveLength(40);
    expect(dataset.filter((s) => s.label === 'legit')).toHaveLength(20);

    for (const sample of dataset) {
      expect(sample.id.length).toBeGreaterThan(0);
      expect(['SMS', 'WhatsApp', 'UPI', 'Email', 'Call']).toContain(sample.channel);
      expect(sample.text.trim().length).toBeGreaterThan(0);
      // Guard against accidental unmasked 10-digit Indian mobile PII
      expect(sample.text).not.toMatch(/(?<!\d)[6-9]\d{9}(?!\d)/);
    }

    expect(FAILURE_CASES.length).toBeGreaterThanOrEqual(4);
    expect(SAFETY_RESOURCES.length).toBeGreaterThanOrEqual(5);
  });

  it('achieves strong evaluation metrics across the 60-sample dataset', () => {
    const dataset = datasetJson as DatasetSample[];
    const metrics = evaluateDataset(dataset, SCAM_RULES);

    expect(metrics.confusionMatrix.tp).toBeGreaterThanOrEqual(35);
    expect(metrics.confusionMatrix.fp).toBe(0);
    expect(metrics.precision).toBeGreaterThanOrEqual(0.95);
    expect(metrics.recall).toBeGreaterThanOrEqual(0.88);
    expect(metrics.falsePositiveRate).toBe(0);
    expect(metrics.avgLatencyMs).toBeLessThan(15);

    const legit1 = analyzeMessage(dataset.find((s) => s.id === 'LEGIT_002')!.text, SCAM_RULES);
    expect(legit1.level).toBe('safe');
  });
});
