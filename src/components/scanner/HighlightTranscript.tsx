import { memo, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import type { HighlightSpan, MatchedRule, Severity } from '../../types';

export interface HighlightTranscriptProps {
  inputText: string;
  highlights: HighlightSpan[];
  matchedRules: MatchedRule[];
}

const SEVERITY_STYLE: Record<
  Severity,
  { pill: string; mark: string; border: string; activeRing: string }
> = {
  low: {
    pill: 'border-[#9B8662]/40 bg-[#282728] text-[#EAE7DF]',
    mark: 'bg-[#282728] text-[#EAE7DF] border-b-2 border-[#9B8662]',
    border: 'border-[#9B8662]/30',
    activeRing: 'ring-2 ring-[#DFC69B]',
  },
  medium: {
    pill: 'border-[#CFA681]/45 bg-[#282728] text-[#CFA681]',
    mark: 'bg-[#CFA681]/20 text-[#EAE7DF] border-b-2 border-[#CFA681]',
    border: 'border-[#CFA681]/40',
    activeRing: 'ring-2 ring-[#CFA681]',
  },
  high: {
    pill: 'border-[#C76B53]/55 bg-[#6D3628]/75 text-[#EAE7DF]',
    mark: 'bg-[#6D3628]/80 text-[#EAE7DF] border-b-2 border-[#C76B53]',
    border: 'border-[#C76B53]/45',
    activeRing: 'ring-2 ring-[#C76B53]',
  },
  critical: {
    pill: 'border-[#D97888]/55 bg-[#7B2A3B] text-[#EAE7DF]',
    mark: 'bg-[#7B2A3B] text-[#EAE7DF] border-b-2 border-[#D97888]',
    border: 'border-[#D97888]/45',
    activeRing: 'ring-2 ring-[#DFC69B]',
  },
};

function clampToCodePointBoundary(text: string, idx: number, direction: 'floor' | 'ceil'): number {
  const clamped = Math.max(0, Math.min(text.length, idx));
  if (clamped > 0 && clamped < text.length) {
    const code = text.charCodeAt(clamped);
    const prevCode = text.charCodeAt(clamped - 1);
    const isSplitPair = code >= 0xdc00 && code <= 0xdfff && prevCode >= 0xd800 && prevCode <= 0xdbff;
    if (isSplitPair) {
      return direction === 'floor' ? clamped - 1 : clamped + 1;
    }
  }
  return clamped;
}

function getSafeHighlights(text: string, highlights: HighlightSpan[]): HighlightSpan[] {
  const normalized = highlights
    .map((h) => {
      const start = clampToCodePointBoundary(text, h.start, 'floor');
      const end = clampToCodePointBoundary(text, h.end, 'ceil');
      return { ...h, start, end };
    })
    .filter((h) => h.end > h.start)
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const result: HighlightSpan[] = [];
  let cursor = 0;
  for (const h of normalized) {
    if (h.start >= cursor) {
      result.push(h);
      cursor = h.end;
    }
  }
  return result;
}

export const HighlightTranscript = memo(function HighlightTranscript({
  inputText,
  highlights,
  matchedRules,
}: HighlightTranscriptProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const safeHighlights = useMemo(
    () => getSafeHighlights(inputText, highlights),
    [inputText, highlights]
  );

  useEffect(() => {
    setActiveIdx(0);
    setHoveredIdx(null);
  }, [inputText, safeHighlights.length]);

  if (!inputText.trim()) return null;

  const focusedIdx = hoveredIdx ?? activeIdx;
  const activeHighlight = safeHighlights[focusedIdx] ?? safeHighlights[0] ?? null;

  return (
    <section
      aria-label="Inline Highlight Forensics"
      className="kl-atelier-card rounded-lg p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#9B8662]/22 pb-3.5">
        <div>
          <h3 className="font-serif-display text-lg font-semibold text-[#EAE7DF] sm:text-xl">
            Inline Evidence Highlighting ({safeHighlights.length})
          </h3>
          <p className="text-xs text-[#B8B2A7]">
            Hover or step through flagged substrings to read India threat reasoning.
          </p>
        </div>

        {safeHighlights.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous highlight"
              onClick={() =>
                setActiveIdx((prev) => (prev <= 0 ? safeHighlights.length - 1 : prev - 1))
              }
              className="kl-pressable flex h-9 w-9 cursor-pointer items-center justify-center rounded border border-[#9B8662]/35 bg-[#282728] text-[#EAE7DF] hover:border-[#DFC69B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-[48px] text-center font-mono text-xs font-medium text-[#DFC69B] tabular-nums">
              {activeIdx + 1} / {safeHighlights.length}
            </span>
            <button
              type="button"
              aria-label="Next highlight"
              onClick={() =>
                setActiveIdx((prev) => (prev >= safeHighlights.length - 1 ? 0 : prev + 1))
              }
              className="kl-pressable flex h-9 w-9 cursor-pointer items-center justify-center rounded border border-[#9B8662]/35 bg-[#282728] text-[#EAE7DF] hover:border-[#DFC69B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {safeHighlights.length === 0 ? (
        <div className="mt-4 rounded border border-[#9B8662]/20 bg-[#141313] p-4 text-xs text-[#B8B2A7]">
          No hostile keywords, spoofed URLs, or obfuscation spans matched the active ruleset.
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="rounded-md border border-[#9B8662]/25 bg-[#141313] p-4 font-mono text-xs leading-loose text-[#EAE7DF] sm:text-[13px]">
            {(() => {
              const nodes: ReactNode[] = [];
              let cursor = 0;

              safeHighlights.forEach((h, i) => {
                if (h.start > cursor) {
                  nodes.push(
                    <span key={`plain-${cursor}`}>{inputText.slice(cursor, h.start)}</span>
                  );
                }
                const style = SEVERITY_STYLE[h.severity];
                const isActive = i === focusedIdx;

                nodes.push(
                  <button
                    key={`mark-${h.start}-${h.end}-${h.ruleId}`}
                    type="button"
                    onClick={() => setActiveIdx(i)}
                    onMouseEnter={() => setHoveredIdx(i)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onFocus={() => setActiveIdx(i)}
                    className={`inline cursor-pointer rounded px-1 py-0.5 text-left font-mono transition-shadow duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] ${style.mark} ${
                      isActive ? style.activeRing : ''
                    }`}
                  >
                    {inputText.slice(h.start, h.end)}
                  </button>
                );
                cursor = h.end;
              });

              if (cursor < inputText.length) {
                nodes.push(<span key={`plain-end-${cursor}`}>{inputText.slice(cursor)}</span>);
              }
              return nodes;
            })()}
          </div>

          {activeHighlight && (
            <div className="rounded-md border border-[#C7A67B]/40 bg-[#282728] p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase ${SEVERITY_STYLE[activeHighlight.severity].pill}`}
                  >
                    {activeHighlight.severity}
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-[#DFC69B]">
                    {activeHighlight.ruleId}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-[#B8B2A7] tabular-nums">
                  Span [{activeHighlight.start}..{activeHighlight.end}]
                </span>
              </div>
              <p className="mt-2 leading-relaxed text-[#EAE7DF]">{activeHighlight.reason}</p>
            </div>
          )}

          <div className="space-y-2">
            {safeHighlights.map((h, i) => {
              const isOpen = i === activeIdx;
              const style = SEVERITY_STYLE[h.severity];
              const matchedMeta = matchedRules.find((r) => r.ruleId === h.ruleId);

              return (
                <div
                  key={`${h.ruleId}-${h.start}-${i}`}
                  className={`rounded-md border bg-[#141313] transition-colors duration-150 ${
                    isOpen ? 'border-[#C7A67B]/60' : style.border
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setActiveIdx(i)}
                    className="kl-pressable flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
                  >
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase ${style.pill}`}
                      >
                        {h.severity}
                      </span>
                      <code className="truncate font-mono text-xs font-medium text-[#DFC69B]">
                        &ldquo;{h.text}&rdquo;
                      </code>
                      <span className="hidden font-mono text-[11px] text-[#B8B2A7] sm:inline">
                        {h.ruleId}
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
                      <div className="space-y-2 border-t border-[#9B8662]/20 px-3.5 py-3 text-xs">
                        <p className="leading-relaxed text-[#EAE7DF]">{h.reason}</p>
                        {matchedMeta && (
                          <p className="rounded border border-[#9B8662]/20 bg-[#1D1C1C] p-2.5 text-[11px] leading-relaxed text-[#B8B2A7]">
                            <strong className="mr-1 font-mono uppercase text-[#C7A67B]">
                              India Threat Context (+{matchedMeta.scoreContribution} pts):
                            </strong>
                            {matchedMeta.indianContext}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
});
