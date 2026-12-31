import { memo, useCallback, useDeferredValue, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Filter,
  Gauge,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  XCircle,
} from 'lucide-react';
import datasetJson from '../data/dataset.json';
import holdoutDatasetJson from '../data/holdoutDataset.json';
import failureCases from '../data/failureCases';
import defaultCatalogRules from '../data/rules';
import {
  analyzeMessage,
  evaluateDataset,
  HIGH_IMPACT_CATEGORIES,
  SCORING_MODEL,
} from '../engine/index';
import type {
  DatasetLanguage,
  DatasetSample,
  EvalMetrics,
  FailureCase,
  RulesEvalLabProps,
  ScamRule,
} from '../types';

type MatrixQuadrant = 'TP' | 'FP' | 'FN' | 'TN';
type MatrixFilter = 'all' | MatrixQuadrant;
type BenchmarkSplit = 'dev' | 'holdout';

interface SampleEvaluation {
  sample: DatasetSample;
  predictedScam: boolean;
  score: number;
  matchedRuleIds: string[];
  quadrant: MatrixQuadrant;
}

interface SliceMetricsRow {
  key: string;
  total: number;
  tp: number;
  fp: number;
  tn: number;
  fn: number;
  precision: number;
  recall: number;
}

const DEV_DATASET = datasetJson as DatasetSample[];
const HOLDOUT_DATASET = holdoutDatasetJson as DatasetSample[];
const FAILURES = failureCases as FailureCase[];
const DEFAULT_THRESHOLD = SCORING_MODEL.defaultCutoff;
const LANGUAGE_ORDER: DatasetLanguage[] = ['EN', 'HI', 'Hinglish'];

const CATEGORY_LABELS: Record<string, string> = {
  urgency: 'Urgency & Fear',
  impersonation: 'Brand / Authority',
  authority: 'Police / Govt',
  upi_payment: 'UPI Collect & QR',
  link_deception: 'URL Deception',
  credential_harvest: 'Credential / KYC',
  remote_access: 'Remote APK / RAT',
  reward_lure: 'Lottery / Reward',
  obfuscation: 'Unicode / ZWSP',
  safe_context: 'Routine Alert Cues',
};

const QUADRANT_META: Record<
  MatrixQuadrant,
  {
    code: string;
    label: string;
    subtitle: string;
    pillClass: string;
    cellBg: string;
    selectedRing: string;
    textAccent: string;
  }
> = {
  TP: {
    code: 'TP',
    label: 'True Positive',
    subtitle: 'Scam caught cleanly',
    pillClass: 'border-[#8BA38C]/45 bg-[#214231] text-[#EAE7DF]',
    cellBg: 'border-[#8BA38C]/40 bg-[#172D22]/85 hover:border-[#8BA38C]',
    selectedRing: 'ring-2 ring-[#DFC69B] border-[#DFC69B]',
    textAccent: 'text-[#8BA38C]',
  },
  FP: {
    code: 'FP',
    label: 'False Positive',
    subtitle: 'Legit flagged as scam',
    pillClass: 'border-[#CFA681]/50 bg-[#6D3628]/75 text-[#EAE7DF]',
    cellBg: 'border-[#CFA681]/40 bg-[#6D3628]/35 hover:border-[#CFA681]',
    selectedRing: 'ring-2 ring-[#CFA681] border-[#CFA681]',
    textAccent: 'text-[#CFA681]',
  },
  FN: {
    code: 'FN',
    label: 'False Negative',
    subtitle: 'Scam missed below cutoff',
    pillClass: 'border-[#D97888]/55 bg-[#7B2A3B] text-[#EAE7DF]',
    cellBg: 'border-[#D97888]/45 bg-[#7B2A3B]/45 hover:border-[#D97888]',
    selectedRing: 'ring-2 ring-[#D97888] border-[#D97888]',
    textAccent: 'text-[#D97888]',
  },
  TN: {
    code: 'TN',
    label: 'True Negative',
    subtitle: 'Routine alert below cutoff',
    pillClass: 'border-[#8BA38C]/45 bg-[#214231]/80 text-[#EAE7DF]',
    cellBg: 'border-[#9B8662]/35 bg-[#1D1C1C] hover:border-[#C7A67B]',
    selectedRing: 'ring-2 ring-[#DFC69B] border-[#DFC69B]',
    textAccent: 'text-[#DFC69B]',
  },
};

const HINGLISH_MARKERS =
  /\b(?:hai|hain|aapka|aapke|paise|karo|daalo|bheja|jaldi|khata|nikal|band|kijiye|abhi|milega|jeeta|turant|batao|bhejo)\b/i;

function inferSampleLanguage(sample: DatasetSample): DatasetLanguage {
  if (sample.language) return sample.language;
  if (/[\u0900-\u097F]/.test(sample.text)) return 'HI';
  if (HINGLISH_MARKERS.test(sample.text)) return 'Hinglish';
  return 'EN';
}

