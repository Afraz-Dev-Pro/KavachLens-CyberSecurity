import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Filter,
  FlaskConical,
  Lock,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import datasetJson from '../data/dataset.json';
import failureCases from '../data/failureCases';
import defaultCatalogRules from '../data/rules';
import { analyzeMessage } from '../engine/index';
import type {
  AnalysisResult,
  DatasetSample,
  RiskLevel,
  RuleCategory,
  RulesEvalLabProps,
  SampleChannel,
  SampleLabel,
  ScamRule,
} from '../types';

const DATASET = datasetJson as DatasetSample[];

type MatrixQuadrant = 'tp' | 'fp' | 'fn' | 'tn';

interface EvaluatedSampleEntry {
  sample: DatasetSample;
  analysis: AnalysisResult;
  predicted: SampleLabel;
  quadrant: MatrixQuadrant;
  correct: boolean;
}

const DEFAULT_THRESHOLD = 50;

const CATEGORY_LABELS: Record<string, string> = {
  all: 'All Categories',
  upi_payment: 'UPI / QR Payment',
  urgency: 'Urgency',
  authority: 'Authority',
  impersonation: 'Impersonation',
  remote_access: 'Remote Access',
  link_deception: 'URL Deception',
  obfuscation: 'Obfuscation',
  credential_harvest: 'Credential Harvest',
  reward_lure: 'Reward / Task Lure',
};

const HIGH_IMPACT_CATEGORIES = new Set<RuleCategory>([
  'upi_payment',
  'remote_access',
  'credential_harvest',
  'authority',
]);

const RISK_PILL_STYLES: Record<RiskLevel, string> = {
  safe: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  caution: 'border-yellow-500/40 bg-yellow-500/10 text-yellow-300',
  suspicious: 'border-amber-500/45 bg-amber-500/15 text-amber-300',
  critical: 'border-rose-500/50 bg-rose-500/15 text-rose-300',
};

const CHANNEL_BADGE_STYLES: Record<SampleChannel, string> = {
  SMS: 'border-sky-500/35 bg-sky-500/10 text-sky-300',
  WhatsApp: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
  UPI: 'border-violet-500/35 bg-violet-500/10 text-violet-300',
  Email: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
  Call: 'border-rose-500/35 bg-rose-500/10 text-rose-300',
};

const QUADRANT_META: Record<
  MatrixQuadrant,
  {
    shortLabel: string;
    title: string;
    subtitle: string;
    cardStyle: string;
    activeStyle: string;
    badgeStyle: string;
  }
> = {
  tp: {
    shortLabel: 'TP',
    title: 'True Positives',
    subtitle: 'Scam caught as Scam',
    cardStyle:
      'border-emerald-500/30 bg-emerald-500/5 hover:border-emerald-400/60 hover:bg-emerald-500/10',
    activeStyle:
      'border-emerald-400 bg-emerald-500/20 shadow-[0_0_24px_rgba(16,185,129,0.2)] ring-1 ring-emerald-400/60',
    badgeStyle: 'text-emerald-300',
  },
  fn: {
    shortLabel: 'FN',
    title: 'False Negatives',
    subtitle: 'Scam missed as Legit',
    cardStyle:
      'border-amber-500/30 bg-amber-500/5 hover:border-amber-400/60 hover:bg-amber-500/10',
    activeStyle:
      'border-amber-400 bg-amber-500/20 shadow-[0_0_24px_rgba(245,158,11,0.2)] ring-1 ring-amber-400/60',
    badgeStyle: 'text-amber-300',
  },
  fp: {
    shortLabel: 'FP',
    title: 'False Positives',
    subtitle: 'Legit flagged as Scam',
    cardStyle:
      'border-rose-500/30 bg-rose-500/5 hover:border-rose-400/60 hover:bg-rose-500/10',
    activeStyle:
      'border-rose-400 bg-rose-500/20 shadow-[0_0_24px_rgba(244,63,94,0.2)] ring-1 ring-rose-400/60',
    badgeStyle: 'text-rose-300',
  },
  tn: {
    shortLabel: 'TN',
    title: 'True Negatives',
    subtitle: 'Legit cleared safely',
    cardStyle:
      'border-cyan-500/30 bg-cyan-500/5 hover:border-cyan-400/60 hover:bg-cyan-500/10',
    activeStyle:
      'border-cyan-400 bg-cyan-500/20 shadow-[0_0_24px_rgba(34,211,238,0.2)] ring-1 ring-cyan-400/60',
    badgeStyle: 'text-cyan-300',
  },
};

