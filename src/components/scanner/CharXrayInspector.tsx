import { memo, useMemo, useState } from 'react';
import { ChevronDown, Microscope } from 'lucide-react';
import type { CharAnomaly } from '../../types';

interface NonAsciiInspectionItem {
  index: number;
  char: string;
  codePoint: string;
  name: string;
  kind: 'homoglyph' | 'zwsp' | 'bidi' | 'control' | 'non-ascii';
  looksLike?: string;
}

export interface CharXrayInspectorProps {
  inputText: string;
  charAnomalies: CharAnomaly[];
}

function describeNonAsciiCodePoint(cp: number): string {
  if (cp >= 0x0900 && cp <= 0x097f) return 'Devanagari Regional Character';
  if (cp === 0x20b9) return 'Indian Rupee Sign (₹)';
  if (cp >= 0x2000 && cp <= 0x206f) return 'Unicode Punctuation / Formatting Mark';
  return 'Extended Unicode Character';
}

export const CharXrayInspector = memo(function CharXrayInspector({
  inputText,
  charAnomalies,
}: CharXrayInspectorProps) {
  const [xrayOpen, setXrayOpen] = useState<boolean>(false);
  const [xrayFilter, setXrayFilter] = useState<'anomalies' | 'non-ascii'>('anomalies');

  const nonAsciiInventory = useMemo<NonAsciiInspectionItem[]>(() => {
    if (!inputText) return [];
    const flaggedByIndex = new Map(charAnomalies.map((item) => [item.index, item]));
    const items: NonAsciiInspectionItem[] = [];
    let utf16Index = 0;

    for (const ch of inputText) {
      const cp = ch.codePointAt(0);
      const flagged = flaggedByIndex.get(utf16Index);
      if (flagged) {
        items.push({
          index: flagged.index,
          char: flagged.char,
          codePoint: flagged.codePoint,
          name: flagged.name,
          kind: flagged.type,
          looksLike: flagged.looksLike,
        });
      } else if (
        cp !== undefined &&
        (cp > 0x7e || cp < 0x20) &&
        cp !== 0x0a &&
        cp !== 0x0d &&
        cp !== 0x09
      ) {
        items.push({
          index: utf16Index,
          char: ch,
          codePoint: `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`,
          name: describeNonAsciiCodePoint(cp),
          kind: 'non-ascii',
        });
      }
      utf16Index += ch.length;
    }

    return items;
  }, [charAnomalies, inputText]);

  const displayedAnomalies = useMemo<NonAsciiInspectionItem[]>(() => {
    if (xrayFilter === 'non-ascii') {
      return nonAsciiInventory;
    }
    return nonAsciiInventory.filter((item) => item.kind !== 'non-ascii');
  }, [nonAsciiInventory, xrayFilter]);

  if (!inputText.trim()) return null;

  return (
    <section
      aria-label="Raw Character X-Ray Inspector"
      className="kl-atelier-card rounded-lg"
    >
      <button
        type="button"
        aria-expanded={xrayOpen}
        onClick={() => setXrayOpen((prev) => !prev)}
        className="kl-pressable flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#9B8662]/35 bg-[#282728] text-[#C7A67B]">
            <Microscope className="h-4 w-4 shrink-0" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#EAE7DF]">
              Raw Character &amp; Homoglyph X-Ray Inspector
            </p>
            <p className="font-mono text-[11px] text-[#B8B2A7] tabular-nums">
              {charAnomalies.length} adversarial code point
              {charAnomalies.length === 1 ? '' : 's'} &middot; {nonAsciiInventory.length} non-ASCII
              total
            </p>
          </div>
        </div>
        <ChevronDown
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 text-[#C7A67B] transition-transform duration-200 ${
            xrayOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      <div className="kl-accordion-grid" data-open={xrayOpen ? 'true' : 'false'}>
        <div className="kl-accordion-inner">
          <div className="border-t border-[#9B8662]/22 p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded border border-[#9B8662]/30 bg-[#141313] p-1">
                <button
                  type="button"
                  aria-pressed={xrayFilter === 'anomalies'}
                  onClick={() => setXrayFilter('anomalies')}
                  className={`kl-pressable cursor-pointer rounded px-3 py-1 font-mono text-[11px] font-medium transition-colors ${
                    xrayFilter === 'anomalies'
                      ? 'bg-[#282728] text-[#DFC69B]'
                      : 'text-[#B8B2A7] hover:text-[#EAE7DF]'
                  }`}
                >
                  Flagged Anomalies ({charAnomalies.length})
                </button>
                <button
                  type="button"
                  aria-pressed={xrayFilter === 'non-ascii'}
                  onClick={() => setXrayFilter('non-ascii')}
                  className={`kl-pressable cursor-pointer rounded px-3 py-1 font-mono text-[11px] font-medium transition-colors ${
                    xrayFilter === 'non-ascii'
                      ? 'bg-[#282728] text-[#DFC69B]'
                      : 'text-[#B8B2A7] hover:text-[#EAE7DF]'
                  }`}
                >
                  All Non-ASCII ({nonAsciiInventory.length})
                </button>
              </div>
            </div>

            {displayedAnomalies.length === 0 ? (
              <p className="rounded border border-[#9B8662]/20 bg-[#141313] p-3.5 text-xs text-[#B8B2A7]">
                No {xrayFilter === 'anomalies' ? 'adversarial Unicode' : 'non-ASCII'} code points
                present in the inspected message.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {displayedAnomalies.map((a, idx) => {
                  const isBenign = a.kind === 'non-ascii';
                  const isInvisible =
                    a.kind === 'zwsp' || a.kind === 'bidi' || a.kind === 'control';

                  return (
                    <div
                      key={`${a.codePoint}-${a.index}-${idx}`}
                      className={`rounded border p-3 text-xs ${
                        isBenign
                          ? 'border-[#8BA38C]/35 bg-[#172D22]/65'
                          : 'border-[#C76B53]/45 bg-[#141313]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`font-mono text-xs font-semibold ${
                            isBenign ? 'text-[#8BA38C]' : 'text-[#D97888]'
                          }`}
                        >
                          {a.codePoint}
                        </span>
                        <span className="font-mono text-[11px] text-[#B8B2A7] tabular-nums">
                          Index {a.index} &middot; {a.kind.toUpperCase()}
                        </span>
                      </div>
                      <p className="mt-1 font-medium text-[#EAE7DF]">{a.name}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[11px]">
                        <span className="rounded border border-[#9B8662]/30 bg-[#282728] px-2 py-0.5 text-[#DFC69B]">
                          {isInvisible ? '[INVISIBLE CODE POINT]' : `Char: "${a.char}"`}
                        </span>
                        {a.looksLike && (
                          <span className="text-[#CFA681]">
                            Spoofs ASCII &ldquo;{a.looksLike}&rdquo;
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
});
