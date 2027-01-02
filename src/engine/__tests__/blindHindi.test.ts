import { describe, expect, it } from 'vitest';
import blindJson from '../../data/blindHindiDataset.json';
import devJson from '../../data/dataset.json';
import holdoutJson from '../../data/holdoutDataset.json';
import { SCAM_RULES } from '../../data/rules';
import type { DatasetSample } from '../../types';
import { evaluateDataset } from '../index';

describe('Blind Devanagari Hindi & Hinglish Scam Evaluation', () => {
  it('achieves 0% FPR and >= 75% recall on blind Hindi/Hinglish split and logs exact metrics', () => {
    const dev = evaluateDataset(devJson as DatasetSample[], SCAM_RULES, 50);
    const holdout = holdoutJson as DatasetSample[];
    const holdoutMetrics = evaluateDataset(holdout, SCAM_RULES, 50);
    const blind = blindJson as DatasetSample[];
    const blindMetrics = evaluateDataset(blind, SCAM_RULES, 50);

    const byLang = (lang: string) => {
      const subset = holdout.filter((s) => s.language === lang);
      return evaluateDataset(subset, SCAM_RULES, 50);
    };

    console.log(
      JSON.stringify({
        dev: {
          n: devJson.length,
          tp: dev.confusionMatrix.tp,
          fp: dev.confusionMatrix.fp,
          tn: dev.confusionMatrix.tn,
          fn: dev.confusionMatrix.fn,
          precision: Number((dev.precision * 100).toFixed(1)),
          recall: Number((dev.recall * 100).toFixed(1)),
          f1: Number((dev.f1 * 100).toFixed(1)),
          fpr: Number((dev.falsePositiveRate * 100).toFixed(1)),
        },
        holdout: {
          n: holdout.length,
          tp: holdoutMetrics.confusionMatrix.tp,
          fp: holdoutMetrics.confusionMatrix.fp,
          tn: holdoutMetrics.confusionMatrix.tn,
          fn: holdoutMetrics.confusionMatrix.fn,
          precision: Number((holdoutMetrics.precision * 100).toFixed(1)),
          recall: Number((holdoutMetrics.recall * 100).toFixed(1)),
          f1: Number((holdoutMetrics.f1 * 100).toFixed(1)),
          fpr: Number((holdoutMetrics.falsePositiveRate * 100).toFixed(1)),
          enRecall: Number((byLang('EN').recall * 100).toFixed(1)),
          hiRecall: Number((byLang('HI').recall * 100).toFixed(1)),
          hinglishRecall: Number((byLang('Hinglish').recall * 100).toFixed(1)),
        },
        blind: {
          n: blind.length,
          tp: blindMetrics.confusionMatrix.tp,
          fp: blindMetrics.confusionMatrix.fp,
          tn: blindMetrics.confusionMatrix.tn,
          fn: blindMetrics.confusionMatrix.fn,
          precision: Number((blindMetrics.precision * 100).toFixed(1)),
          recall: Number((blindMetrics.recall * 100).toFixed(1)),
          f1: Number((blindMetrics.f1 * 100).toFixed(1)),
          fpr: Number((blindMetrics.falsePositiveRate * 100).toFixed(1)),
        },
      })
    );

    expect(dev.falsePositiveRate).toBe(0);
    expect(holdoutMetrics.falsePositiveRate).toBe(0);
    expect(blindMetrics.falsePositiveRate).toBe(0);
    expect(blindMetrics.recall).toBeGreaterThanOrEqual(0.75);
  });
});
