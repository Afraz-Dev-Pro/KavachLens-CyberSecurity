import { memo, useCallback, useDeferredValue, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Filter,
  FlaskConical,
  Gauge,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  X,
  XCircle,
} from 'lucide-react';
import datasetJson from '../data/dataset.json';
import failureCases from '../data/failureCases';
import defaultCatalogRules from '../data/rules';
import { analyzeMessage } from '../engine/index';
import type {
  AnalysisResult,
  DatasetSample,
  FailureCase,
  RulesEvalLabProps,
  ScamRule,
} from '../types';

type MatrixQuadrant = 'tp' | 'fp' | 'fn' | 'tn';
type MatrixFilter = MatrixQuadrant | 'all';

interface SampleEvaluation {
  sample: DatasetSample;
  result: AnalysisResult;
  predictedScam: boolean;
  quadrant: MatrixQuadrant;
}

const DATASET = datasetJson as DatasetSample[];
const FAILURES = failureCases as FailureCase[];
const DEFAULT_THRESHOLD = 50;

const HIGH_IMPACT_CATEGORIES = new Set<string>([
  'upi_payment',
  'remote_access',
  'credential_harvest',
  'authority',
]);

const CATEGORY_LABELS: Record<string, string> = {
  urgency: 'Urgency & Fear',
  impersonation: 'Brand / Authority',
  authority: 'Police / Govt',
  upi_payment: 'UPI / Collect Trap',
  remote_access: 'Remote APK / RAT',
  credential_harvest: 'Credential / KYC',
  link_deception: 'Link / Domain Spoof',
  obfuscation: 'Char / Script Spoof',
  social_engineering: 'Social Engineering',
  reward_bait: 'Reward / Refund Bait',
};

const QUADRANT_META: Record<
  MatrixQuadrant,
  {
    code: string;
    label: string;
    sublabel: string;
    badge: string;
    tile: string;
    activeTile: string;
    textAccent: string;
  }
> = {
  tp: {
    code: 'TP',
    label: 'True Positive',
    sublabel: 'Scam caught accurately',
    badge: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
    tile: 'border-emerald-500/30 bg-emerald-500/[0.07] hover:border-emerald-400/60 hover:bg-emerald-500/[0.12]',
    activeTile: 'border-emerald-400 bg-emerald-500/[0.16] ring-2 ring-emerald-400/40',
    textAccent: 'text-emerald-300',
  },
  fn: {
    code: 'FN',
    label: 'False Negative',
    sublabel: 'Missed scam (evasion)',
    badge: 'border-rose-500/45 bg-rose-500/12 text-rose-300',
    tile: 'border-rose-500/30 bg-rose-500/[0.07] hover:border-rose-400/60 hover:bg-rose-500/[0.12]',
    activeTile: 'border-rose-400 bg-rose-500/[0.16] ring-2 ring-rose-400/40',
    textAccent: 'text-rose-300',
  },
  fp: {
    code: 'FP',
    label: 'False Positive',
    sublabel: 'Legit alert over-flagged',
    badge: 'border-amber-500/45 bg-amber-500/12 text-amber-300',
    tile: 'border-amber-500/30 bg-amber-500/[0.07] hover:border-amber-400/60 hover:bg-amber-500/[0.12]',
    activeTile: 'border-amber-400 bg-amber-500/[0.16] ring-2 ring-amber-400/40',
    textAccent: 'text-amber-300',
  },
  tn: {
    code: 'TN',
    label: 'True Negative',
    sublabel: 'Legit cleared cleanly',
    badge: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
    tile: 'border-sky-500/30 bg-sky-500/[0.07] hover:border-sky-400/60 hover:bg-sky-500/[0.12]',
    activeTile: 'border-sky-400 bg-sky-500/[0.16] ring-2 ring-sky-400/40',
    textAccent: 'text-sky-300',
  },
};

