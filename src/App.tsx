import { useCallback, useMemo, useState } from 'react';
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

interface TabConfig {
  id: AppTab;
  label: string;
  mobileLabel: string;
  icon: typeof Activity;
}

const TABS: TabConfig[] = [
  { id: 'scanner', label: 'Scanner Lab', mobileLabel: 'Scanner', icon: Activity },
  { id: 'visualizer', label: '3D Attack Path', mobileLabel: '3D Path', icon: Box },
  { id: 'eval', label: 'Rules & Eval Lab', mobileLabel: 'Rules', icon: FlaskConical },
  { id: 'action', label: 'India Action Kit', mobileLabel: 'Action Kit', icon: ShieldAlert },
];

const RISK_STYLES: Record<
  RiskLevel,
  { badge: string; dot: string; label: string }
> = {
  safe: {
    badge: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200',
    dot: 'bg-emerald-400',
    label: 'Safe',
  },
  caution: {
    badge: 'border-yellow-500/40 bg-yellow-500/10 text-yellow-200',
    dot: 'bg-yellow-400',
    label: 'Caution',
  },
  suspicious: {
    badge: 'border-amber-500/45 bg-amber-500/15 text-amber-200',
    dot: 'bg-amber-400',
    label: 'Suspicious',
  },
  critical: {
    badge: 'border-rose-500/50 bg-rose-500/15 text-rose-200',
    dot: 'bg-rose-500',
    label: 'Critical Threat',
  },
};

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('scanner');
  const [inputText, setInputText] = useState<string>('');
  const [activeRules, setActiveRules] = useState<ScamRule[]>(defaultScamRules);

  const analysisResult = useMemo(
    () => analyzeMessage(inputText, activeRules),
    [inputText, activeRules]
  );

  const enabledRuleCount = useMemo(
    () => activeRules.filter((rule) => rule.enabled).length,
    [activeRules]
  );

  const handleToggleRule = (ruleId: string) => {
    setActiveRules((prev) =>
      prev.map((rule) => (rule.id === ruleId ? { ...rule, enabled: !rule.enabled } : rule))
    );
  };

  const handleUpdateRuleWeight = (ruleId: string, weight: number) => {
    setActiveRules((prev) =>
      prev.map((rule) => (rule.id === ruleId ? { ...rule, weight } : rule))
    );
  };

  const handleResetRules = () => {
    setActiveRules(defaultScamRules);
  };

  const evaluateWithActiveRules = useCallback(
    (text: string) => analyzeMessage(text, activeRules),
    [activeRules]
  );

  const riskStyle = RISK_STYLES[analysisResult.level];

  return (
    <div className="min-h-screen bg-slate-950 pb-20 text-slate-100 md:pb-10">
      {/* Global Sticky Cyber-Glassmorphic Header */}
      <header className="sticky top-0 z-40 border-b border-cyan-500/15 bg-slate-950/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-400/40 bg-cyan-500/10 shadow-[0_0_24px_rgba(34,211,238,0.2)]">
              <Shield className="h-5 w-5 text-cyan-300" />
              <ShieldCheck className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full bg-slate-950 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold tracking-tight text-white sm:text-lg">
                KavachLens
              </h1>
              <p className="truncate text-xs text-cyan-200/75">
                Client-Side Indian Scam Shield
              </p>
            </div>
          </div>

          <PrivacyBadge
            lastLatencyMs={analysisResult.latencyMs}
            activeRuleCount={enabledRuleCount}
          />
        </div>

        {/* Desktop / Tablet Segmented Tab Bar */}
        <div className="hidden border-t border-slate-800/70 md:block">
          <nav
            aria-label="Workspace Tabs"
            className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-2.5"
          >
            <div className="flex items-center gap-2">
              {TABS.map(({ id, label, icon: Icon }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                      isActive
                        ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-100 shadow-[0_0_18px_rgba(34,211,238,0.16)]'
                        : 'border-slate-800/90 bg-slate-900/50 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2.5 text-xs">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-medium ${riskStyle.badge}`}
              >
                <span className={`h-2 w-2 rounded-full ${riskStyle.dot}`} />
                {riskStyle.label}: {analysisResult.score}/100
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-800 bg-slate-900/70 px-2.5 py-1 font-mono text-slate-300">
                <Gauge className="h-3.5 w-3.5 text-cyan-400" />
                {analysisResult.latencyMs.toFixed(2)} ms
              </span>
            </div>
          </nav>
        </div>
      </header>

      {/* Mobile Compact Live Verdict Strip */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 pt-3 text-xs md:hidden">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium ${riskStyle.badge}`}
        >
          <span className={`h-2 w-2 rounded-full ${riskStyle.dot}`} />
          {riskStyle.label} ({analysisResult.score}/100)
        </span>
        <span className="inline-flex items-center gap-1 font-mono text-slate-400">
          <Gauge className="h-3.5 w-3.5 text-cyan-400" />
          {analysisResult.latencyMs.toFixed(2)} ms · {enabledRuleCount} rules
        </span>
      </div>

      {/* Active Tab Content */}
      <main className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-6">
        {activeTab === 'scanner' && (
          <ScannerLab
            inputText={inputText}
            onInputChange={setInputText}
            analysis={analysisResult}
            rules={activeRules}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'visualizer' && (
          <ThreatScene
            result={analysisResult}
            inputText={inputText}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'eval' && (
          <RulesEvalLab
            rules={activeRules}
            onToggleRule={handleToggleRule}
            onUpdateRuleWeight={handleUpdateRuleWeight}
            onResetRules={handleResetRules}
            evaluateText={(text) => analyzeMessage(text, activeRules)}
            onLoadInScanner={(text) => {
              setInputText(text);
              setActiveTab('scanner');
            }}
          />
        )}

        {activeTab === 'action' && (
          <IndiaActionKit analysis={analysisResult} inputText={inputText} />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-cyan-500/20 bg-slate-950/95 backdrop-blur-xl md:hidden"
      >
        {TABS.map(({ id, mobileLabel, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition ${
                isActive
                  ? 'border-t-2 border-cyan-400 bg-cyan-500/10 text-cyan-200'
                  : 'border-t-2 border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate">{mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default App;
