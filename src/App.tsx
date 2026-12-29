import { useMemo, useState } from 'react';
import {
  Activity,
  Box,
  FlaskConical,
  Gauge,
  Shield,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { IndiaActionKit } from './components/IndiaActionKit';
import { PrivacyBadge } from './components/PrivacyBadge';
import { RulesEvalLab } from './components/RulesEvalLab';
import { ScannerLab } from './components/ScannerLab';
import { ThreatScene } from './components/ThreatScene';
import defaultScamRules from './data/rules';
import { analyzeMessage } from './engine/index';
import type { AppTab, RiskLevel, ScamRule } from './types';

  return {
    score: 0,
    level: 'safe',
    latencyMs: 0,
    matchedRules: [],
    highlights: [],
    urls: [],
    charAnomalies: [],
    safeSignals: trimmed
      ? [
          {
            id: 'stub-baseline',
            label: 'Phase 1 Stub Baseline',
            detail: `${enabledCount} rules loaded. Full zero-latency analyzer engine is scheduled for Phase 2.`,
          },
        ]
      : [],
    attackPath: createPlaceholderAttackPath(),
    summary: trimmed
      ? `Phase 1 stub analyzed ${trimmed.length} characters locally with ${enabledCount} rules active.`
      : 'Paste a suspicious SMS, WhatsApp forward, UPI request, or URL to inspect it locally.',
  };
}

const TABS: { id: AppTab; label: string; icon: typeof Activity }[] = [
  { id: 'scanner', label: 'Scanner Lab', icon: Activity },
  { id: 'visualizer', label: '3D Attack Path', icon: Box },
  { id: 'eval', label: 'Rules & Eval Lab', icon: FlaskConical },
  { id: 'action', label: 'India Action Kit', icon: ShieldAlert },
];

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('scanner');
  const [inputText, setInputText] = useState<string>('');
  const [rules, setRules] = useState<ScamRule[]>(defaultScamRules);

  const analysis = useMemo(() => createPlaceholderAnalysis(inputText, rules), [inputText, rules]);
  const privacy = getPrivacyGuardStatus();

  const handleToggleRule = (ruleId: string) => {
    setRules((prev) =>
      prev.map((rule) => (rule.id === ruleId ? { ...rule, enabled: !rule.enabled } : rule))
    );
  };

  const handleUpdateRuleWeight = (ruleId: string, weight: number) => {
    setRules((prev) =>
      prev.map((rule) => (rule.id === ruleId ? { ...rule, weight } : rule))
    );
  };

  const handleResetRules = () => {
    setRules(defaultScamRules);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-900/70 px-6 py-4">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-6 w-6 text-cyan-400" />
            <div>
              <h1 className="text-lg font-semibold tracking-tight">KavachLens</h1>
              <p className="text-xs text-slate-400">
                Offline-First Zero-Latency Indian Scam &amp; Phishing Forensics
              </p>
            </div>
          </div>

          <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            Offline Lock: {privacy.cspEnforced ? 'CSP + Guard Active' : 'Guard Active'}
          </span>
        </div>

        <nav className="mx-auto mt-4 flex max-w-6xl flex-wrap gap-2" aria-label="Workspace Tabs">
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition ${
                  active
                    ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        {activeTab === 'scanner' && (
          <ScannerLab
            inputText={inputText}
            onInputChange={setInputText}
            analysis={analysis}
            rules={rules}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'visualizer' && (
          <ThreatScene analysis={analysis} inputText={inputText} />
        )}

        {activeTab === 'eval' && (
          <RulesEvalLab
            rules={rules}
            onToggleRule={handleToggleRule}
            onUpdateRuleWeight={handleUpdateRuleWeight}
            onResetRules={handleResetRules}
            evaluateText={(text) => createPlaceholderAnalysis(text, rules)}
            onLoadInScanner={(text) => {
              setInputText(text);
              setActiveTab('scanner');
            }}
          />
        )}

        {activeTab === 'action' && (
          <IndiaActionKit analysis={analysis} inputText={inputText} />
        )}
      </main>
    </div>
  );
}

export default App;