function formatCategoryLabel(category: string): string {
  if (CATEGORY_LABELS[category]) {
    return CATEGORY_LABELS[category];
  }
  return category
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatPercent(ratio: number): string {
  return `${(ratio * 100).toFixed(1)}%`;
}

function computeBenchmarkSummary(evalRules: ScamRule[], cutoff: number) {
  const defaultMap = new Map<string, ScamRule>(
    defaultCatalogRules.map((r) => [r.id, r])
  );
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  let totalLatencyMs = 0;

  const evaluations: SampleEvaluation[] = DATASET.map((sample) => {
    const result = analyzeMessage(sample.text, evalRules);
    totalLatencyMs += result.latencyMs;
    const predictedScam = result.score >= cutoff;
    const isScam = sample.label === 'scam';

    let quadrant: MatrixQuadrant;
    if (isScam && predictedScam) {
      quadrant = 'tp';
      tp += 1;
    } else if (isScam && !predictedScam) {
      quadrant = 'fn';
      fn += 1;
    } else if (!isScam && predictedScam) {
      quadrant = 'fp';
      fp += 1;
    } else {
      quadrant = 'tn';
      tn += 1;
    }

    return { sample, result, predictedScam, quadrant };
  });

  const precision = tp + fp > 0 ? tp / (tp + fp) : 1;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const falsePositiveRate = fp + tn > 0 ? fp / (fp + tn) : 0;
  const avgLatencyMs = evaluations.length > 0 ? totalLatencyMs / evaluations.length : 0;

  return {
    evaluations,
    tp,
    fp,
    tn,
    fn,
    precision,
    recall,
    f1,
    falsePositiveRate,
    totalLatencyMs,
    avgLatencyMs,
    defaultMap,
  };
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
    <div
      className={`rounded-xl border p-4 transition-[border-color,background-color,opacity] duration-150 ${
        rule.enabled
          ? 'border-[#242D42] bg-[#121826]/70'
          : 'border-[#171D2B] bg-[#05070B] opacity-75'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span translate="no" className="font-mono text-[11px] font-semibold text-sky-300">
              {rule.id}
            </span>
            <span className="rounded border border-[#242D42] bg-[#0D111A] px-2 py-0.5 text-[11px] text-zinc-300">
              {formatCategoryLabel(rule.category)}
            </span>
            {isHighImpact && (
              <span className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-amber-300">
                &middot; 1.6&times; High Impact
              </span>
            )}
            {isModified && (
              <span className="rounded border border-sky-500/35 bg-sky-500/10 px-2 py-0.5 font-mono text-[11px] text-sky-300">
                Tuned
              </span>
            )}
          </div>
          <h4 className="mt-1.5 text-sm font-semibold text-zinc-100">{rule.name}</h4>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={rule.enabled}
          aria-label={`Toggle ${rule.name}`}
          onClick={() => onToggleRule?.(rule.id)}
          className={`kl-pressable inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1 font-mono text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[34px] sm:px-3 ${
            rule.enabled
              ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
              : 'border-[#242D42] bg-[#0D111A] text-zinc-400'
          }`}
        >
          <span
            className={`h-2 w-2 shrink-0 rounded-full transition-colors duration-150 ${
              rule.enabled ? 'bg-emerald-400' : 'bg-zinc-500'
            }`}
            aria-hidden="true"
          />
          {rule.enabled ? 'ON' : 'OFF'}
        </button>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-zinc-400">{rule.description}</p>

      <div className="mt-2.5 rounded-lg border border-[#171D2B] bg-[#05070B] px-3 py-2 text-xs leading-relaxed text-zinc-300">
        <span className="font-mono text-[11px] font-semibold text-zinc-400">
          INDIA CONTEXT:{' '}
        </span>
        {rule.indianContext}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex-1">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor={`weight-${rule.id}`} className="text-zinc-400">
              Rule Weight
            </label>
            <span className="font-mono font-semibold text-zinc-100 tabular-nums">
              {rule.weight}
              {defaultRule && defaultRule.weight !== rule.weight ? (
                <span className="ml-1 text-[11px] text-zinc-400">
                  (def {defaultRule.weight})
                </span>
              ) : null}
            </span>
          </div>
          <input
            id={`weight-${rule.id}`}
            type="range"
            min={0}
            max={100}
            step={5}
            disabled={!rule.enabled}
            value={rule.weight}
            onChange={(e) => onUpdateRuleWeight?.(rule.id, Number(e.target.value))}
            className="mt-1.5 min-h-[28px] w-full cursor-pointer accent-sky-400 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[22px]"
          />
        </div>

        <div className="shrink-0 text-right font-mono text-[11px] text-zinc-400 tabular-nums">
          <div>{rule.keywords?.length ?? 0} kw</div>
          <div>{rule.patterns?.length ?? 0} regex</div>
        </div>
      </div>
    </div>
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
  const [threshold, setThreshold] = useState<number>(DEFAULT_THRESHOLD);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [matrixFilter, setMatrixFilter] = useState<MatrixFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedSampleIds, setExpandedSampleIds] = useState<Record<string, boolean>>({});
  const [expandedFailureIds, setExpandedFailureIds] = useState<Record<string, boolean>>({
    FC_001: true,
  });

  // Keep sliders & toggles 60fps by deferring the 60-sample corpus re-evaluation
  const deferredRules = useDeferredValue(rules);
  const deferredThreshold = useDeferredValue(threshold);
  const deferredEvaluateText = useDeferredValue(evaluateText);

  // Baseline against unmodified catalog defaults at threshold 50 for instant delta readout
  const baseline = useMemo(
    () => computeBenchmarkSummary(defaultCatalogRules, DEFAULT_THRESHOLD),
    []
  );

  // Live benchmark over all 60 dataset samples using deferred rules & threshold
  const liveEval = useMemo(() => {
    const defaultMap = new Map<string, ScamRule>(
      defaultCatalogRules.map((r) => [r.id, r])
    );
    let tp = 0;
    let fp = 0;
    let tn = 0;
    let fn = 0;
    let totalLatencyMs = 0;

    const evaluations: SampleEvaluation[] = DATASET.map((sample) => {
      const result = deferredEvaluateText
        ? deferredEvaluateText(sample.text)
        : analyzeMessage(sample.text, deferredRules);
      totalLatencyMs += result.latencyMs;
      const predictedScam = result.score >= deferredThreshold;
      const isScam = sample.label === 'scam';

      let quadrant: MatrixQuadrant;
      if (isScam && predictedScam) {
        quadrant = 'tp';
        tp += 1;
      } else if (isScam && !predictedScam) {
        quadrant = 'fn';
        fn += 1;
      } else if (!isScam && predictedScam) {
        quadrant = 'fp';
        fp += 1;
      } else {
        quadrant = 'tn';
        tn += 1;
      }

      return { sample, result, predictedScam, quadrant };
    });

    const precision = tp + fp > 0 ? tp / (tp + fp) : 1;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
    const falsePositiveRate = fp + tn > 0 ? fp / (fp + tn) : 0;
    const avgLatencyMs = evaluations.length > 0 ? totalLatencyMs / evaluations.length : 0;

    return {
      evaluations,
      tp,
      fp,
      tn,
      fn,
      precision,
      recall,
      f1,
      falsePositiveRate,
      totalLatencyMs,
      avgLatencyMs,
      defaultMap,
    };
  }, [deferredEvaluateText, deferredRules, deferredThreshold]);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const rule of rules) {
      counts.set(rule.category, (counts.get(rule.category) ?? 0) + 1);
    }
    return Array.from(counts.entries());
  }, [rules]);

  const filteredRules = useMemo(() => {
    if (categoryFilter === 'all') {
      return rules;
    }
    return rules.filter((r) => r.category === categoryFilter);
  }, [categoryFilter, rules]);

  const filteredSamples = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return liveEval.evaluations.filter((entry) => {
      if (matrixFilter !== 'all' && entry.quadrant !== matrixFilter) {
        return false;
      }
      if (!query) {
        return true;
      }
      return (
        entry.sample.id.toLowerCase().includes(query) ||
        entry.sample.category.toLowerCase().includes(query) ||
        entry.sample.channel.toLowerCase().includes(query) ||
        entry.sample.text.toLowerCase().includes(query) ||
        entry.sample.notes.toLowerCase().includes(query)
      );
    });
  }, [liveEval.evaluations, matrixFilter, searchQuery]);

  const enabledRulesCount = useMemo(
    () => rules.filter((r) => r.enabled).length,
    [rules]
  );

  const modifiedRulesCount = useMemo(() => {
    return rules.filter((rule) => {
      const def = liveEval.defaultMap.get(rule.id);
      if (!def) return false;
      return def.enabled !== rule.enabled || def.weight !== rule.weight;
    }).length;
  }, [liveEval.defaultMap, rules]);

  const handleToggleQuadrant = useCallback((quadrant: MatrixQuadrant) => {
    setMatrixFilter((prev) => (prev === quadrant ? 'all' : quadrant));
  }, []);

  const handleResetAll = useCallback(() => {
    setThreshold(DEFAULT_THRESHOLD);
    setCategoryFilter('all');
    setMatrixFilter('all');
    setSearchQuery('');
    onResetRules?.();
  }, [onResetRules]);

  const toggleSampleExpanded = useCallback((id: string) => {
    setExpandedSampleIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const toggleFailureExpanded = useCallback((id: string) => {
    setExpandedFailureIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const precisionDelta = (liveEval.precision - baseline.precision) * 100;
  const recallDelta = (liveEval.recall - baseline.recall) * 100;
  const fprDelta = (liveEval.falsePositiveRate - baseline.falsePositiveRate) * 100;

  return (
    <div className="space-y-5">
      {/* Studio Header & Threshold Calibration Strip */}
      <section
        aria-label="Evaluation Studio Controls"
        className="rounded-xl border border-[#1E2536] bg-[#0D111A] p-4 sm:p-5"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-sky-500/35 bg-sky-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-sky-300">
                <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                ML EVALUATION STUDIO
              </span>
              <span className="rounded-md border border-[#1E2536] bg-[#05070B] px-2 py-0.5 font-mono text-[11px] text-zinc-400 tabular-nums">
                {DATASET.length} Labeled Samples (40 Scam · 20 Legit)
              </span>
              {modifiedRulesCount > 0 || threshold !== DEFAULT_THRESHOLD ? (
                <span className="rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] text-amber-300 tabular-nums">
                  {modifiedRulesCount} rule{modifiedRulesCount === 1 ? '' : 's'} tuned
                </span>
              ) : null}
            </div>
            <h2 className="mt-2 text-[22px] font-semibold tracking-[-0.02em] text-zinc-50 sm:text-2xl">
              Rules Engine &amp; Benchmark Confusion Matrix
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-zinc-400 sm:text-sm">
              Toggle rules, adjust category weights, or calibrate the scam cutoff score to observe
              live precision/recall tradeoffs across the entire offline Indian scam corpus.
            </p>
          </div>

          <div className="flex flex-col gap-3 rounded-lg border border-[#171D2B] bg-[#05070B] p-3 sm:flex-row sm:items-center sm:gap-4">
            <div className="min-w-0 flex-1 sm:w-56">
              <div className="flex items-center justify-between gap-2 text-xs">
                <label htmlFor="eval-threshold-slider" className="font-medium text-zinc-300">
                  Decision Cutoff
                </label>
                <span className="font-mono font-semibold text-sky-300 tabular-nums">
                  &ge; {threshold} / 100
                </span>
              </div>
              <input
                id="eval-threshold-slider"
                type="range"
                min={20}
                max={85}
                step={5}
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))}
                className="mt-2 min-h-[28px] w-full cursor-pointer accent-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[22px]"
              />
              <div className="mt-1 flex justify-between font-mono text-[11px] text-zinc-400 tabular-nums">
                <span>20 Sensitive</span>
                <span>50 Balanced</span>
                <span>85 Strict</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleResetAll}
              className="kl-pressable inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#283249] bg-[#121826] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-[#3A4867] hover:bg-[#172033] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[40px] sm:px-3"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
              <span>Reset Defaults</span>
            </button>
          </div>
        </div>
      </section>

      {/* Executive KPI Ribbon */}
      <section aria-label="Live Evaluation KPIs" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="flex flex-col justify-between rounded-xl border border-[#1E2536] bg-[#0D111A] p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-xs font-medium text-zinc-400">Precision</span>
            {Math.abs(precisionDelta) >= 0.05 ? (
              <span
                className={`whitespace-nowrap rounded px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                  precisionDelta > 0
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-rose-500/15 text-rose-300'
                }`}
              >
                {precisionDelta > 0 ? '+' : ''}
                {precisionDelta.toFixed(1)}%
              </span>
            ) : (
              <span className="whitespace-nowrap rounded bg-[#121826] px-1.5 py-0.5 font-mono text-[11px] text-zinc-400">
                BASELINE
              </span>
            )}
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-zinc-50 tabular-nums sm:text-[28px]">
            {formatPercent(liveEval.precision)}
          </p>
          <p className="mt-1 font-mono text-[11px] text-zinc-400 tabular-nums">
            {liveEval.tp}/{liveEval.tp + liveEval.fp} flagged scam
          </p>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-[#1E2536] bg-[#0D111A] p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-xs font-medium text-zinc-400">Recall</span>
            {Math.abs(recallDelta) >= 0.05 ? (
              <span
                className={`whitespace-nowrap rounded px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                  recallDelta > 0
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-rose-500/15 text-rose-300'
                }`}
              >
                {recallDelta > 0 ? '+' : ''}
                {recallDelta.toFixed(1)}%
              </span>
            ) : (
              <span className="whitespace-nowrap rounded bg-[#121826] px-1.5 py-0.5 font-mono text-[11px] text-zinc-400">
                CATCH RATE
              </span>
            )}
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-zinc-50 tabular-nums sm:text-[28px]">
            {formatPercent(liveEval.recall)}
          </p>
          <p className="mt-1 font-mono text-[11px] text-zinc-400 tabular-nums">
            {liveEval.tp}/{liveEval.tp + liveEval.fn} scams caught
          </p>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-[#1E2536] bg-[#0D111A] p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-xs font-medium text-zinc-400">False Positive</span>
            {Math.abs(fprDelta) >= 0.05 ? (
              <span
                className={`whitespace-nowrap rounded px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                  fprDelta < 0
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-amber-500/15 text-amber-300'
                }`}
              >
                {fprDelta > 0 ? '+' : ''}
                {fprDelta.toFixed(1)}%
              </span>
            ) : (
              <span
                className={`whitespace-nowrap rounded px-1.5 py-0.5 font-mono text-[11px] ${
                  liveEval.falsePositiveRate <= 0.05
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-amber-500/15 text-amber-300'
                }`}
              >
                {liveEval.falsePositiveRate <= 0.05 ? 'LOW NOISE' : 'ELEVATED'}
              </span>
            )}
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-zinc-50 tabular-nums sm:text-[28px]">
            {formatPercent(liveEval.falsePositiveRate)}
          </p>
          <p className="mt-1 font-mono text-[11px] text-zinc-400 tabular-nums">
            {liveEval.fp}/{liveEval.fp + liveEval.tn} legit misfired
          </p>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-[#1E2536] bg-[#0D111A] p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-xs font-medium text-zinc-400">F1 &amp; Speed</span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded bg-sky-500/10 px-1.5 py-0.5 font-mono text-[11px] text-sky-300 tabular-nums">
              <Gauge className="h-3 w-3 shrink-0" aria-hidden="true" />
              {liveEval.avgLatencyMs.toFixed(2)} ms
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-zinc-50 tabular-nums sm:text-[28px]">
            {formatPercent(liveEval.f1)}
          </p>
          <p className="mt-1 font-mono text-[11px] text-zinc-400 tabular-nums">
            {liveEval.totalLatencyMs.toFixed(1)} ms · {enabledRulesCount}/{rules.length} rules
          </p>
        </div>
      </section>

      {/* Main Split: Confusion Matrix (5 cols) + Sample Drill-Down Inspector (7 cols) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Interactive 2x2 Confusion Matrix */}
        <section
          aria-label="Interactive Confusion Matrix"
          className="rounded-xl border border-[#1E2536] bg-[#0D111A] p-4 sm:p-5 xl:col-span-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2536] pb-3">
            <div>
              <h3 className="text-base font-semibold tracking-tight text-zinc-100">
                2&times;2 Confusion Matrix
              </h3>
              <p className="mt-0.5 text-xs text-zinc-400">
                Click any quadrant cell to inspect its matching samples.
              </p>
            </div>
            {matrixFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setMatrixFilter('all')}
                className="kl-pressable inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-md border border-[#283249] bg-[#121826] px-2.5 py-1 font-mono text-[11px] text-zinc-200 hover:border-sky-400/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[32px]"
              >
                <X className="h-3 w-3 shrink-0 text-sky-400" aria-hidden="true" />
                Show All ({DATASET.length})
              </button>
            )}
          </div>

          <div className="mt-4">
            <div className="grid grid-cols-[3.75rem_1fr_1fr] gap-2 text-center sm:grid-cols-[5.5rem_1fr_1fr] sm:gap-2.5">
              <div aria-hidden="true" />
              <div className="rounded-md border border-[#171D2B] bg-[#05070B] px-2 py-1.5 font-mono text-[11px] font-medium text-zinc-300">
                Pred: SCAM
              </div>
              <div className="rounded-md border border-[#171D2B] bg-[#05070B] px-2 py-1.5 font-mono text-[11px] font-medium text-zinc-300">
                Pred: LEGIT
              </div>

              {/* Row 1: Actual SCAM */}
              <div className="flex items-center justify-center rounded-md border border-[#171D2B] bg-[#05070B] px-1.5 py-2 text-center font-mono text-[11px] font-medium text-zinc-300">
                Actual SCAM
              </div>
              {(['tp', 'fn'] as MatrixQuadrant[]).map((quad) => {
                const count = quad === 'tp' ? liveEval.tp : liveEval.fn;
                const meta = QUADRANT_META[quad];
                const isSelected = matrixFilter === quad;
                return (
                  <button
                    key={quad}
                    type="button"
                    onClick={() => handleToggleQuadrant(quad)}
                    aria-pressed={isSelected}
                    className={`kl-pressable flex min-h-[112px] cursor-pointer flex-col justify-between rounded-xl border p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                      isSelected ? meta.activeTile : meta.tile
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        translate="no"
                        className={`rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${meta.badge}`}
                      >
                        {meta.code}
                      </span>
                      <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                        {((count / DATASET.length) * 100).toFixed(0)}%
                      </span>
                    </div>
                    <div className="mt-2">
                      <p className={`font-mono text-2xl font-bold tabular-nums sm:text-3xl ${meta.textAccent}`}>
                        {count}
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-zinc-200">{meta.label}</p>
                      <p className="text-[11px] text-zinc-400">{meta.sublabel}</p>
                    </div>
                  </button>
                );
              })}

              {/* Row 2: Actual LEGIT */}
              <div className="flex items-center justify-center rounded-md border border-[#171D2B] bg-[#05070B] px-1.5 py-2 text-center font-mono text-[11px] font-medium text-zinc-300">
                Actual LEGIT
              </div>
              {(['fp', 'tn'] as MatrixQuadrant[]).map((quad) => {
                const count = quad === 'fp' ? liveEval.fp : liveEval.tn;
                const meta = QUADRANT_META[quad];
                const isSelected = matrixFilter === quad;
                return (
                  <button
                    key={quad}
                    type="button"
                    onClick={() => handleToggleQuadrant(quad)}
                    aria-pressed={isSelected}
                    className={`kl-pressable flex min-h-[112px] cursor-pointer flex-col justify-between rounded-xl border p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                      isSelected ? meta.activeTile : meta.tile
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        translate="no"
                        className={`rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${meta.badge}`}
                      >
                        {meta.code}
                      </span>
                      <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                        {((count / DATASET.length) * 100).toFixed(0)}%
                      </span>
                    </div>
                    <div className="mt-2">
                      <p className={`font-mono text-2xl font-bold tabular-nums sm:text-3xl ${meta.textAccent}`}>
                        {count}
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-zinc-200">{meta.label}</p>
                      <p className="text-[11px] text-zinc-400">{meta.sublabel}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Quadrant Bar */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#171D2B] bg-[#05070B] px-3 py-2 text-xs">
              <div className="flex items-center gap-2 text-zinc-300">
                <Filter className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
                <span>
                  Active Slice:{' '}
                  <strong className="font-semibold text-zinc-100">
                    {matrixFilter === 'all' ? 'All Corpus Samples' : QUADRANT_META[matrixFilter].label}
                  </strong>
                </span>
              </div>
              <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                {filteredSamples.length} / {DATASET.length} visible
              </span>
            </div>
          </div>
        </section>

        {/* Right: Sample Evaluation Inspector Drawer/Panel */}
        <section
          aria-label="Dataset Sample Drill-Down Inspector"
          className="flex flex-col rounded-xl border border-[#1E2536] bg-[#0D111A] p-4 sm:p-5 xl:col-span-7"
        >
          <div className="flex flex-col gap-3 border-b border-[#1E2536] pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-semibold tracking-tight text-zinc-100">
                Dataset Sample Drill-Down
              </h3>
              <p className="mt-0.5 text-xs text-zinc-400">
                Inspect scores, matched heuristics, and jump any sample directly into Tab 1.
              </p>
            </div>

            <div className="relative w-full sm:w-56">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400"
              />
              <input
                type="search"
                name="sampleSearch"
                autoComplete="off"
                spellCheck={false}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, SMS, WhatsApp…"
                aria-label="Filter evaluation samples"
                className="min-h-[44px] w-full rounded-lg border border-[#1E2536] bg-[#05070B] pr-10 pl-8 text-xs text-zinc-100 placeholder:text-zinc-400 focus:border-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[38px]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search query"
                  className="kl-pressable absolute top-1/2 right-1.5 inline-flex min-h-[36px] min-w-[36px] -translate-y-1/2 cursor-pointer items-center justify-center rounded text-zinc-400 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Quadrant Pill Bar + Clear Filters */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by confusion quadrant">
              {(
                [
                  { key: 'all', label: `All (${DATASET.length})` },
                  { key: 'tp', label: `TP (${liveEval.tp})` },
                  { key: 'fn', label: `FN (${liveEval.fn})` },
                  { key: 'fp', label: `FP (${liveEval.fp})` },
                  { key: 'tn', label: `TN (${liveEval.tn})` },
                ] as { key: MatrixFilter; label: string }[]
              ).map((pill) => {
                const active = matrixFilter === pill.key;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setMatrixFilter(pill.key)}
                    aria-pressed={active}
                    className={`kl-pressable min-h-[44px] cursor-pointer rounded-md border px-3 py-1 font-mono text-[11px] font-medium tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[34px] sm:px-2.5 ${
                      active
                        ? 'border-sky-500/50 bg-sky-500/15 text-sky-200'
                        : 'border-[#1E2536] bg-[#05070B] text-zinc-400 hover:border-[#2C3752] hover:text-zinc-200'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            {(matrixFilter !== 'all' || searchQuery.trim() !== '') && (
              <button
                type="button"
                onClick={() => {
                  setMatrixFilter('all');
                  setSearchQuery('');
                }}
                className="kl-pressable inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-md border border-[#283249] bg-[#121826] px-2.5 py-1 text-xs font-medium text-zinc-200 hover:border-sky-400/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[34px]"
              >
                <X className="h-3 w-3 shrink-0 text-sky-400" aria-hidden="true" />
                <span>Clear Filters</span>
              </button>
            )}
          </div>

          {/* Recessed Sample List */}
          <div className="mt-3 max-h-[430px] space-y-2 overflow-y-auto rounded-lg border border-[#171D2B] bg-[#05070B] p-2.5">
            {filteredSamples.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <ShieldCheck className="h-8 w-8 text-zinc-400" aria-hidden="true" />
                <p className="mt-2 text-xs font-medium text-zinc-200">
                  No dataset samples match this filter
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  Clear your search query or select a different confusion matrix cell.
                </p>
              </div>
            ) : (
              filteredSamples.map(({ sample, result, predictedScam, quadrant }) => {
                const qMeta = QUADRANT_META[quadrant];
                const isExpanded = Boolean(expandedSampleIds[sample.id]);
                const predictedLabel = predictedScam ? 'scam' : 'legit';
                const isCorrect = predictedLabel === sample.label;

                return (
                  <div
                    key={sample.id}
                    className="rounded-lg border border-[#1E2536] bg-[#0D111A] p-3 transition-colors duration-150 hover:border-[#2C3752]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          translate="no"
                          className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${qMeta.badge}`}
                        >
                          {isCorrect ? (
                            <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                          ) : (
                            <XCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                          )}
                          {qMeta.code}
                        </span>
                        <span translate="no" className="font-mono text-xs font-semibold text-zinc-100">
                          {sample.id}
                        </span>
                        <span className="rounded border border-[#242D42] bg-[#121826] px-2 py-0.5 font-mono text-[11px] text-zinc-300">
                          {sample.channel}
                        </span>
                        <span className="rounded border border-[#1E2536] bg-[#05070B] px-2 py-0.5 text-[11px] text-zinc-300">
                          {sample.category}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded border border-[#1E2536] bg-[#05070B] px-2 py-0.5 font-mono text-[11px] text-zinc-300">
                          True:{' '}
                          <strong className={sample.label === 'scam' ? 'text-rose-300' : 'text-emerald-300'}>
                            {sample.label}
                          </strong>
                        </span>
                        <span className="rounded border border-[#1E2536] bg-[#05070B] px-2 py-0.5 font-mono text-[11px] text-zinc-300">
                          Pred:{' '}
                          <strong className={predictedScam ? 'text-rose-300' : 'text-emerald-300'}>
                            {predictedLabel}
                          </strong>
                        </span>
                        <span className="font-mono text-xs font-semibold text-zinc-200 tabular-nums">
                          {result.score}/100
                        </span>
                        <button
                          type="button"
                          onClick={() => onLoadInScanner?.(sample.text)}
                          className="kl-pressable inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-md border border-sky-500/35 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-300 hover:bg-sky-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[32px] sm:text-[11px]"
                        >
                          <span>Scanner</span>
                          <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSampleExpanded(sample.id)}
                          aria-expanded={isExpanded}
                          aria-label={isExpanded ? `Collapse ${sample.id}` : `Expand ${sample.id}`}
                          className="kl-pressable inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-md border border-[#1E2536] bg-[#121826] text-zinc-300 hover:border-[#2C3752] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[32px] sm:min-w-[32px]"
                        >
                          <ChevronDown
                            aria-hidden="true"
                            className={`h-3.5 w-3.5 transition-transform duration-150 ${
                              isExpanded ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    <p
                      className={`mt-2 break-words font-mono text-[11px] leading-relaxed text-zinc-300 ${
                        isExpanded ? '' : 'line-clamp-2'
                      }`}
                    >
                      {sample.text}
                    </p>

                    {!isExpanded && result.matchedRules.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {result.matchedRules.slice(0, 3).map((mr) => (
                          <span
                            key={`${sample.id}-preview-${mr.ruleId}`}
                            translate="no"
                            className="rounded border border-[#242D42] bg-[#05070B] px-2 py-0.5 font-mono text-[11px] text-sky-300 tabular-nums"
                          >
                            {mr.ruleId} (+{mr.scoreContribution})
                          </span>
                        ))}
                        {result.matchedRules.length > 3 && (
                          <span className="rounded border border-[#1E2536] bg-[#05070B] px-2 py-0.5 font-mono text-[11px] text-zinc-400 tabular-nums">
                            +{result.matchedRules.length - 3} more
                          </span>
                        )}
                      </div>
                    )}

                    <div className="kl-accordion-grid" data-open={isExpanded ? 'true' : 'false'}>
                      <div className="kl-accordion-inner">
                        <div className="mt-3 space-y-2.5 border-t border-[#1E2536] pt-2.5 text-xs">
                          <div className="grid gap-2 md:grid-cols-2">
                            <p className="text-zinc-300">
                              <strong className="font-medium text-zinc-100">Curator Note:</strong>{' '}
                              {sample.notes}
                            </p>
                            <p className="text-zinc-300">
                              <strong className="font-medium text-zinc-100">Engine Summary:</strong>{' '}
                              {result.summary} ({result.latencyMs.toFixed(2)} ms)
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                            <span className="rounded border border-[#1E2536] bg-[#05070B] px-2 py-0.5 text-zinc-300 tabular-nums">
                              URLs: {result.urls.length} · Char Anomalies: {result.charAnomalies.length}
                            </span>
                          </div>
                          {result.matchedRules.length > 0 && (
                            <div className="space-y-1.5 pt-0.5">
                              <p className="font-mono text-[11px] font-semibold text-zinc-400">
                                MATCHED RULE REASONING ({result.matchedRules.length})
                              </p>
                              <ul className="space-y-1.5">
                                {result.matchedRules.map((mr) => (
                                  <li
                                    key={`${sample.id}-detail-${mr.ruleId}`}
                                    className="rounded-md border border-[#1E2536] bg-[#05070B] p-2.5"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span translate="no" className="font-mono text-[11px] font-semibold text-sky-300">
                                        {mr.ruleId} &middot; {mr.name}
                                      </span>
                                      <span className="font-mono text-[11px] font-semibold text-emerald-300 tabular-nums">
                                        +{mr.scoreContribution} pts
                                      </span>
                                    </div>
                                    <p className="mt-1 text-[11px] leading-relaxed text-zinc-300">
                                      {mr.reason}
                                    </p>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Rule Weight & Toggle Studio */}
      <section
        aria-label="Rule Weight and Toggle Controls"
        className="rounded-xl border border-[#1E2536] bg-[#0D111A] p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 border-b border-[#1E2536] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
              <h3 className="text-base font-semibold tracking-tight text-zinc-100">
                Deterministic Rule Catalog ({enabledRulesCount}/{rules.length} Active)
              </h3>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              Changes sync immediately to Tab 1 (Scanner Lab), Tab 2 (3D Attack Path), and live
              confusion matrix metrics above.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter rules by category">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              aria-pressed={categoryFilter === 'all'}
              className={`kl-pressable min-h-[44px] cursor-pointer rounded-md border px-3 py-1 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[34px] sm:px-2.5 ${
                categoryFilter === 'all'
                  ? 'border-sky-500/50 bg-sky-500/15 text-sky-200'
                  : 'border-[#1E2536] bg-[#05070B] text-zinc-400 hover:border-[#2C3752] hover:text-zinc-200'
              }`}
            >
              All ({rules.length})
            </button>
            {categories.map(([cat, count]) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  aria-pressed={active}
                  className={`kl-pressable min-h-[44px] cursor-pointer rounded-md border px-3 py-1 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[34px] sm:px-2.5 ${
                    active
                      ? 'border-sky-500/50 bg-sky-500/15 text-sky-200'
                      : 'border-[#1E2536] bg-[#05070B] text-zinc-400 hover:border-[#2C3752] hover:text-zinc-200'
                  }`}
                >
                  {formatCategoryLabel(cat)} ({count})
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {filteredRules.map((rule) => (
            <RuleCatalogCard
              key={rule.id}
              rule={rule}
              defaultRule={liveEval.defaultMap.get(rule.id)}
              onToggleRule={onToggleRule}
              onUpdateRuleWeight={onUpdateRuleWeight}
            />
          ))}
        </div>
      </section>

      {/* Honest Limitations & Failure Case Explorer */}
      <section
        aria-label="Honest Limitations and Failure Case Explorer"
        className="rounded-xl border border-[#1E2536] bg-[#0D111A] p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2536] pb-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <h3 className="text-base font-semibold tracking-tight text-zinc-100">
              Documented Failure Cases &amp; Engineering Limits ({FAILURES.length})
            </h3>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[#1E2536] bg-[#05070B] px-2.5 py-1 font-mono text-[11px] text-zinc-400">
            <Activity className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
            100% Honest Heuristic Disclosure
          </span>
        </div>

        <div className="mt-4 space-y-3">
          {FAILURES.map((fc) => {
            const isOpen = Boolean(expandedFailureIds[fc.id]);
            return (
              <div
                key={fc.id}
                className="rounded-xl border border-[#1E2536] bg-[#05070B] p-3.5 transition-colors duration-150 hover:border-[#2C3752]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      translate="no"
                      className="rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-300"
                    >
                      {fc.id}
                    </span>
                    <h4 className="text-sm font-semibold text-zinc-100">{fc.title}</h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-[#242D42] bg-[#0D111A] px-2 py-0.5 font-mono text-[11px] text-zinc-300">
                      Expected: <strong className="text-emerald-300">{fc.expected}</strong>
                    </span>
                    <span className="rounded border border-[#242D42] bg-[#0D111A] px-2 py-0.5 font-mono text-[11px] text-zinc-300">
                      Predicted: <strong className="text-rose-300">{fc.predicted}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => onLoadInScanner?.(fc.sampleText)}
                      className="kl-pressable inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-md border border-sky-500/35 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300 hover:bg-sky-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[34px] sm:px-2.5"
                    >
                      <span>Test Live</span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFailureExpanded(fc.id)}
                      aria-expanded={isOpen}
                      aria-label={isOpen ? `Collapse ${fc.id}` : `Expand ${fc.id}`}
                      className="kl-pressable inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-md border border-[#1E2536] bg-[#121826] text-zinc-300 hover:border-[#2C3752] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[34px] sm:min-w-[34px]"
                    >
                      <ChevronDown
                        aria-hidden="true"
                        className={`h-4 w-4 transition-transform duration-150 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </div>
                </div>

                <div className="kl-accordion-grid" data-open={isOpen ? 'true' : 'false'}>
                  <div className="kl-accordion-inner">
                    <div className="mt-3 space-y-2.5 border-t border-[#171D2B] pt-3">
                      <div className="break-words rounded-lg border border-[#1E2536] bg-[#0D111A] p-3 font-mono text-xs leading-relaxed text-zinc-200">
                        {fc.sampleText}
                      </div>
                      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                        <div className="rounded-lg border border-rose-500/25 bg-rose-500/[0.06] p-3 text-xs">
                          <p className="flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-wider text-rose-300">
                            <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            WHY THE ENGINE MISSED / STRUGGLED
                          </p>
                          <p className="mt-1.5 leading-relaxed text-zinc-300">{fc.whyItFailed}</p>
                        </div>
                        <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] p-3 text-xs">
                          <p className="flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-wider text-emerald-300">
                            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            PLANNED MITIGATION
                          </p>
                          <p className="mt-1.5 leading-relaxed text-zinc-300">{fc.mitigation}</p>
                        </div>
                      </div>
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
