// TODO(Member 3): Replace this stub with the live Scanner Lab forensics workbench.
import type { ScannerLabProps } from '../types';

export function ScannerLab({
  inputText,
  onInputChange,
  analysis,
  rules,
  onNavigateTab,
}: ScannerLabProps) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">
            Live Scam Scanner (Stub)
          </h2>
          <p className="text-sm text-slate-400">
            Placeholder module owned by Member 3. Loaded rules: {rules.length} | Current score: {analysis.score}/100 ({analysis.level})
          </p>
        </div>
        {onNavigateTab && (
          <button
            type="button"
            onClick={() => onNavigateTab('visualizer')}
            className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20"
          >
            Inspect 3D Attack Path
          </button>
        )}
      </div>

      <textarea
        value={inputText}
        onChange={(event) => onInputChange(event.target.value)}
        rows={5}
        placeholder="Paste suspicious Indian SMS, WhatsApp forward, UPI prompt, or URL here..."
        className="mt-4 w-full rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
      />

      <p className="mt-3 text-xs text-slate-400">{analysis.summary}</p>
    </section>
  );
}

export default ScannerLab;
