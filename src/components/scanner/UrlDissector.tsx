import { memo, useCallback, useState } from 'react';
import { ArrowUpRight, Copy, Link2Off } from 'lucide-react';
import {
  buildVtDomainUrl,
  buildVtIpUrl,
  buildVtUrlReport,
  normalizeUrlForVt,
} from '../../engine';
import type { UrlAnatomy } from '../../types';

export interface UrlDissectorProps {
  urls: UrlAnatomy[];
}

function defangUrl(raw: string): string {
  return raw
    .replace(/^http(s?):\/\//i, (_, s: string) => `hxxp${s}://`)
    .replace(/\./g, '[.]');
}

async function copyPlainText(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export const UrlDissector = memo(function UrlDissector({ urls }: UrlDissectorProps) {
  const [copiedUrlIdx, setCopiedUrlIdx] = useState<number | null>(null);

  const handleCopyDefanged = useCallback(async (raw: string, idx: number) => {
    const ok = await copyPlainText(defangUrl(raw));
    if (ok) {
      setCopiedUrlIdx(idx);
      window.setTimeout(() => setCopiedUrlIdx((prev) => (prev === idx ? null : prev)), 2000);
    }
  }, []);

  if (urls.length === 0) return null;

  return (
    <section
      aria-label="URL Anatomy Dissector"
      className="kl-atelier-card rounded-lg p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#9B8662]/22 pb-3.5">
        <div className="flex items-center gap-2.5">
          <Link2Off className="h-4 w-4 shrink-0 text-[#C7A67B]" aria-hidden="true" />
          <h3 className="font-serif-display text-lg font-semibold text-[#EAE7DF] sm:text-xl">
            Defanged URL Anatomy Dissector ({urls.length})
          </h3>
        </div>
        <span className="font-mono text-xs text-[#B8B2A7]">
          Auto-defanged (`hxxp` / `[.]`) &middot; Safe copy
        </span>
      </div>

      <div className="mt-4 space-y-4">
        {urls.map((u, idx) => {
          const hasRisk = u.riskContribution > 0;
          const isKnownOfficial = !hasRisk && u.flags.includes('known_official_domain_format');
          const isBrandSubdomain = u.flags.some((f) => f.startsWith('brand_in_subdomain'));
          const isBrandLookalikeDomain = u.flags.some((f) =>
            f.startsWith('brand_lookalike_domain')
          );
          const isRiskyTld = u.flags.includes('risky_tld');
          const isInsecureHttp = u.protocol === 'http:' || u.protocol === 'hxxp:';

          return (
            <div
              key={`${u.raw}-${idx}`}
              className="rounded-md border border-[#9B8662]/26 bg-[#141313] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <code
                    translate="no"
                    className="max-w-full break-all font-mono text-xs font-medium text-[#EAE7DF]"
                  >
                    {defangUrl(u.raw)}
                  </code>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                      hasRisk
                        ? 'border-[#D97888]/45 bg-[#7B2A3B] text-[#EAE7DF]'
                        : isKnownOfficial
                          ? 'border-[#8BA38C]/45 bg-[#214231] text-[#EAE7DF]'
                          : 'border-[#9B8662]/35 bg-[#282728] text-[#DFC69B]'
                    }`}
                  >
                    {hasRisk
                      ? `+${u.riskContribution} pts Signals`
                      : isKnownOfficial
                        ? 'Known Domain Format'
                        : 'No URL Flags'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void handleCopyDefanged(u.raw, idx);
                    }}
                    className={`kl-pressable inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded border px-3 py-1 font-mono text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] sm:min-h-[38px] ${
                      copiedUrlIdx === idx
                        ? 'border-[#8BA38C]/60 bg-[#214231] text-[#EAE7DF]'
                        : 'border-[#9B8662]/35 bg-[#282728] text-[#DFC69B] hover:border-[#DFC69B]'
                    }`}
                  >
                    <Copy className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{copiedUrlIdx === idx ? 'Copied ✓' : 'Copy Defanged'}</span>
                  </button>

                  {u.protocol !== 'upi:' && (
                    <>
                      <a
                        href={buildVtUrlReport(normalizeUrlForVt(u.raw))}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="External link: opens VirusTotal with this URL encoded in the address"
                        className="kl-pressable inline-flex min-h-[44px] items-center gap-1 rounded border border-[#9B8662]/35 bg-[#1D1C1C] px-2.5 py-1 font-mono text-[11px] font-medium text-[#EAE7DF] transition-[border-color,color,background-color,transform] duration-200 hover:border-[#DFC69B] hover:text-[#DFC69B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] sm:min-h-[38px]"
                      >
                        <span>Check URL (Ext)</span>
                        <ArrowUpRight className="h-3 w-3 shrink-0 text-[#C7A67B]" aria-hidden="true" />
                      </a>

                      {u.isIpAddress && u.domain ? (
                        <a
                          href={buildVtIpUrl(u.domain)}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="External link: opens VirusTotal IP report"
                          className="kl-pressable inline-flex min-h-[44px] items-center gap-1 rounded border border-[#9B8662]/35 bg-[#1D1C1C] px-2.5 py-1 font-mono text-[11px] font-medium text-[#EAE7DF] transition-[border-color,color,background-color,transform] duration-200 hover:border-[#DFC69B] hover:text-[#DFC69B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] sm:min-h-[38px]"
                        >
                          <span>Check IP (Ext)</span>
                          <ArrowUpRight className="h-3 w-3 shrink-0 text-[#C7A67B]" aria-hidden="true" />
                        </a>
                      ) : u.domain ? (
                        <a
                          href={buildVtDomainUrl(u.domain)}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="External link: opens VirusTotal domain report"
                          className="kl-pressable inline-flex min-h-[44px] items-center gap-1 rounded border border-[#9B8662]/35 bg-[#1D1C1C] px-2.5 py-1 font-mono text-[11px] font-medium text-[#EAE7DF] transition-[border-color,color,background-color,transform] duration-200 hover:border-[#DFC69B] hover:text-[#DFC69B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] sm:min-h-[38px]"
                        >
                          <span>Check Domain (Ext)</span>
                          <ArrowUpRight className="h-3 w-3 shrink-0 text-[#C7A67B]" aria-hidden="true" />
                        </a>
                      ) : null}
                    </>
                  )}
                </div>
              </div>

              {/* Proportional Architectural Anatomy Bar */}
              <div
                role="region"
                aria-label="Color-coded URL anatomy bar"
                className="mt-3 flex flex-wrap gap-1.5 rounded border border-[#9B8662]/20 bg-[#1D1C1C] p-2 font-mono text-[11px]"
              >
                {u.protocol && (
                  <span
                    className={`rounded border px-2 py-1 ${
                      isInsecureHttp
                        ? 'border-[#C76B53]/50 bg-[#6D3628]/75 text-[#EAE7DF]'
                        : 'border-[#9B8662]/35 bg-[#282728] text-[#DFC69B]'
                    }`}
                  >
                    <strong className="mr-1 text-[#C7A67B]">proto:</strong>
                    {u.protocol}
                  </span>
                )}
                {u.userinfo && (
                  <span className="rounded border border-[#D97888]/50 bg-[#7B2A3B] px-2 py-1 text-[#EAE7DF]">
                    <strong className="mr-1">userinfo@-trap:</strong>
                    {u.userinfo}
                  </span>
                )}
                {u.subdomain && (
                  <span
                    className={`rounded border px-2 py-1 ${
                      isBrandSubdomain
                        ? 'border-[#D97888]/65 bg-[#7B2A3B] font-semibold text-[#EAE7DF]'
                        : 'border-[#CFA681]/40 bg-[#282728] text-[#CFA681]'
                    }`}
                  >
                    <strong className="mr-1">
                      {isBrandSubdomain ? 'sub (spoof):' : 'sub:'}
                    </strong>
                    {u.subdomain}
                  </span>
                )}
                {u.domain && (
                  <span
                    className={`rounded border px-2 py-1 ${
                      isBrandLookalikeDomain || hasRisk
                        ? 'border-[#C76B53]/55 bg-[#6D3628]/80 text-[#EAE7DF]'
                        : isKnownOfficial
                          ? 'border-[#8BA38C]/50 bg-[#214231] text-[#EAE7DF]'
                          : 'border-[#9B8662]/35 bg-[#282728] text-[#EAE7DF]'
                    }`}
                  >
                    <strong className="mr-1">domain:</strong>
                    {u.domain}
                  </span>
                )}
                {u.path && u.path !== '/' && (
                  <span className="max-w-xs truncate rounded border border-[#9B8662]/25 bg-[#141313] px-2 py-1 text-[#B8B2A7]">
                    <strong className="mr-1 text-[#C7A67B]">path:</strong>
                    {u.path}
                  </span>
                )}
                {u.query && (
                  <span className="max-w-xs truncate rounded border border-[#9B8662]/25 bg-[#141313] px-2 py-1 text-[#B8B2A7]">
                    <strong className="mr-1 text-[#C7A67B]">query:</strong>
                    {u.query}
                  </span>
                )}
              </div>

              {/* 4 Structural Dissection Columns */}
              <div className="mt-3.5 grid grid-cols-1 divide-y divide-[#9B8662]/20 border-t border-[#9B8662]/20 pt-3 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
                <div className="py-2 sm:pr-3">
                  <p className="text-xs text-[#B8B2A7]">Protocol &amp; Auth Trap</p>
                  <p className="mt-1 font-mono text-xs font-medium text-[#EAE7DF]">
                    {u.protocol || 'none'}{' '}
                    {u.userinfo ? `· userinfo: ${u.userinfo}` : ''}
                  </p>
                </div>
                <div className="py-2 sm:px-3">
                  <p className="text-xs text-[#B8B2A7]">Subdomain Vector</p>
                  <p
                    className={`mt-1 truncate font-mono text-xs font-medium ${
                      isBrandSubdomain ? 'text-[#D97888]' : 'text-[#EAE7DF]'
                    }`}
                  >
                    {u.subdomain || 'None (apex domain)'}
                  </p>
                </div>
                <div className="py-2 sm:px-3">
                  <p className="text-xs text-[#B8B2A7]">Domain &amp; TLD</p>
                  <p
                    className={`mt-1 truncate font-mono text-xs font-medium ${
                      isRiskyTld ? 'text-[#D97888]' : 'text-[#EAE7DF]'
                    }`}
                  >
                    {u.domain || u.raw} {u.tld ? `(.${u.tld})` : ''}
                  </p>
                </div>
                <div className="py-2 sm:pl-3">
                  <p className="text-xs text-[#B8B2A7]">Detected Flags</p>
                  <p className="mt-1 truncate font-mono text-xs text-[#DFC69B]">
                    {u.flags.length > 0 ? u.flags.join(', ') : 'No structural flags'}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-[#B8B2A7]">
        <strong className="font-mono uppercase text-[#C7A67B]">External Links:</strong> Clicking{' '}
        <span className="font-mono text-[#EAE7DF]">Check URL / Domain / IP (Ext)</span> opens
        VirusTotal in a new tab and submits only that selected indicator; nothing is sent unless
        clicked.
      </p>
    </section>
  );
});
