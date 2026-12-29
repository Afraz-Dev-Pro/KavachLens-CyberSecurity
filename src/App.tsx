import { Suspense, lazy, useCallback, useDeferredValue, useMemo, useState } from 'react';
import {
  Activity,
  Box,
  FlaskConical,
  Gauge,
  ShieldAlert,
} from 'lucide-react';
import { IndiaActionKit } from './components/IndiaActionKit';
import { PrivacyBadge } from './components/PrivacyBadge';
import { RulesEvalLab } from './components/RulesEvalLab';
import { ScannerLab } from './components/ScannerLab';
import defaultScamRules from './data/rules';
import { analyzeMessage } from './engine/index';
import type { AppTab, RiskLevel, ScamRule } from './types';

const ThreatScene = lazy(() => import('./components/ThreatScene'));

const preloadThreatScene = () => {
  void import('./components/ThreatScene');
};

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
    badge: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
    dot: 'bg-emerald-400',
    label: 'Safe',
  },
  caution: {
    badge: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
    dot: 'bg-amber-400',
    label: 'Caution',
  },
  suspicious: {
    badge: 'border-orange-500/45 bg-orange-500/15 text-orange-300',
    dot: 'bg-orange-400',
    label: 'Suspicious',
  },
  critical: {
    badge: 'border-rose-500/50 bg-rose-500/15 text-rose-300',
    dot: 'bg-rose-500',
    label: 'Critical',
  },
};

function KavachShieldMark() {
  return (
    <svg
      viewBox="0 0 36 36"
      className="h-9 w-9 shrink-0"
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="34"
        height="34"
        rx="9"
        fill="#0D111A"
        stroke="#283249"
        strokeWidth="1.2"
      />
      <path
        d="M18 6.5L27 10.2V17.4C27 22.8 23.1 27.6 18 29.5C12.9 27.6 9 22.8 9 17.4V10.2L18 6.5Z"
        fill="#081424"
        stroke="#38BDF8"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle
        cx="18"
        cy="17.5"
        r="4.2"
        fill="none"
        stroke="#10B981"
        strokeWidth="1.5"
      />
      <circle cx="18" cy="17.5" r="1.5" fill="#38BDF8" />
    </svg>
  );
}

function ThreatSceneSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading 3D Attack Path Visualizer"
      className="space-y-4 rounded-xl border border-[#1E2536] bg-[#0D111A] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-6 w-64 rounded bg-[#121826]" />
          <div className="h-4 w-80 max-w-full rounded bg-[#090D15]" />
        </div>
        <div className="h-8 w-44 rounded-lg bg-[#121826]" />
      </div>
      <div className="kavach-grid-bg flex h-80 items-center justify-center rounded-lg border border-[#1E2536] bg-[#05070B] sm:h-96">
        <div className="flex items-center gap-2 rounded-lg border border-[#1E2536] bg-[#0D111A] px-3.5 py-2 font-mono text-xs text-zinc-300">
          <Box className="h-4 w-4 text-sky-400" aria-hidden="true" />
          Initializing 3D / 2D Kill-Chain Renderer...
        </div>
      </div>
    </div>
  );
}

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('scanner');
  const [inputText, setInputText] = useState<string>('');
  const [activeRules, setActiveRules] = useState<ScamRule[]>(defaultScamRules);

  const deferredInputText = useDeferredValue(inputText);
  const deferredRules = useDeferredValue(activeRules);

  const analysisResult = useMemo(
    () => analyzeMessage(deferredInputText, deferredRules),
    [deferredInputText, deferredRules]
  );

  const enabledRuleCount = useMemo(
    () => activeRules.filter((rule) => rule.enabled).length,
    [activeRules]
  );

  const handleToggleRule = useCallback((ruleId: string) => {
    setActiveRules((prev) =>
      prev.map((rule) => (rule.id === ruleId ? { ...rule, enabled: !rule.enabled } : rule))
    );
  }, []);

  const handleUpdateRuleWeight = useCallback((ruleId: string, weight: number) => {
    setActiveRules((prev) =>
      prev.map((rule) => (rule.id === ruleId ? { ...rule, weight } : rule))
    );
  }, []);

  const handleResetRules = useCallback(() => {
    setActiveRules(defaultScamRules);
  }, []);

  const evaluateWithActiveRules = useCallback(
    (text: string) => analyzeMessage(text, activeRules),
    [activeRules]
  );

  const handleLoadInScanner = useCallback((text: string) => {
    setInputText(text);
    setActiveTab('scanner');
  }, []);

  const riskStyle = RISK_STYLES[analysisResult.level];

  return (
    <div className="min-h-screen bg-[#07090E] pb-24 text-zinc-100 md:pb-12">
      <a
        href="#main-content"
        className="kl-pressable pointer-events-none fixed left-4 top-3 z-50 min-h-[44px] -translate-y-24 rounded-lg border border-sky-400 bg-[#0D111A] px-4 py-2.5 text-xs font-semibold text-zinc-50 opacity-0 shadow-lg focus:pointer-events-auto focus:translate-y-0 focus:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
      >
        Skip to main content
      </a>

      {/* Precision Obsidian Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-[#1E2536] bg-[#07090E]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <KavachShieldMark />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1
                  translate="no"
                  className="truncate text-base font-semibold tracking-tight text-zinc-50 sm:text-lg"
                >
                  KavachLens
                </h1>
                <span className="hidden rounded border border-[#283249] bg-[#0D111A] px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-300 sm:inline-block">
                  OFFLINE ENGINE
                </span>
              </div>
              <p className="truncate text-xs text-zinc-400">
                Client-Side Indian Scam Shield
              </p>
            </div>
          </div>

          <PrivacyBadge
            lastLatencyMs={analysisResult.latencyMs}
            activeRuleCount={enabledRuleCount}
          />
        </div>

        {/* Desktop Tactile Segmented Tab Navigation + Telemetry Strip */}
        <div className="hidden border-t border-[#161B28] md:block">
          <nav
            aria-label="Workspace Tabs"
            className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-2"
          >
            <div className="inline-flex items-center gap-1 rounded-xl border border-[#1E2536] bg-[#05070B] p-1">
              {TABS.map(({ id, label, icon: Icon }) => {
                const isActive = activeTab === id;
                const isVisualizer = id === 'visualizer';
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    onMouseEnter={isVisualizer ? preloadThreatScene : undefined}
                    onFocus={isVisualizer ? preloadThreatScene : undefined}
                    aria-current={isActive ? 'page' : undefined}
                    className={`kl-pressable inline-flex min-h-[34px] cursor-pointer items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                      isActive
                        ? 'border border-[#2C3752] bg-[#121826] text-zinc-50 shadow-sm'
                        : 'border border-transparent text-zinc-400 hover:bg-[#0D111A] hover:text-zinc-200'
                    }`}
                  >
                    <Icon
                      aria-hidden="true"
                      className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-sky-400' : 'text-zinc-400'}`}
                    />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono font-medium tabular-nums ${riskStyle.badge}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${riskStyle.dot}`} aria-hidden="true" />
                {riskStyle.label} · {analysisResult.score}/100
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#1E2536] bg-[#0D111A] px-2.5 py-1 font-mono text-zinc-300 tabular-nums">
                <Gauge className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
                {analysisResult.latencyMs.toFixed(2)} ms
              </span>
            </div>
          </nav>
        </div>
      </header>

      {/* Mobile Compact Telemetry Strip */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 pt-3 text-xs md:hidden">
        <span
          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono font-medium tabular-nums ${riskStyle.badge}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${riskStyle.dot}`} aria-hidden="true" />
          {riskStyle.label} ({analysisResult.score}/100)
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono text-zinc-400 tabular-nums">
          <Gauge className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
          {analysisResult.latencyMs.toFixed(2)} ms · {enabledRuleCount} rules
        </span>
      </div>

      {/* Main Workspace */}
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-7xl px-4 py-4 focus:outline-none sm:px-6 sm:py-6"
      >
        <div key={activeTab} className="kl-panel-enter">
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
            <Suspense fallback={<ThreatSceneSkeleton />}>
              <ThreatScene
                result={analysisResult}
                inputText={inputText}
                onNavigateTab={setActiveTab}
              />
            </Suspense>
          )}

          {activeTab === 'eval' && (
            <RulesEvalLab
              rules={activeRules}
              onToggleRule={handleToggleRule}
              onUpdateRuleWeight={handleUpdateRuleWeight}
              onResetRules={handleResetRules}
              evaluateText={evaluateWithActiveRules}
              onLoadInScanner={handleLoadInScanner}
            />
          )}

          {activeTab === 'action' && (
            <IndiaActionKit analysis={analysisResult} inputText={inputText} />
          )}
        </div>
      </main>

      {/* Mobile Bottom Instrument Dock */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-[#1E2536] bg-[#07090E]/95 backdrop-blur-md md:hidden"
      >
        {TABS.map(({ id, mobileLabel, icon: Icon }) => {
          const isActive = activeTab === id;
          const isVisualizer = id === 'visualizer';
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              onTouchStart={isVisualizer ? preloadThreatScene : undefined}
              onFocus={isVisualizer ? preloadThreatScene : undefined}
              aria-current={isActive ? 'page' : undefined}
              className={`kl-pressable flex min-h-[56px] cursor-pointer flex-col items-center justify-center gap-1 border-t-2 px-1 py-2 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400 ${
                isActive
                  ? 'border-sky-400 bg-[#0D111A] text-zinc-50'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Icon
                aria-hidden="true"
                className={`h-4 w-4 shrink-0 ${isActive ? 'text-sky-400' : 'text-zinc-400'}`}
              />
              <span className="truncate">{mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default App;
