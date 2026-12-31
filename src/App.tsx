import { Suspense, lazy, useCallback, useDeferredValue, useMemo, useState } from 'react';
import { PhoneCall, Radar, Shield, SlidersHorizontal } from 'lucide-react';
import {
  analyzeMessage,
  createIdleFileAnalysis,
  getTrustLevelLabel,
  mapFileResultToAnalysis,
} from './engine';
import { PrivacyBadge } from './components/PrivacyBadge';
import { ScannerLab } from './components/ScannerLab';
import { RulesEvalLab } from './components/RulesEvalLab';
import { IndiaActionKit } from './components/IndiaActionKit';
import defaultScamRules from './data/rules';
import type {
  ActiveScanSource,
  AppTab,
  FileXrayResult,
  RiskLevel,
  ScamRule,
} from './types';

const loadThreatScene = () => import('./components/ThreatScene');
const ThreatScene = lazy(loadThreatScene);

const preloadThreatScene = () => {
  void loadThreatScene();
};

interface TabConfig {
  id: AppTab;
  label: string;
  shortLabel: string;
  icon: typeof Shield;
}

const TABS: TabConfig[] = [
  { id: 'scanner', label: 'Scanner Lab', shortLabel: 'Scanner', icon: Shield },
  { id: 'visualizer', label: '3D Attack Path', shortLabel: '3D Path', icon: Radar },
  { id: 'eval', label: 'Rules & Eval Lab', shortLabel: 'Eval Lab', icon: SlidersHorizontal },
  { id: 'action', label: 'India Action Kit', shortLabel: 'Action Kit', icon: PhoneCall },
];

const RISK_STYLES: Record<RiskLevel, { badge: string; dot: string }> = {
  safe: {
    badge: 'border-[#8BA38C]/45 bg-[#214231] text-[#EAE7DF]',
    dot: 'bg-[#8BA38C]',
  },
  caution: {
    badge: 'border-[#CFA681]/45 bg-[#282728] text-[#CFA681]',
    dot: 'bg-[#CFA681]',
  },
  suspicious: {
    badge: 'border-[#C76B53]/55 bg-[#6D3628]/70 text-[#EAE7DF]',
    dot: 'bg-[#C76B53]',
  },
  critical: {
    badge: 'border-[#D97888]/55 bg-[#7B2A3B] text-[#EAE7DF]',
    dot: 'bg-[#D97888]',
  },
};