function formatPercent(ratio: number): string {
  return `${(ratio * 100).toFixed(1)}%`;
}

export function RulesEvalLab({
  rules,
  onToggleRule,
  onUpdateRuleWeight,
  onResetRules,
  evaluateText,
  onLoadInScanner,
}: RulesEvalLabProps) {
  const [threshold, setThreshold] = useState<number>(DEFAULT_THRESHOLD);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [matrixFilter, setMatrixFilter] = useState<MatrixQuadrant | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedSampleIds, setExpandedSampleIds] = useState<Record<string, boolean>>({});
  const [expandedFailureIds, setExpandedFailureIds] = useState<Record<string, boolean>>({
    FC_001: true,
  });

  const defaultRuleMap = useMemo(() => {
    const map = new Map<string, ScamRule>();
    for (const rule of defaultCatalogRules) {
      map.set(rule.id, rule);
    }
    return map;
  }, []);

  const evaluation = useMemo(() => {
    const startMs = performance.now();
    let tp = 0;
    let fp = 0;
    let tn = 0;
    let fn = 0;

    const entries: EvaluatedSampleEntry[] = DATASET.map((sample) => {
      const analysis = evaluateText
        ? evaluateText(sample.text)
        : analyzeMessage(sample.text, rules);
      const predicted: SampleLabel = analysis.score >= threshold ? 'scam' : 'legit';
      const correct = predicted === sample.label;

      let quadrant: MatrixQuadrant;
      if (sample.label === 'scam' && predicted === 'scam') {
        quadrant = 'tp';
        tp += 1;
      } else if (sample.label === 'legit' && predicted === 'scam') {
        quadrant = 'fp';
        fp += 1;
      } else if (sample.label === 'legit' && predicted === 'legit') {
        quadrant = 'tn';
        tn += 1;
      } else {
        quadrant = 'fn';
        fn += 1;
      }

      return { sample, analysis, predicted, quadrant, correct };
    });

    const totalLatencyMs = Math.max(0, performance.now() - startMs);
    const avgLatencyMs = DATASET.length > 0 ? totalLatencyMs / DATASET.length : 0;
    const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
    const falsePositiveRate = fp + tn > 0 ? fp / (fp + tn) : 0;

    return {
      entries,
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
    };
  }, [evaluateText, rules, threshold]);

  const ruleCategories = useMemo(() => {
    const seen = new Set<string>();
    for (const rule of rules) {
      seen.add(rule.category);
    }
    return ['all', ...Array.from(seen)];
  }, [rules]);

  const filteredRules = useMemo(() => {
    if (categoryFilter === 'all') return rules;
    return rules.filter((rule) => rule.category === categoryFilter);
  }, [rules, categoryFilter]);

  const customizedCount = useMemo(() => {
    return rules.filter((rule) => {
      const def = defaultRuleMap.get(rule.id);
      if (!def) return false;
      return def.enabled !== rule.enabled || def.weight !== rule.weight;
    }).length;
  }, [rules, defaultRuleMap]);

  const filteredEntries = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return evaluation.entries.filter((entry) => {
      if (matrixFilter !== 'all' && entry.quadrant !== matrixFilter) return false;
      if (!needle) return true;
      return (
        entry.sample.id.toLowerCase().includes(needle) ||
        entry.sample.category.toLowerCase().includes(needle) ||
        entry.sample.channel.toLowerCase().includes(needle) ||
        entry.sample.text.toLowerCase().includes(needle) ||
        entry.analysis.matchedRules.some((mr) => mr.ruleId.toLowerCase().includes(needle))
      );
    });
  }, [evaluation.entries, matrixFilter, searchQuery]);

  const handleToggleQuadrant = (quadrant: MatrixQuadrant) => {
    setMatrixFilter((prev) => (prev === quadrant ? 'all' : quadrant));
  };

  const handleResetAll = () => {
    onResetRules?.();
    setThreshold(DEFAULT_THRESHOLD);
    setCategoryFilter('all');
    setMatrixFilter('all');
    setSearchQuery('');
  };

  const toggleSampleExpanded = (sampleId: string) => {
    setExpandedSampleIds((prev) => ({ ...prev, [sampleId]: !prev[sampleId] }));
  };

  const toggleFailureExpanded = (failureId: string) => {
    setExpandedFailureIds((prev) => ({ ...prev, [failureId]: !prev[failureId] }));
  };

  const activeRuleCount = rules.filter((rule) => rule.enabled).length;

  return (
    <div className="space-y-6">
      {/* Top Banner + Live KPI Strip */}
      <section className="rounded-2xl border border-cyan-500/20 bg-slate-900/65 p-5 shadow-xl shadow-black/30 backdrop-blur-xl">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-cyan-400/40 bg-cyan-500/15 text-cyan-300">
                <FlaskConical className="h-4 w-4" />
              </span>
              <h2 className="text-lg font-bold tracking-tight text-white sm:text-xl">
                Rules &amp; Evaluation Lab
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-200">
                <Lock className="h-3 w-3 text-emerald-300" />
                {DATASET.length} samples · 100% local · 0 bytes sent
              </span>
            </div>
            <p className="text-xs text-slate-400 sm:text-sm">
              Live synchronous benchmark across {activeRuleCount}/{rules.length} active Indian scam rules. Toggle rules, tune weights, or adjust the cutoff to inspect precision/recall trade-offs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2">
              <label
                htmlFor="eval-threshold-slider"
                className="text-xs font-medium text-slate-300 whitespace-nowrap"
              >
                Scam Cutoff
              </label>
              <input
                id="eval-threshold-slider"
                type="range"
                min={20}
                max={85}
                step={5}
                value={threshold}
                onChange={(event) => setThreshold(Number(event.target.value))}
                aria-label="Binary classification score cutoff threshold"
                className="h-1.5 w-24 cursor-pointer accent-cyan-400 sm:w-28"
              />
              <span className="min-w-[3.2rem] rounded-md border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 text-center font-mono text-xs font-semibold text-cyan-200">
                ≥ {threshold}
              </span>
            </div>

            <button
              type="button"
              onClick={handleResetAll}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Defaults
              {(customizedCount > 0 || threshold !== DEFAULT_THRESHOLD) && (
                <span className="ml-0.5 rounded-full bg-cyan-500/20 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
                  {customizedCount + (threshold !== DEFAULT_THRESHOLD ? 1 : 0)}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Live KPI Strip */}
        <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-xl border border-slate-800/90 bg-slate-950/70 p-3.5">
            <dt className="flex items-center justify-between text-xs text-slate-400">
              <span>Precision</span>
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            </dt>
            <dd className="mt-1.5 font-mono text-2xl font-bold text-emerald-300">
              {formatPercent(evaluation.precision)}
            </dd>
            <p className="mt-0.5 font-mono text-[11px] text-slate-500">
              {evaluation.tp} / {evaluation.tp + evaluation.fp} flagged valid
            </p>
          </div>

          <div className="rounded-xl border border-slate-800/90 bg-slate-950/70 p-3.5">
            <dt className="flex items-center justify-between text-xs text-slate-400">
              <span>Recall</span>
              <BarChart3 className="h-3.5 w-3.5 text-cyan-400" />
            </dt>
            <dd className="mt-1.5 font-mono text-2xl font-bold text-cyan-300">
              {formatPercent(evaluation.recall)}
            </dd>
            <p className="mt-0.5 font-mono text-[11px] text-slate-500">
              {evaluation.tp} / {evaluation.tp + evaluation.fn} scams caught
            </p>
          </div>

          <div className="rounded-xl border border-slate-800/90 bg-slate-950/70 p-3.5">
            <dt className="flex items-center justify-between text-xs text-slate-400">
              <span>F1 Score</span>
              <FlaskConical className="h-3.5 w-3.5 text-indigo-400" />
            </dt>
            <dd className="mt-1.5 font-mono text-2xl font-bold text-slate-100">
              {formatPercent(evaluation.f1)}
            </dd>
            <p className="mt-0.5 font-mono text-[11px] text-slate-500">
              Harmonic P/R balance
            </p>
          </div>

          <div className="rounded-xl border border-slate-800/90 bg-slate-950/70 p-3.5">
            <dt className="flex items-center justify-between text-xs text-slate-400">
              <span>False Positive Rate</span>
              <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
            </dt>
            <dd
              className={`mt-1.5 font-mono text-2xl font-bold ${
                evaluation.falsePositiveRate === 0 ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {formatPercent(evaluation.falsePositiveRate)}
            </dd>
            <p className="mt-0.5 font-mono text-[11px] text-slate-500">
              {evaluation.fp} / {evaluation.fp + evaluation.tn} legit flagged
            </p>
          </div>

          <div className="col-span-2 rounded-xl border border-slate-800/90 bg-slate-950/70 p-3.5 sm:col-span-1">
            <dt className="flex items-center justify-between text-xs text-slate-400">
              <span>Eval Latency</span>
              <Clock className="h-3.5 w-3.5 text-cyan-400" />
            </dt>
            <dd className="mt-1.5 font-mono text-2xl font-bold text-cyan-200">
              {evaluation.avgLatencyMs.toFixed(2)} ms
            </dd>
            <p className="mt-0.5 font-mono text-[11px] text-slate-500">
              avg · {evaluation.totalLatencyMs.toFixed(2)} ms total
            </p>
          </div>
        </dl>
      </section>

      {/* Clickable 2x2 Confusion Matrix + Interactive Rule Controls */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Confusion Matrix */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/65 p-5 backdrop-blur-xl xl:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Interactive 2×2 Confusion Matrix
              </h3>
              <p className="text-xs text-slate-400">
                Click any quadrant to filter the Sample Inspector below.
              </p>
            </div>
            {matrixFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setMatrixFilter('all')}
                className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-cyan-400/50 hover:text-cyan-200"
              >
                Show All ({DATASET.length})
              </button>
            )}
          </div>

          <div className="mt-4">
            <div className="mb-2 grid grid-cols-[3.75rem_1fr_1fr] gap-2 text-center text-[10px] font-medium uppercase tracking-wider text-slate-400 sm:grid-cols-[5.5rem_1fr_1fr] sm:text-[11px]">
              <div />
              <div>Predicted Scam</div>
              <div>Predicted Legit</div>
            </div>

            <div className="space-y-2">
              {/* Row 1: Actual Scam */}
              <div className="grid grid-cols-[3.75rem_1fr_1fr] items-stretch gap-2 sm:grid-cols-[5.5rem_1fr_1fr]">
                <div className="flex items-center justify-end pr-1.5 text-right text-[10px] font-medium uppercase tracking-wider text-slate-400 sm:pr-2 sm:text-[11px]">
                  Actual Scam
                </div>
                {(['tp', 'fn'] as MatrixQuadrant[]).map((quad) => {
                  const meta = QUADRANT_META[quad];
                  const count = evaluation[quad];
                  const isActive = matrixFilter === quad;
                  const pct = DATASET.length > 0 ? (count / DATASET.length) * 100 : 0;
                  return (
                    <button
                      key={quad}
                      type="button"
                      onClick={() => handleToggleQuadrant(quad)}
                      aria-pressed={isActive}
                      className={`rounded-xl border p-2.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:p-3.5 ${
                        isActive ? meta.activeStyle : meta.cardStyle
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`font-mono text-xs font-bold ${meta.badgeStyle}`}>
                          {meta.shortLabel}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {pct.toFixed(1)}%
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-2xl font-bold text-white">{count}</p>
                      <p className="mt-0.5 text-[11px] text-slate-300">{meta.title}</p>
                      <p className="text-[10px] text-slate-400">{meta.subtitle}</p>
                    </button>
                  );
                })}
              </div>

              {/* Row 2: Actual Legit */}
              <div className="grid grid-cols-[3.75rem_1fr_1fr] items-stretch gap-2 sm:grid-cols-[5.5rem_1fr_1fr]">
                <div className="flex items-center justify-end pr-1.5 text-right text-[10px] font-medium uppercase tracking-wider text-slate-400 sm:pr-2 sm:text-[11px]">
                  Actual Legit
                </div>
                {(['fp', 'tn'] as MatrixQuadrant[]).map((quad) => {
                  const meta = QUADRANT_META[quad];
                  const count = evaluation[quad];
                  const isActive = matrixFilter === quad;
                  const pct = DATASET.length > 0 ? (count / DATASET.length) * 100 : 0;
                  return (
                    <button
                      key={quad}
                      type="button"
                      onClick={() => handleToggleQuadrant(quad)}
                      aria-pressed={isActive}
                      className={`rounded-xl border p-2.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:p-3.5 ${
                        isActive ? meta.activeStyle : meta.cardStyle
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`font-mono text-xs font-bold ${meta.badgeStyle}`}>
                          {meta.shortLabel}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {pct.toFixed(1)}%
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-2xl font-bold text-white">{count}</p>
                      <p className="mt-0.5 text-[11px] text-slate-300">{meta.title}</p>
                      <p className="text-[10px] text-slate-400">{meta.subtitle}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3 text-xs text-slate-400">
            <span className="font-semibold text-slate-200">Scoring note:</span>{' '}
            Categories <span className="font-mono text-cyan-300">upi_payment</span>,{' '}
            <span className="font-mono text-cyan-300">remote_access</span>,{' '}
            <span className="font-mono text-cyan-300">credential_harvest</span>, and{' '}
            <span className="font-mono text-cyan-300">authority</span> apply a{' '}
            <span className="font-mono text-slate-200">1.6×</span> first-hit multiplier inside the engine alongside URL anatomy and Unicode X-Ray signals.
          </div>
        </section>

        {/* Rule Controls */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/65 p-5 backdrop-blur-xl xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-cyan-300" />
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Explainable Rule Controls ({activeRuleCount}/{rules.length} active)
                </h3>
                <p className="text-xs text-slate-400">
                  Toggle detection rules or tune point weights to observe real-time confusion-matrix shifts.
                </p>
              </div>
            </div>
          </div>

          {/* Category Filter Pills */}
          <div
            role="group"
            aria-label="Filter rules by category"
            className="mt-3.5 flex flex-wrap gap-1.5"
          >
            {ruleCategories.map((cat) => {
              const selected = categoryFilter === cat;
              const count =
                cat === 'all'
                  ? rules.length
                  : rules.filter((r) => r.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  aria-pressed={selected}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                    selected
                      ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  {CATEGORY_LABELS[cat] ?? cat} ({count})
                </button>
              );
            })}
          </div>

          {/* Rule List */}
          <div className="mt-4 grid max-h-[28rem] gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
            {filteredRules.map((rule) => {
              const defaultRule = defaultRuleMap.get(rule.id);
              const isModified =
                defaultRule !== undefined &&
                (defaultRule.enabled !== rule.enabled || defaultRule.weight !== rule.weight);
              const isHighImpact = HIGH_IMPACT_CATEGORIES.has(rule.category);

              return (
                <div
                  key={rule.id}
                  className={`rounded-xl border p-3.5 transition ${
                    rule.enabled
                      ? 'border-slate-800 bg-slate-950/75 hover:border-cyan-500/35'
                      : 'border-slate-800/60 bg-slate-950/35 opacity-70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate font-mono text-[11px] font-semibold text-cyan-300">
                          {rule.id}
                        </span>
                        {isModified && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                            Tuned
                          </span>
                        )}
                      </div>
                      <h4 className="mt-1 text-xs font-semibold text-slate-100">
                        {rule.name}
                      </h4>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={rule.enabled}
                      aria-label={`Toggle ${rule.name}`}
                      onClick={() => onToggleRule(rule.id)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                        rule.enabled
                          ? 'border-cyan-400/60 bg-cyan-500/30'
                          : 'border-slate-700 bg-slate-800'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full transition ${
                          rule.enabled
                            ? 'translate-x-4 bg-cyan-300'
                            : 'translate-x-0.5 bg-slate-400'
                        }`}
                      />
                    </button>
                  </div>

                  <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-slate-400">
                    {rule.description}
                  </p>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5">
                    <span className="rounded-md border border-slate-800 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                      {rule.category}
                      {isHighImpact ? ' · 1.6×' : ''}
                    </span>

                    <div className="flex items-center gap-2">
                      <label
                        htmlFor={`weight-${rule.id}`}
                        className="sr-only"
                      >
                        Weight for {rule.name}
                      </label>
                      <input
                        id={`weight-${rule.id}`}
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={rule.weight}
                        disabled={!onUpdateRuleWeight}
                        onChange={(event) =>
                          onUpdateRuleWeight?.(rule.id, Number(event.target.value))
                        }
                        className="h-1.5 w-20 cursor-pointer accent-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
                      />
                      <span className="w-8 text-right font-mono text-xs font-semibold text-slate-200">
                        {rule.weight}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Filtered Sample Inspector */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/65 p-5 backdrop-blur-xl">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Filter className="h-4 w-4 text-cyan-300" />
              <h3 className="text-sm font-semibold text-white">
                Filtered Sample Inspector
              </h3>
              <span className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-0.5 font-mono text-xs text-slate-300">
                {filteredEntries.length} / {DATASET.length} shown
              </span>
              {matrixFilter !== 'all' && (
                <span
                  className={`rounded-full border border-slate-700 bg-slate-950 px-2.5 py-0.5 font-mono text-xs font-semibold ${QUADRANT_META[matrixFilter].badgeStyle}`}
                >
                  Filter: {QUADRANT_META[matrixFilter].title}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Inspect ground truth, live analyzer score, matched rules, and URL/Unicode telemetry for each anonymized message.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search ID, text, or rule..."
                aria-label="Search evaluation samples"
                className="w-full rounded-xl border border-slate-800 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none"
              />
            </div>

            {(matrixFilter !== 'all' || searchQuery.trim() !== '') && (
              <button
                type="button"
                onClick={() => {
                  setMatrixFilter('all');
                  setSearchQuery('');
                }}
                className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-400/50 hover:text-cyan-200"
              >
                Show All
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 space-y-2.5">
          {filteredEntries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/50 p-8 text-center text-xs text-slate-400">
              No samples match the active confusion-matrix or search filter.
            </div>
          ) : (
            filteredEntries.map(({ sample, analysis, predicted, quadrant, correct }) => {
              const isExpanded = Boolean(expandedSampleIds[sample.id]);
              return (
                <article
                  key={sample.id}
                  className="rounded-xl border border-slate-800/90 bg-slate-950/75 transition hover:border-slate-700"
                >
                  <div className="flex flex-col gap-3 p-3.5 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-cyan-300">
                          {sample.id}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${CHANNEL_BADGE_STYLES[sample.channel]}`}
                        >
                          {sample.channel}
                        </span>
                        <span className="rounded-full border border-slate-800 bg-slate-900 px-2 py-0.5 text-[11px] text-slate-300">
                          {sample.category}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 font-mono text-[11px] font-semibold ${QUADRANT_META[quadrant].badgeStyle}`}
                        >
                          {correct ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5" />
                          )}
                          {QUADRANT_META[quadrant].shortLabel}
                        </span>
                      </div>

                      <p className="line-clamp-2 text-xs text-slate-200 sm:text-sm">
                        {sample.text}
                      </p>

                      {analysis.matchedRules.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {analysis.matchedRules.slice(0, 4).map((mr) => (
                            <span
                              key={`${sample.id}-${mr.ruleId}`}
                              className="rounded-md border border-slate-800 bg-slate-900/90 px-2 py-0.5 font-mono text-[10px] text-slate-300"
                            >
                              {mr.ruleId} (+{mr.scoreContribution})
                            </span>
                          ))}
                          {analysis.matchedRules.length > 4 && (
                            <span className="rounded-md border border-slate-800 bg-slate-900/90 px-2 py-0.5 font-mono text-[10px] text-slate-400">
                              +{analysis.matchedRules.length - 4} more
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2.5 lg:justify-end">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] text-slate-300">
                          True:{' '}
                          <strong
                            className={
                              sample.label === 'scam' ? 'text-rose-300' : 'text-emerald-300'
                            }
                          >
                            {sample.label}
                          </strong>
                        </span>
                        <span className="rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] text-slate-300">
                          Pred:{' '}
                          <strong
                            className={
                              predicted === 'scam' ? 'text-rose-300' : 'text-emerald-300'
                            }
                          >
                            {predicted}
                          </strong>
                        </span>
                        <span
                          className={`rounded-lg border px-2 py-1 font-mono text-xs font-semibold ${RISK_PILL_STYLES[analysis.level]}`}
                        >
                          {analysis.score}/100
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {onLoadInScanner && (
                          <button
                            type="button"
                            onClick={() => onLoadInScanner(sample.text)}
                            className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] font-medium text-cyan-200 transition hover:bg-cyan-500/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                          >
                            <ExternalLink className="h-3 w-3" />
                            Scanner
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleSampleExpanded(sample.id)}
                          aria-expanded={isExpanded}
                          aria-label={`Toggle forensic details for ${sample.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition hover:border-slate-600 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                        >
                          Details
                          {isExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="space-y-3 border-t border-slate-800/80 bg-slate-900/40 p-4 text-xs">
                      <div>
                        <p className="font-semibold text-slate-300">Full Anonymized Message</p>
                        <p className="mt-1 rounded-lg border border-slate-800 bg-slate-950 p-2.5 font-mono text-xs leading-relaxed text-slate-100 break-words">
                          {sample.text}
                        </p>
                      </div>

                      <div className="grid gap-3 md:grid-cols-2">
                        <div>
                          <p className="font-semibold text-slate-300">Curator Notes</p>
                          <p className="mt-1 text-slate-400">{sample.notes}</p>
                        </div>
                        <div>
                          <p className="font-semibold text-slate-300">Engine Summary</p>
                          <p className="mt-1 text-slate-400">
                            {analysis.summary} ({analysis.latencyMs.toFixed(3)} ms)
                          </p>
                        </div>
                      </div>

                      {analysis.matchedRules.length > 0 && (
                        <div>
                          <p className="font-semibold text-slate-300">Matched Rule Reasoning</p>
                          <ul className="mt-1.5 space-y-1.5">
                            {analysis.matchedRules.map((mr) => (
                              <li
                                key={`${sample.id}-detail-${mr.ruleId}`}
                                className="rounded-lg border border-slate-800/80 bg-slate-950/70 p-2.5"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-mono font-semibold text-cyan-300">
                                    {mr.ruleId} · {mr.name}
                                  </span>
                                  <span className="font-mono text-amber-300">
                                    +{mr.scoreContribution} pts
                                  </span>
                                </div>
                                <p className="mt-1 text-slate-400">{mr.reason}</p>
                                {mr.matchedText.length > 0 && (
                                  <p className="mt-1 font-mono text-[11px] text-slate-300">
                                    Matched: {mr.matchedText.join(' | ')}
                                  </p>
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {(analysis.urls.length > 0 ||
                        analysis.charAnomalies.length > 0 ||
                        analysis.safeSignals.length > 0) && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {analysis.urls.map((u, idx) => (
                            <span
                              key={`${sample.id}-url-${idx}`}
                              className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 font-mono text-[11px] text-amber-200"
                            >
                              URL: {u.domain} ({u.flags.join(', ') || 'clean'})
                            </span>
                          ))}
                          {analysis.charAnomalies.map((ca, idx) => (
                            <span
                              key={`${sample.id}-char-${idx}`}
                              className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 font-mono text-[11px] text-rose-200"
                            >
                              {ca.codePoint} ({ca.type})
                            </span>
                          ))}
                          {analysis.safeSignals.map((sig) => (
                            <span
                              key={`${sample.id}-safe-${sig.id}`}
                              className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] text-emerald-200"
                            >
                              Safe Cue: {sig.label}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </section>

      {/* Honest Failure Cases Section */}
      <section className="rounded-2xl border border-amber-500/25 bg-slate-900/65 p-5 backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-400" />
            <div>
              <h3 className="text-sm font-semibold text-white">
                Honest Failure Cases &amp; Borderline Near-Misses ({failureCases.length})
              </h3>
              <p className="text-xs text-slate-400">
                Transparent audit of real False Negatives and near-miss boundaries where deterministic regex heuristics struggle.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {failureCases.map((fc) => {
            const isOpen = Boolean(expandedFailureIds[fc.id]);
            return (
              <article
                key={fc.id}
                className="rounded-xl border border-slate-800 bg-slate-950/75"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <button
                    type="button"
                    onClick={() => toggleFailureExpanded(fc.id)}
                    aria-expanded={isOpen}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <span className="shrink-0 rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono text-xs font-semibold text-amber-300">
                      {fc.id}
                    </span>
                    <span className="min-w-0 flex-1 text-xs font-semibold text-slate-100 sm:text-sm">
                      {fc.title}
                    </span>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                  </button>

                  <div className="flex items-center gap-2 text-xs">
                    <span className="rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 text-[11px] text-slate-300">
                      Expected:{' '}
                      <strong
                        className={
                          fc.expected === 'scam' ? 'text-rose-300' : 'text-emerald-300'
                        }
                      >
                        {fc.expected}
                      </strong>
                    </span>
                    <span className="rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 text-[11px] text-slate-300">
                      Predicted:{' '}
                      <strong
                        className={
                          fc.predicted === 'scam' ? 'text-rose-300' : 'text-emerald-300'
                        }
                      >
                        {fc.predicted}
                      </strong>
                    </span>
                    {onLoadInScanner && (
                      <button
                        type="button"
                        onClick={() => onLoadInScanner(fc.sampleText)}
                        className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-200 transition hover:bg-cyan-500/20"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Scanner
                      </button>
                    )}
                  </div>
                </div>

                {isOpen && (
                  <div className="space-y-3 border-t border-slate-800/80 bg-slate-900/40 p-4 text-xs">
                    <div>
                      <p className="font-semibold text-slate-300">Sample Message</p>
                      <p className="mt-1 rounded-lg border border-slate-800 bg-slate-950 p-2.5 font-mono text-xs text-slate-200 break-words">
                        {fc.sampleText}
                      </p>
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="rounded-lg border border-rose-500/20 bg-rose-500/5 p-3">
                        <p className="font-semibold text-rose-300">Root Cause (Why It Failed)</p>
                        <p className="mt-1 leading-relaxed text-slate-300">{fc.whyItFailed}</p>
                      </div>
                      <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">
                        <p className="font-semibold text-emerald-300">Planned Mitigation</p>
                        <p className="mt-1 leading-relaxed text-slate-300">{fc.mitigation}</p>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default RulesEvalLab;