function buildSliceRows(
  evaluations: SampleEvaluation[],
  getKey: (sample: DatasetSample) => string,
  orderedKeys?: string[]
): SliceMetricsRow[] {
  const buckets = new Map<string, { tp: number; fp: number; tn: number; fn: number }>();

  for (const ev of evaluations) {
    const key = getKey(ev.sample);
    const current = buckets.get(key) ?? { tp: 0, fp: 0, tn: 0, fn: 0 };
    if (ev.quadrant === 'TP') current.tp += 1;
    else if (ev.quadrant === 'FP') current.fp += 1;
    else if (ev.quadrant === 'TN') current.tn += 1;
    else current.fn += 1;
    buckets.set(key, current);
  }

  const keys = orderedKeys
    ? orderedKeys.filter((k) => buckets.has(k))
    : Array.from(buckets.keys()).sort((a, b) => a.localeCompare(b));

  return keys.map((key) => {
    const c = buckets.get(key) ?? { tp: 0, fp: 0, tn: 0, fn: 0 };
    const total = c.tp + c.fp + c.tn + c.fn;
    const precision = c.tp + c.fp > 0 ? c.tp / (c.tp + c.fp) : 0;
    const recall = c.tp + c.fn > 0 ? c.tp / (c.tp + c.fn) : 0;
    return {
      key,
      total,
      tp: c.tp,
      fp: c.fp,
      tn: c.tn,
      fn: c.fn,
      precision,
      recall,
    };
  });
}

function formatCategoryLabel(category: string): string {
  if (CATEGORY_LABELS[category]) {
    return CATEGORY_LABELS[category];
  }
  return category
    .split('_')
    .map((part) => (part ? `${part[0].toUpperCase()}${part.slice(1)}` : ''))
    .join(' ');
}

function formatPercent(ratio: number): string {
  return `${(ratio * 100).toFixed(1)}%`;
}

function toSampleEvaluations(
  samples: DatasetSample[],
  metrics: EvalMetrics
): SampleEvaluation[] {
  return samples.map((sample, index) => {
    const row = metrics.perSampleResults[index];
    const predictedScam = row?.predicted === 'scam';
    const isScam = sample.label === 'scam';
    const quadrant: MatrixQuadrant =
      isScam && predictedScam
        ? 'TP'
        : !isScam && predictedScam
          ? 'FP'
          : isScam && !predictedScam
            ? 'FN'
            : 'TN';

    return {
      sample,
      predictedScam,
      score: row?.score ?? 0,
      matchedRuleIds: row?.matchedRuleIds ?? [],
      quadrant,
    };
  });
}

interface RuleCatalogCardProps {
  rule: ScamRule;
  defaultRule?: ScamRule;
  onToggleRule?: (ruleId: string) => void;
  onUpdateRuleWeight?: (ruleId: string, weight: number) => void;
}