function KavachShieldMark() {
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#9B8662]/50 bg-[#214231] shadow-[inset_0_1px_0_rgba(223,198,155,0.22)]">
      <svg viewBox="0 0 36 36" className="h-6 w-6" fill="none" aria-hidden="true">
        <path
          d="M18 3.25L6.25 7.8V16.8C6.25 24.1 11.2 30.35 18 32.75C24.8 30.35 29.75 24.1 29.75 16.8V7.8L18 3.25Z"
          fill="#172D22"
          stroke="#DFC69B"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M18 7.2L10 10.3V16.7C10 21.85 13.4 26.35 18 28.15C22.6 26.35 26 21.85 26 16.7V10.3L18 7.2Z"
          stroke="#9B8662"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        <circle cx="18" cy="17.5" r="3.4" stroke="#C7A67B" strokeWidth="1.4" />
        <path
          d="M18 11.8V13.8M18 21.2V23.2M12.3 17.5H14.3M21.7 17.5H23.7"
          stroke="#DFC69B"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

function ThreatSceneSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading 3D Attack-Path Visualizer"
      className="flex min-h-[520px] flex-col items-center justify-center rounded-lg border border-[#9B8662]/28 bg-[#1D1C1C] p-6 text-center"
    >
      <div className="h-9 w-9 animate-spin rounded-full border-2 border-[#C7A67B] border-t-transparent" />
      <p className="font-serif-display mt-4 text-lg font-semibold text-[#EAE7DF]">
        Preparing Architectural 3D Threat Vault
      </p>
      <p className="mt-1 text-xs text-[#B8B2A7]">
        Zero network requests &middot; Local Three.js WebGL context
      </p>
    </div>
  );
}

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('scanner');
  const [scannerMode, setScannerMode] = useState<ActiveScanSource>('message');
  const [inputText, setInputText] = useState<string>('');
  const [fileResult, setFileResult] = useState<FileXrayResult | null>(null);
  const [activeRules, setActiveRules] = useState<ScamRule[]>(defaultScamRules);

  const deferredInputText = useDeferredValue(inputText);
  const deferredRules = useDeferredValue(activeRules);

  const messageAnalysis = useMemo(
    () => analyzeMessage(deferredInputText, deferredRules),
    [deferredInputText, deferredRules]
  );

  const fileAnalysis = useMemo(
    () => (fileResult ? mapFileResultToAnalysis(fileResult) : createIdleFileAnalysis()),
    [fileResult]
  );

  const activeAnalysis = scannerMode === 'file' ? fileAnalysis : messageAnalysis;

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
    setScannerMode('message');
    setActiveTab('scanner');
  }, []);

  const isFileStandby = scannerMode === 'file' && fileResult === null;
  const riskLabel = isFileStandby
    ? 'AWAITING FILE'
    : getTrustLevelLabel(activeAnalysis.level, activeAnalysis.inspectionLimited);

  const pillColors = isFileStandby
    ? {
        badge: 'border-[#9B8662]/45 bg-[#282728] text-[#B8B2A7]',
        dot: 'bg-[#9B8662]',
      }
    : activeAnalysis.inspectionLimited && activeAnalysis.level === 'safe'
      ? {
          badge: 'border-[#CFA681]/55 bg-[#282728] text-[#CFA681]',
          dot: 'bg-[#CFA681]',
        }
      : RISK_STYLES[activeAnalysis.level];

  const headerPillText = isFileStandby
    ? 'File X-Ray: Standby'
    : scannerMode === 'file'
      ? `File: ${activeAnalysis.score}/100`
      : `Score: ${activeAnalysis.score}/100`;

  const mobilePillText = isFileStandby
    ? 'File X-Ray · Standby'
    : `${activeAnalysis.score}/100 · ${riskLabel}`;

  return (
    <div className="relative flex min-h-screen flex-col text-[#EAE7DF]">
      <a
        href="#kavachlens-main"
        className="fixed top-3 left-3 z-50 -translate-y-24 rounded border border-[#DFC69B] bg-[#214231] px-3.5 py-2 text-xs font-semibold text-[#EAE7DF] opacity-0 transition-transform duration-150 focus:translate-y-0 focus:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
      >
        Skip to workspace content
      </a>

      {/* Atelier Sticky Global Header */}
      <header className="sticky top-0 z-40 border-b border-[#9B8662]/30 bg-[#141313]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2.5 px-3 py-3 sm:gap-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <KavachShieldMark />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  translate="no"
                  className="font-serif-display truncate text-lg font-semibold tracking-tight text-[#EAE7DF] sm:text-2xl"
                >
                  KavachLens
                </span>
                <span className="hidden rounded border border-[#9B8662]/40 bg-[#1D1C1C] px-2 py-0.5 font-mono text-[11px] font-medium text-[#C7A67B] sm:inline-flex">
                  v1.0 OFFLINE
                </span>
              </div>
              <p className="truncate text-[11px] tracking-wide text-[#B8B2A7] sm:text-xs">
                <span className="sm:hidden">Local Scam Triage</span>
                <span className="hidden sm:inline">Local Heuristic Indian Scam Triage</span>
              </p>
            </div>
          </div>

          <PrivacyBadge
            lastLatencyMs={activeAnalysis.latencyMs}
            activeRuleCount={enabledRuleCount}
          />
        </div>

        {/* Desktop Underlined Atelier Tab Bar + Live Telemetry Strip */}
        <div className="hidden border-t border-[#9B8662]/20 bg-[#1D1C1C]/75 md:block">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 lg:px-8">
            <nav aria-label="Workspace Tabs" className="flex items-center gap-1">
              {TABS.map(({ id, label, icon: Icon }) => {
                const isActive = activeTab === id;
                const isVisualizer = id === 'visualizer';
                return (
                  <button
                    key={id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => setActiveTab(id)}
                    onMouseEnter={isVisualizer ? preloadThreatScene : undefined}
                    onFocus={isVisualizer ? preloadThreatScene : undefined}
                    className={`kl-pressable relative inline-flex min-h-[46px] cursor-pointer items-center gap-2 px-4 py-2 text-xs font-medium tracking-wide focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] ${
                      isActive ? 'text-[#DFC69B]' : 'text-[#B8B2A7] hover:text-[#EAE7DF]'
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isActive ? 'text-[#C7A67B]' : 'text-[#9B8662]'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{label}</span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-[#C7A67B]"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="flex shrink-0 items-center gap-2.5 whitespace-nowrap text-xs">
              <div
                className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-3 py-1 font-mono text-xs font-medium tabular-nums ${pillColors.badge}`}
              >
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${pillColors.dot}`} aria-hidden="true" />
                <span>{headerPillText}</span>
                {!isFileStandby && (
                  <>
                    <span className="opacity-50" aria-hidden="true">
                      &middot;
                    </span>
                    <span>{riskLabel}</span>
                  </>
                )}
              </div>
              <div className="shrink-0 whitespace-nowrap rounded-full border border-[#9B8662]/30 bg-[#141313] px-3 py-1 font-mono text-xs text-[#B8B2A7] tabular-nums">
                {activeAnalysis.latencyMs.toFixed(2)} ms
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Compact Telemetry Ribbon */}
      <div className="border-b border-[#9B8662]/20 bg-[#1D1C1C] px-3 py-2 md:hidden">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 text-xs">
          <div
            className={`inline-flex min-w-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums ${pillColors.badge}`}
          >
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${pillColors.dot}`}
              aria-hidden="true"
            />
            <span className="truncate">{mobilePillText}</span>
          </div>
          <span className="shrink-0 font-mono text-[11px] text-[#B8B2A7] tabular-nums">
            {activeAnalysis.latencyMs.toFixed(2)} ms
          </span>
        </div>
      </div>

      {/* Main Responsive Workspace */}
      <main
        id="kavachlens-main"
        className="mx-auto w-full max-w-7xl flex-1 px-3 pt-5 pb-28 sm:px-6 sm:pt-7 lg:px-8 md:pb-12"
      >
        <div key={activeTab} className="kl-panel-enter">
          {activeTab === 'scanner' && (
            <ScannerLab
              inputText={inputText}
              onInputChange={setInputText}
              analysis={messageAnalysis}
              rules={activeRules}
              scannerMode={scannerMode}
              onScannerModeChange={setScannerMode}
              fileResult={fileResult}
              onFileResultChange={setFileResult}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === 'visualizer' && (
            <Suspense fallback={<ThreatSceneSkeleton />}>
              <ThreatScene
                analysis={activeAnalysis}
                inputText={inputText}
                scanSource={scannerMode}
                fileResult={fileResult}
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
            <IndiaActionKit
              analysis={activeAnalysis}
              inputText={inputText}
              scanSource={scannerMode}
              fileResult={fileResult}
            />
          )}
        </div>
      </main>

      {/* Mobile Bottom Architectural Navigation Dock */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-[#9B8662]/35 bg-[#141313]/95 backdrop-blur-sm md:hidden"
      >
        {TABS.map(({ id, shortLabel, icon: Icon }) => {
          const isActive = activeTab === id;
          const isVisualizer = id === 'visualizer';
          return (
            <button
              key={id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => setActiveTab(id)}
              onTouchStart={isVisualizer ? preloadThreatScene : undefined}
              className={`kl-pressable relative flex min-h-[58px] cursor-pointer flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#DFC69B] ${
                isActive ? 'bg-[#1D1C1C] text-[#DFC69B]' : 'text-[#B8B2A7] hover:text-[#EAE7DF]'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-3 top-0 h-[2px] rounded-full bg-[#C7A67B]"
                />
              )}
              <Icon
                className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#C7A67B]' : 'text-[#9B8662]'}`}
                aria-hidden="true"
              />
              <span className="truncate">{shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default App;
