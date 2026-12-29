import { describe, it, expect } from 'vitest';
import datasetJson from '../data/dataset.json';
import { FAILURE_CASES } from '../data/failureCases';
import { SCAM_RULES } from '../data/rules';
import { SAFETY_RESOURCES } from '../data/safetyResources';
import { analyzeMessage, evaluateDataset } from './analyzer';
import type { DatasetSample } from '../types';

describe('shared Phase 1 contracts and stubs', () => {
  it('provides 3 valid ScamRule stubs matching src/types.ts', () => {
    expect(SCAM_RULES).toHaveLength(3);
    for (const rule of SCAM_RULES) {
      expect(rule.id.length).toBeGreaterThan(0);
      expect(rule.weight).toBeGreaterThan(0);
      expect(rule.enabled).toBe(true);
      expect(rule.indianContext.length).toBeGreaterThan(0);
    }
  });

  it('initializes empty Member 2 and Member 3 data stubs cleanly', () => {
    const dataset = datasetJson as DatasetSample[];
    expect(Array.isArray(dataset)).toBe(true);
    expect(dataset).toHaveLength(0);
    expect(FAILURE_CASES).toHaveLength(0);
    expect(SAFETY_RESOURCES).toHaveLength(0);
  });
});