const RuleCatalogCard = memo(function RuleCatalogCard({
  rule,
  defaultRule,
  onToggleRule,
  onUpdateRuleWeight,
}: RuleCatalogCardProps) {
  const isHighImpact = HIGH_IMPACT_CATEGORIES.has(rule.category);
  const isModified =
    defaultRule &&
    (defaultRule.enabled !== rule.enabled || defaultRule.weight !== rule.weight);

  return (
    <article
      className={`rounded-md border p-4 transition-colors duration-150 ${
        rule.enabled
          ? 'border-[#9B8662]/30 bg-[#141313] hover:border-[#C7A67B]/60'
          : 'border-[#9B8662]/15 bg-[#141313]/55 opacity-75'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider ${
                isHighImpact
                  ? 'border-[#D97888]/45 bg-[#7B2A3B] text-[#EAE7DF]'
                  : 'border-[#CFA681]/40 bg-[#282728] text-[#CFA681]'
              }`}
            >
              {formatCategoryLabel(rule.category)}
            </span>
            <span className="font-mono text-[11px] text-[#B8B2A7]">{rule.id}</span>
            {isModified && (
              <span className="rounded border border-[#DFC69B]/45 bg-[#282728] px-1.5 py-0.5 font-mono text-[11px] text-[#DFC69B]">
                Edited
              </span>
            )}
          </div>
          <h4 className="mt-2 text-sm font-semibold text-[#EAE7DF]">{rule.name}</h4>
        </div>

        {/* Heritage Luxury Toggle Switch (Forest Green + Light Gold Thumb) */}
        <button
          type="button"
          role="switch"
          aria-checked={rule.enabled}
          aria-label={`Toggle ${rule.name}`}
          onClick={() => onToggleRule?.(rule.id)}
          className={`kl-pressable relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] ${
            rule.enabled
              ? 'border-[#8BA38C]/60 bg-[#214231]'
              : 'border-[#9B8662]/35 bg-[#282728]'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 rounded-full transition-transform duration-200 ${
              rule.enabled
                ? 'translate-x-5 bg-[#DFC69B]'
                : 'translate-x-0.5 bg-[#9B8662]'
            }`}
          />
        </button>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-[#B8B2A7]">{rule.description}</p>

      {/* Weight Calibration Slider */}
      <div className="mt-3.5 border-t border-[#9B8662]/20 pt-3">
        <div className="flex items-center justify-between gap-2 text-xs">
          <label htmlFor={`weight-${rule.id}`} className="font-mono text-[11px] text-[#B8B2A7]">
            Scoring Weight
          </label>
          <span className="font-mono text-xs font-semibold text-[#DFC69B] tabular-nums">
            +{rule.weight} pts
          </span>
        </div>
        <input
          id={`weight-${rule.id}`}
          type="range"
          min={5}
          max={60}
          step={1}
          value={rule.weight}
          disabled={!onUpdateRuleWeight}
          onChange={(e) => onUpdateRuleWeight?.(rule.id, Number(e.target.value))}
          className="kl-range mt-2 w-full"
        />
      </div>

      <p className="mt-3 border-t border-[#9B8662]/18 pt-2.5 text-xs leading-relaxed text-[#B8B2A7]">
        <strong className="mr-1 font-mono text-[11px] uppercase tracking-wider text-[#C7A67B]">
          India Context:
        </strong>
        {rule.indianContext}
      </p>

      <div className="mt-2.5 flex items-center justify-between gap-2 font-mono text-[11px] text-[#B8B2A7] tabular-nums">
        <span>{rule.keywords?.length ?? 0} kw</span>
        <span>{rule.patterns?.length ?? 0} regex</span>
      </div>
    </article>
  );
});

export const RulesEvalLab = memo(function RulesEvalLab({
  rules,
  onToggleRule,
  onUpdateRuleWeight,
  onResetRules,
  evaluateText,
  onLoadInScanner,
}: RulesEvalLabProps) {
  const [benchmarkSplit, setBenchmarkSplit] = useState<BenchmarkSplit>('dev');
  const [threshold, setThreshold] = useState<number>(DEFAULT_THRESHOLD);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [matrixFilter, setMatrixFilter] = useState<MatrixFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedSampleIds, setExpandedSampleIds] = useState<Record<string, boolean>>({});
  const [expandedFailureIds, setExpandedFailureIds] = useState<Record<string, boolean>>({
    FC_001: true,
  });

  const activeDataset = useMemo(
    () => (benchmarkSplit === 'dev' ? DEV_DATASET : HOLDOUT_DATASET),
    [benchmarkSplit]
  );

  const deferredRules = useDeferredValue(rules);
  const deferredThreshold = useDeferredValue(threshold);
  const deferredDataset = useDeferredValue(activeDataset);

  const defaultRuleMap = useMemo(
    () => new Map<string, ScamRule>(defaultCatalogRules.map((rule) => [rule.id, rule])),
    []
  );

  const baseline = useMemo(
    () => evaluateDataset(deferredDataset, defaultCatalogRules, DEFAULT_THRESHOLD),
    [deferredDataset]
  );

  const liveMetrics = useMemo(
    () => evaluateDataset(deferredDataset, deferredRules, deferredThreshold),
    [deferredDataset, deferredRules, deferredThreshold]
  );

  const modifiedRulesCount = useMemo(
    () =>
      deferredRules.filter((rule) => {
        const def = defaultRuleMap.get(rule.id);
        return def && (def.enabled !== rule.enabled || def.weight !== rule.weight);
      }).length,
    [defaultRuleMap, deferredRules]
  );

  const liveEval = useMemo(() => {
    const evaluations = toSampleEvaluations(deferredDataset, liveMetrics);
    return {
      evaluations,
      tp: liveMetrics.confusionMatrix.tp,
      fp: liveMetrics.confusionMatrix.fp,
      fn: liveMetrics.confusionMatrix.fn,
      tn: liveMetrics.confusionMatrix.tn,
      precision: liveMetrics.precision,
      recall: liveMetrics.recall,
      f1: liveMetrics.f1,
      falsePositiveRate: liveMetrics.falsePositiveRate,
      avgLatencyMs: liveMetrics.avgLatencyMs,
      modifiedRules: modifiedRulesCount,
    };
  }, [deferredDataset, liveMetrics, modifiedRulesCount]);

  const languageBreakdown = useMemo(
    () => buildSliceRows(liveEval.evaluations, inferSampleLanguage, LANGUAGE_ORDER),
    [liveEval.evaluations]
  );

  const categoryBreakdown = useMemo(
    () => buildSliceRows(liveEval.evaluations, (sample) => sample.category),
    [liveEval.evaluations]
  );

  const handleSelectSplit = useCallback((split: BenchmarkSplit) => {
    setBenchmarkSplit(split);
    setMatrixFilter('all');
    setSearchQuery('');
    setExpandedSampleIds({});
  }, []);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(rules.map((r) => r.category)));
    return ['all', ...unique];
  }, [rules]);

  const filteredRules = useMemo(() => {
    if (categoryFilter === 'all') return rules;
    return rules.filter((r) => r.category === categoryFilter);
  }, [rules, categoryFilter]);

  const filteredSamples = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return liveEval.evaluations.filter((ev) => {
      if (matrixFilter !== 'all' && ev.quadrant !== matrixFilter) {
        return false;
      }
      if (!q) return true;
      return (
        ev.sample.id.toLowerCase().includes(q) ||
        ev.sample.category.toLowerCase().includes(q) ||
        ev.sample.channel.toLowerCase().includes(q) ||
        ev.sample.text.toLowerCase().includes(q)
      );
    });
  }, [liveEval.evaluations, matrixFilter, searchQuery]);

  const handleToggleSample = useCallback((id: string) => {
    setExpandedSampleIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const handleToggleFailure = useCallback((id: string) => {
    setExpandedFailureIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const handleResetAll = useCallback(() => {
    setThreshold(DEFAULT_THRESHOLD);
    onResetRules?.();
  }, [onResetRules]);

  const handleClearFilters = useCallback(() => {
    setMatrixFilter('all');
    setSearchQuery('');
  }, []);

  const hasCustomized = liveEval.modifiedRules > 0 || threshold !== DEFAULT_THRESHOLD;
  const f1Delta = liveEval.f1 - baseline.f1;

  return (
    <div className="space-y-6">
      {/* Executive Private-Bank Analytics Studio Header & Decision Cutoff */}
      <section
        aria-label="Evaluation Studio Controls"
        className="kl-atelier-card rounded-lg p-5 sm:p-6"
      >
        <div className="flex flex-col gap-4 border-b border-[#9B8662]/24 pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-serif-display text-2xl font-semibold tracking-tight text-[#EAE7DF]">
                Deterministic Rules, Calibration &amp; Confusion Matrix
              </h2>
              <span className="rounded-full border border-[#8BA38C]/40 bg-[#214231] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#EAE7DF] tabular-nums">
                {activeDataset.length} Synthetic Messages &middot; {rules.length} Rules
              </span>
            </div>
            <p className="mt-1 text-xs text-[#B8B2A7]">
              Adjust individual rule weights or the classification cutoff below — precision, recall,
              FPR, and per-slice verdicts recalculate locally using shared{' '}
              <code className="font-mono text-[#DFC69B]">evaluateDataset()</code>.
            </p>

            {/* Dev vs Held-Out Benchmark Switcher */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <div
                role="tablist"
                aria-label="Select Evaluation Benchmark Split"
                className="inline-flex rounded-md border border-[#9B8662]/35 bg-[#141313] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={benchmarkSplit === 'dev'}
                  onClick={() => handleSelectSplit('dev')}
                  className={`kl-pressable min-h-[36px] cursor-pointer rounded px-3 py-1 font-mono text-[11px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] ${
                    benchmarkSplit === 'dev'
                      ? 'bg-[#282728] text-[#DFC69B] shadow-[inset_0_1px_0_rgba(223,198,155,0.2)]'
                      : 'text-[#B8B2A7] hover:text-[#EAE7DF]'
                  }`}
                >
                  Development Corpus (N={DEV_DATASET.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={benchmarkSplit === 'holdout'}
                  onClick={() => handleSelectSplit('holdout')}
                  className={`kl-pressable min-h-[36px] cursor-pointer rounded px-3 py-1 font-mono text-[11px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] ${
                    benchmarkSplit === 'holdout'
                      ? 'bg-[#282728] text-[#DFC69B] shadow-[inset_0_1px_0_rgba(223,198,155,0.2)]'
                      : 'text-[#B8B2A7] hover:text-[#EAE7DF]'
                  }`}
                >
                  Held-Out Benchmark (N={HOLDOUT_DATASET.length})
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-[230px] rounded-md border border-[#9B8662]/28 bg-[#141313] px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <label htmlFor="eval-cutoff-slider" className="font-mono text-[11px] text-[#B8B2A7]">
                  Decision Cutoff
                </label>
                <span className="font-mono text-xs font-semibold text-[#DFC69B] tabular-nums">
                  &ge; {threshold} / 100
                </span>
              </div>
              <input
                id="eval-cutoff-slider"
                type="range"
                min={20}
                max={85}
                step={5}
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))}
                className="kl-range mt-2 w-full"
              />
            </div>

            <button
              type="button"
              onClick={handleResetAll}
              disabled={!hasCustomized}
              className="kl-pressable inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded border border-[#9B8662]/40 bg-[#282728] px-3.5 py-2 text-xs font-medium text-[#EAE7DF] hover:border-[#DFC69B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0 text-[#C7A67B]" aria-hidden="true" />
              <span>Reset Defaults</span>
            </button>
          </div>
        </div>

        {/* Private-Bank KPI Strip with Brushed Bronze Dividers */}
        <div className="mt-5 grid grid-cols-2 divide-y divide-[#9B8662]/22 overflow-hidden rounded-md border border-[#9B8662]/28 bg-[#141313] lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          <div className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#B8B2A7]">
                Precision
              </span>
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#C7A67B]" aria-hidden="true" />
            </div>
            <p className="font-serif-display mt-2 text-3xl font-semibold leading-none text-[#EAE7DF] tabular-nums sm:text-4xl">
              {formatPercent(liveEval.precision)}
            </p>
            <p className="mt-2 font-mono text-[11px] text-[#8BA38C] tabular-nums">
              {liveEval.tp} TP / {liveEval.tp + liveEval.fp} predicted scam
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#B8B2A7]">
                Recall
              </span>
              <Activity className="h-3.5 w-3.5 shrink-0 text-[#8BA38C]" aria-hidden="true" />
            </div>
            <p className="font-serif-display mt-2 text-3xl font-semibold leading-none text-[#EAE7DF] tabular-nums sm:text-4xl">
              {formatPercent(liveEval.recall)}
            </p>
            <p className="mt-2 font-mono text-[11px] text-[#B8B2A7] tabular-nums">
              {liveEval.tp} of {liveEval.tp + liveEval.fn} true scams caught
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#B8B2A7]">
                False Positive Rate
              </span>
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#CFA681]" aria-hidden="true" />
            </div>
            <p className="font-serif-display mt-2 text-3xl font-semibold leading-none text-[#DFC69B] tabular-nums sm:text-4xl">
              {formatPercent(liveEval.falsePositiveRate)}
            </p>
            <p className="mt-2 font-mono text-[11px] text-[#B8B2A7] tabular-nums">
              {liveEval.fp} false alarms on {liveEval.fp + liveEval.tn} legit alerts
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#B8B2A7]">
                F1 &amp; Speed
              </span>
              <Gauge className="h-3.5 w-3.5 shrink-0 text-[#DFC69B]" aria-hidden="true" />
            </div>
            <p className="font-serif-display mt-2 text-3xl font-semibold leading-none text-[#EAE7DF] tabular-nums sm:text-4xl">
              {formatPercent(liveEval.f1)}
            </p>
            <p className="mt-2 font-mono text-[11px] text-[#DFC69B] tabular-nums">
              {liveEval.avgLatencyMs.toFixed(2)} ms avg &middot;{' '}
              {f1Delta === 0
                ? 'baseline parity'
                : `${f1Delta > 0 ? '+' : ''}${(f1Delta * 100).toFixed(1)}% vs base`}
            </p>
          </div>
        </div>

        {/* Honest Benchmark Notice + Scoring Model Disclosure */}
        <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
          <div className="flex items-start gap-2.5 rounded-md border border-[#CFA681]/40 bg-[#141313] p-3.5 text-xs text-[#DFC69B]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#CFA681]" aria-hidden="true" />
            <p className="leading-relaxed">
              Results on curated synthetic benchmark (Dev N={DEV_DATASET.length} / Held-Out N=
              {HOLDOUT_DATASET.length}, cutoff={threshold}). Not a real-world production accuracy
              claim.
            </p>
          </div>
          <div className="rounded-md border border-[#9B8662]/28 bg-[#141313] p-3.5 text-xs text-[#B8B2A7]">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#C7A67B]">
              Scoring Model Disclosure
            </p>
            <p className="mt-1 leading-relaxed">
              First match in high-impact categories (
              <code className="font-mono text-[#EAE7DF]">
                upi_payment, remote_access, credential_harvest, authority
              </code>
              , weight &ge; {SCORING_MODEL.highImpactMinWeight}) receives a{' '}
              <strong className="text-[#DFC69B]">{SCORING_MODEL.highImpactMultiplier}&times;</strong>{' '}
              multiplier; repeat rules in the same category decay (100% &rarr; 60% &rarr; 35%); URL
              cap {SCORING_MODEL.urlScoreCap} pts; Unicode cap {SCORING_MODEL.charAnomalyScoreCap}{' '}
              pts.
            </p>
          </div>
        </div>
      </section>

      {/* Interactive 2x2 Confusion Matrix + Live Sample Drill-Down */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: 2x2 Confusion Matrix */}
        <section
          aria-label="Interactive Confusion Matrix"
          className="kl-atelier-card rounded-lg p-5 sm:p-6 lg:col-span-5"
        >
          <div className="border-b border-[#9B8662]/22 pb-3.5">
            <h3 className="font-serif-display text-xl font-semibold text-[#EAE7DF]">
              2&times;2 Confusion Matrix ({activeDataset.length} Samples)
            </h3>
            <p className="mt-0.5 text-xs text-[#B8B2A7]">
              Select any cell to isolate matching scam or tricky legitimate alerts.
            </p>
          </div>

          <div className="mt-4">
            <div className="mb-2 grid grid-cols-2 gap-2.5 text-center font-mono text-[11px] font-semibold uppercase tracking-wider text-[#C7A67B]">
              <span>Actual: Scam</span>
              <span>Actual: Legit</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {(['TP', 'FP'] as const).map((quad) => {
                const count = quad === 'TP' ? liveEval.tp : liveEval.fp;
                const meta = QUADRANT_META[quad];
                const isSelected = matrixFilter === quad;
                return (
                  <button
                    key={quad}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setMatrixFilter((prev) => (prev === quad ? 'all' : quad))}
                    className={`kl-pressable flex min-h-[112px] cursor-pointer flex-col justify-between rounded-md border p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] ${
                      meta.cellBg
                    } ${isSelected ? meta.selectedRing : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#EAE7DF]">
                        {meta.code}
                      </span>
                      <span className="font-mono text-[11px] uppercase tracking-wider text-[#B8B2A7]">
                        Pred Scam
                      </span>
                    </div>
                    <p
                      className={`font-serif-display text-3xl font-semibold tabular-nums ${meta.textAccent}`}
                    >
                      {count}
                    </p>
                    <p className="text-[11px] text-[#B8B2A7]">{meta.subtitle}</p>
                  </button>
                );
              })}

              {(['FN', 'TN'] as const).map((quad) => {
                const count = quad === 'FN' ? liveEval.fn : liveEval.tn;
                const meta = QUADRANT_META[quad];
                const isSelected = matrixFilter === quad;
                return (
                  <button
                    key={quad}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setMatrixFilter((prev) => (prev === quad ? 'all' : quad))}
                    className={`kl-pressable flex min-h-[112px] cursor-pointer flex-col justify-between rounded-md border p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] ${
                      meta.cellBg
                    } ${isSelected ? meta.selectedRing : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#EAE7DF]">
                        {meta.code}
                      </span>
                      <span className="font-mono text-[11px] uppercase tracking-wider text-[#B8B2A7]">
                        Pred Legit
                      </span>
                    </div>
                    <p
                      className={`font-serif-display text-3xl font-semibold tabular-nums ${meta.textAccent}`}
                    >
                      {count}
                    </p>
                    <p className="text-[11px] text-[#B8B2A7]">{meta.subtitle}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right: Sample Drill-Down Drawer */}
        <section
          aria-label="Evaluation Dataset Sample Drill-Down"
          className="kl-atelier-card flex flex-col rounded-lg p-5 sm:p-6 lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#9B8662]/22 pb-3.5">
            <div>
              <h3 className="font-serif-display text-xl font-semibold text-[#EAE7DF]">
                Inspect {filteredSamples.length} of {activeDataset.length} Messages &middot;{' '}
                <strong className="font-semibold text-[#DFC69B]">
                  {matrixFilter === 'all' ? 'All Corpus Samples' : QUADRANT_META[matrixFilter].label}
                </strong>
              </h3>
              <p className="text-xs text-[#B8B2A7]">
                Click Details to inspect rule attribution or send any message directly to Scanner Lab.
              </p>
            </div>

            {(matrixFilter !== 'all' || searchQuery.trim().length > 0) && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="kl-pressable cursor-pointer rounded border border-[#9B8662]/40 bg-[#282728] px-3 py-1.5 font-mono text-[11px] font-medium text-[#DFC69B] hover:border-[#DFC69B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
              >
                Clear Filters
              </button>
            )}
          </div>

          {/* Search & Quadrant Filter Pills */}
          <div className="mt-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#9B8662]"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Filter corpus samples"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search sample ID, category, SMS/UPI text..."
                className="kl-recessed min-h-[40px] w-full rounded-md py-1.5 pr-3 pl-9 text-xs text-[#EAE7DF] placeholder:text-[#B8B2A7]/70 focus:border-[#C7A67B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['all', 'TP', 'FN', 'FP', 'TN'] as const).map((pill) => {
                const active = matrixFilter === pill;
                return (
                  <button
                    key={pill}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setMatrixFilter(pill)}
                    className={`kl-pressable cursor-pointer rounded border px-2.5 py-1 font-mono text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] ${
                      active
                        ? 'border-[#C7A67B] bg-[#282728] text-[#DFC69B]'
                        : 'border-[#9B8662]/26 bg-[#141313] text-[#B8B2A7] hover:border-[#C7A67B]/60'
                    }`}
                  >
                    {pill === 'all' ? 'All' : pill}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 max-h-[440px] space-y-2.5 overflow-y-auto pr-1">
            {filteredSamples.length === 0 ? (
              <div className="rounded border border-[#9B8662]/22 bg-[#141313] p-5 text-center text-xs text-[#B8B2A7]">
                No dataset records match your current filter. Click Clear Filters to restore all{' '}
                {activeDataset.length} samples.
              </div>
            ) : (
              filteredSamples.map(({ sample, predictedScam, score, quadrant }) => {
                const qMeta = QUADRANT_META[quadrant];
                const isExpanded = Boolean(expandedSampleIds[sample.id]);
                const predictedLabel = predictedScam ? 'scam' : 'legit';
                const isCorrect = predictedLabel === sample.label;
                const detailResult = isExpanded
                  ? evaluateText
                    ? evaluateText(sample.text)
                    : analyzeMessage(sample.text, deferredRules)
                  : null;

                return (
                  <div
                    key={sample.id}
                    className="rounded-md border border-[#9B8662]/25 bg-[#141313] p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold ${qMeta.pillClass}`}
                        >
                          {qMeta.code}
                        </span>
                        <span className="font-mono text-xs font-semibold text-[#DFC69B]">
                          {sample.id}
                        </span>
                        <span className="rounded border border-[#9B8662]/25 bg-[#1D1C1C] px-2 py-0.5 font-mono text-[11px] text-[#B8B2A7]">
                          {inferSampleLanguage(sample)}
                        </span>
                        <span className="rounded border border-[#9B8662]/25 bg-[#1D1C1C] px-2 py-0.5 font-mono text-[11px] text-[#B8B2A7]">
                          {sample.channel}
                        </span>
                        <span className="text-xs font-medium text-[#EAE7DF]">{sample.category}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        {isCorrect ? (
                          <CheckCircle2
                            className="h-4 w-4 shrink-0 text-[#8BA38C]"
                            aria-label="Prediction matches label"
                          />
                        ) : (
                          <XCircle
                            className="h-4 w-4 shrink-0 text-[#D97888]"
                            aria-label="Prediction mismatch"
                          />
                        )}
                        <span className="font-mono text-xs font-semibold text-[#DFC69B] tabular-nums">
                          {score}/100
                        </span>
                      </div>
                    </div>

                    <p className="mt-2 line-clamp-2 font-mono text-[11px] leading-relaxed text-[#B8B2A7]">
                      {sample.text}
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#9B8662]/16 pt-2">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                        <span className="rounded border border-[#9B8662]/25 bg-[#1D1C1C] px-2 py-0.5 text-[#B8B2A7]">
                          True:{' '}
                          <strong className="text-[#EAE7DF] uppercase">{sample.label}</strong>
                        </span>
                        <span className="rounded border border-[#9B8662]/25 bg-[#1D1C1C] px-2 py-0.5 text-[#B8B2A7]">
                          Pred:{' '}
                          <strong
                            className={`uppercase ${
                              predictedScam ? 'text-[#D97888]' : 'text-[#8BA38C]'
                            }`}
                          >
                            {predictedLabel}
                          </strong>
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleSample(sample.id)}
                          aria-expanded={isExpanded}
                          className="kl-pressable inline-flex cursor-pointer items-center gap-1 rounded border border-[#9B8662]/30 bg-[#1D1C1C] px-2.5 py-1 font-mono text-[11px] text-[#B8B2A7] hover:border-[#C7A67B] hover:text-[#EAE7DF]"
                        >
                          <span>{isExpanded ? 'Hide Details' : 'Details'}</span>
                          <ChevronDown
                            aria-hidden="true"
                            className={`h-3 w-3 transition-transform duration-150 ${
                              isExpanded ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        {onLoadInScanner && (
                          <button
                            type="button"
                            onClick={() => onLoadInScanner(sample.text)}
                            className="kl-pressable inline-flex cursor-pointer items-center gap-1 rounded border border-[#9B8662]/45 bg-[#214231] px-2.5 py-1 font-mono text-[11px] font-medium text-[#EAE7DF] hover:border-[#DFC69B]"
                          >
                            <span>Scanner</span>
                            <ArrowUpRight className="h-3 w-3 text-[#DFC69B]" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="kl-accordion-grid" data-open={isExpanded ? 'true' : 'false'}>
                      <div className="kl-accordion-inner">
                        {detailResult && (
                          <div className="mt-2.5 space-y-2 border-t border-[#9B8662]/20 pt-2.5 text-xs">
                            <p className="text-[#B8B2A7]">
                              <strong className="mr-1 font-mono text-[11px] uppercase text-[#C7A67B]">
                                Curator Note:
                              </strong>
                              {sample.notes}
                            </p>
                            {(sample.source || sample.isSynthetic !== undefined) && (
                              <p className="font-mono text-[11px] text-[#B8B2A7]">
                                <strong className="mr-1 uppercase text-[#C7A67B]">
                                  Provenance:
                                </strong>
                                {sample.source ?? 'curated-corpus'}
                                {sample.isSynthetic ? ' · synthetic' : ''}
                              </p>
                            )}
                            <p className="text-[#EAE7DF]">
                              <strong className="mr-1 font-mono text-[11px] uppercase text-[#C7A67B]">
                                Engine Summary:
                              </strong>
                              {detailResult.summary}
                            </p>
                            {detailResult.matchedRules.length > 0 && (
                              <div>
                                <p className="mb-1 font-mono text-[11px] font-semibold tracking-wider uppercase text-[#C7A67B]">
                                  MATCHED RULE REASONING
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {detailResult.matchedRules.map((mr) => (
                                    <span
                                      key={mr.ruleId}
                                      className="rounded border border-[#C7A67B]/35 bg-[#282728] px-2 py-0.5 font-mono text-[11px] text-[#DFC69B]"
                                    >
                                      {mr.ruleId} (+{mr.scoreContribution})
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Per-Language & Per-Category Breakdown Tables */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section
          aria-label="Per-Language Benchmark Breakdown"
          className="kl-atelier-card rounded-lg p-5 sm:p-6 lg:col-span-5"
        >
          <div className="border-b border-[#9B8662]/22 pb-3">
            <h3 className="font-serif-display text-xl font-semibold text-[#EAE7DF]">
              Per-Language FP / FN Breakdown
            </h3>
            <p className="text-xs text-[#B8B2A7]">
              Coverage across English, Devanagari Hindi, and Hinglish messages.
            </p>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left font-mono text-xs tabular-nums">
              <thead>
                <tr className="border-b border-[#9B8662]/25 text-[11px] uppercase text-[#C7A67B]">
                  <th className="py-2 pr-3 font-semibold">Language</th>
                  <th className="px-2 py-2 font-semibold">N</th>
                  <th className="px-2 py-2 font-semibold">TP</th>
                  <th className="px-2 py-2 font-semibold">FP</th>
                  <th className="px-2 py-2 font-semibold">FN</th>
                  <th className="py-2 pl-2 text-right font-semibold">Recall</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#9B8662]/15 text-[#EAE7DF]">
                {languageBreakdown.map((row) => (
                  <tr key={row.key}>
                    <td className="py-2.5 pr-3 font-semibold text-[#DFC69B]">{row.key}</td>
                    <td className="px-2 py-2.5 text-[#B8B2A7]">{row.total}</td>
                    <td className="px-2 py-2.5 text-[#8BA38C]">{row.tp}</td>
                    <td className="px-2 py-2.5 text-[#CFA681]">{row.fp}</td>
                    <td className="px-2 py-2.5 text-[#D97888]">{row.fn}</td>
                    <td className="py-2.5 pl-2 text-right text-[#EAE7DF]">
                      {row.tp + row.fn > 0 ? formatPercent(row.recall) : 'N/A'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section
          aria-label="Per-Category Benchmark Breakdown"
          className="kl-atelier-card rounded-lg p-5 sm:p-6 lg:col-span-7"
        >
          <div className="border-b border-[#9B8662]/22 pb-3">
            <h3 className="font-serif-display text-xl font-semibold text-[#EAE7DF]">
              Per-Category FP / FN Breakdown
            </h3>
            <p className="text-xs text-[#B8B2A7]">
              Pinpoints which scam lures or benign templates generate false positives or misses.
            </p>
          </div>
          <div className="mt-4 max-h-[280px] overflow-x-auto overflow-y-auto pr-1">
            <table className="w-full text-left font-mono text-xs tabular-nums">
              <thead>
                <tr className="border-b border-[#9B8662]/25 text-[11px] uppercase text-[#C7A67B]">
                  <th className="py-2 pr-3 font-semibold">Category</th>
                  <th className="px-2 py-2 font-semibold">N</th>
                  <th className="px-2 py-2 font-semibold">TP</th>
                  <th className="px-2 py-2 font-semibold">TN</th>
                  <th className="px-2 py-2 font-semibold">FP</th>
                  <th className="px-2 py-2 font-semibold">FN</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#9B8662]/15 text-[#EAE7DF]">
                {categoryBreakdown.map((row) => (
                  <tr key={row.key}>
                    <td className="py-2 pr-3 font-sans text-xs font-medium text-[#EAE7DF]">
                      {row.key}
                    </td>
                    <td className="px-2 py-2 text-[#B8B2A7]">{row.total}</td>
                    <td className="px-2 py-2 text-[#8BA38C]">{row.tp}</td>
                    <td className="px-2 py-2 text-[#B8B2A7]">{row.tn}</td>
                    <td className="px-2 py-2 text-[#CFA681]">{row.fp}</td>
                    <td className="px-2 py-2 text-[#D97888]">{row.fn}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Live Ruleset Catalog (Toggle + Weight Slider per Rule) */}
      <section aria-label="Detection Rule Catalog" className="kl-atelier-card rounded-lg p-5 sm:p-6">
        <div className="flex flex-col gap-3 border-b border-[#9B8662]/22 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#C7A67B]" aria-hidden="true" />
            <div>
              <h3 className="font-serif-display text-xl font-semibold text-[#EAE7DF]">
                Active Rule Catalog ({filteredRules.length} of {rules.length})
              </h3>
              <p className="text-xs text-[#B8B2A7]">
                Toggle individual scam detectors or adjust weights cleanly.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Filter className="mr-1 h-3.5 w-3.5 text-[#9B8662]" aria-hidden="true" />
            {categories.map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategoryFilter(cat)}
                  className={`kl-pressable cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] ${
                    active
                      ? 'border-[#C7A67B] bg-[#282728] text-[#DFC69B]'
                      : 'border-[#9B8662]/26 bg-[#141313] text-[#B8B2A7] hover:border-[#C7A67B]/60'
                  }`}
                >
                  {cat === 'all' ? 'All Categories' : formatCategoryLabel(cat)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {filteredRules.map((rule) => (
            <RuleCatalogCard
              key={rule.id}
              rule={rule}
              defaultRule={defaultRuleMap.get(rule.id)}
              onToggleRule={onToggleRule}
              onUpdateRuleWeight={onUpdateRuleWeight}
            />
          ))}
        </div>
      </section>

      {/* Documented Edge & Failure Cases */}
      <section
        aria-label="Documented Failure Cases"
        className="kl-atelier-card rounded-lg p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#9B8662]/22 pb-3.5">
          <div>
            <h3 className="font-serif-display text-xl font-semibold text-[#EAE7DF]">
              Documented Failure Cases &amp; Engineering Limits ({FAILURES.length})
            </h3>
            <p className="text-xs text-[#B8B2A7]">
              Edge-case red-team studies and implemented mitigations.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded border border-[#9B8662]/30 bg-[#141313] px-2.5 py-1 font-mono text-[11px] text-[#B8B2A7]">
            Red-teamed Edge Studies
          </span>
        </div>

        <div className="mt-4 space-y-2.5">
          {FAILURES.map((fc) => {
            const isOpen = Boolean(expandedFailureIds[fc.id]);
            return (
              <div
                key={fc.id}
                className="rounded-md border border-[#9B8662]/28 bg-[#141313]"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => handleToggleFailure(fc.id)}
                  className="kl-pressable flex min-h-[48px] w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#C7A67B]">{fc.id}</span>
                    <span className="text-sm font-semibold text-[#EAE7DF]">{fc.title}</span>
                    <span className="rounded border border-[#8BA38C]/35 bg-[#214231]/65 px-2 py-0.5 font-mono text-[11px] text-[#EAE7DF] uppercase">
                      Expected: {fc.expected}
                    </span>
                    <span className="rounded border border-[#D97888]/40 bg-[#7B2A3B]/65 px-2 py-0.5 font-mono text-[11px] text-[#EAE7DF] uppercase">
                      Naive: {fc.predicted}
                    </span>
                  </div>
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-4 w-4 shrink-0 text-[#C7A67B] transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <div className="kl-accordion-grid" data-open={isOpen ? 'true' : 'false'}>
                  <div className="kl-accordion-inner">
                    <div className="space-y-2.5 border-t border-[#9B8662]/20 px-4 py-3.5 text-xs">
                      <div className="rounded border border-[#9B8662]/20 bg-[#1D1C1C] p-3 font-mono text-[11px] leading-relaxed text-[#EAE7DF]">
                        {fc.sampleText}
                      </div>
                      <p className="leading-relaxed text-[#B8B2A7]">
                        <strong className="mr-1 font-mono uppercase text-[#CFA681]">
                          Root Cause:
                        </strong>
                        {fc.whyItFailed}
                      </p>
                      <p className="rounded border border-[#8BA38C]/30 bg-[#172D22]/65 p-2.5 leading-relaxed text-[#EAE7DF]">
                        <strong className="mr-1 font-mono uppercase text-[#8BA38C]">
                          Mitigation:
                        </strong>
                        {fc.mitigation}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
});

export default RulesEvalLab;
