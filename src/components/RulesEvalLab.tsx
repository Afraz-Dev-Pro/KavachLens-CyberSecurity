// TODO(Member 2): Replace this stub with the Rules & Evaluation Lab dashboard.
import type { DatasetSample, RulesEvalLabProps } from '../types';
import datasetJson from '../data/dataset.json';
import failureCases from '../data/failureCases';

const dataset = datasetJson as DatasetSample[];

export function RulesEvalLab({
  rules,
  onToggleRule,
  onResetRules,
}: RulesEvalLabProps) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">
            Rules &amp; Evaluation Lab (Stub)
          </h2>
          <p className="text-sm text-slate-400">
            Placeholder module owned by Member 2. Active rules: {rules.filter((r) => r.enabled).length}/{rules.length} | Dataset samples: {dataset.length} | Failure cases: {failureCases.length}
          </p>
        </div>
        {onResetRules && (
          <button
            type="button"
            onClick={onResetRules}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/50"
          >
            Reset Rules
          </button>
        )}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {rules.map((rule) => (
          <button
            key={rule.id}
            type="button"
            onClick={() => onToggleRule(rule.id)}
            className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-left transition hover:border-cyan-500/40"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs text-cyan-400">{rule.id}</span>
              <span className="text-xs text-slate-400">
                {rule.enabled ? 'ON' : 'OFF'} ({rule.weight})
              </span>
            </div>
            <p className="mt-1 text-sm font-medium text-slate-200">{rule.name}</p>
          </button>
        ))}
      </div>
    </section>
  );
}

export default RulesEvalLab;
