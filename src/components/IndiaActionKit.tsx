import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  MessageSquareShare,
  PhoneCall,
  ShieldAlert,
} from 'lucide-react';
import defaultSafetyResources, {
  EVIDENCE_CHECKLIST,
  FAMILY_ALERT_TEMPLATES,
  GOLDEN_SAFETY_RULES,
  buildComplaintSummary,
  buildWhatsAppShareUrl,
  downloadTextReport,
} from '../data/safetyResources';
import type { AlertLanguage, IndiaActionKitProps, SafetyResource } from '../types';

type TriageMode = 'loss' | 'no-loss';

async function copyTextWithFallback(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function getChannelPriority(resource: SafetyResource, mode: TriageMode): number {
  if (mode === 'loss') {
    if (resource.id === 'cybercrime-1930') return 1;
    if (resource.id === 'ncrp-portal') return 2;
    if (resource.id === 'upi-freeze-steps') return 3;
    if (resource.id === 'sanchar-saathi-chakshu') return 4;
    if (resource.id === 'sanchar-saathi-portal') return 5;
    return 6;
  }
  if (resource.id === 'sanchar-saathi-chakshu') return 1;
  if (resource.id === 'ncrp-portal') return 2;
  if (resource.id === 'cybercrime-1930') return 3;
  if (resource.id === 'sanchar-saathi-portal') return 4;
  if (resource.id === 'upi-freeze-steps') return 5;
  return 6;
}

export function IndiaActionKit({
  analysis,
  inputText,
  resources = defaultSafetyResources,
}: IndiaActionKitProps) {
  const [triageMode, setTriageMode] = useState<TriageMode>('loss');
  const [dateTime, setDateTime] = useState('');
  const [suspectContact, setSuspectContact] = useState('');
  const [amountInr, setAmountInr] = useState('');
  const [utrNumber, setUtrNumber] = useState('');
  const [bankOrApp, setBankOrApp] = useState('');
  const [ncrpSafe, setNcrpSafe] = useState(false);
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [alertLang, setAlertLang] = useState<AlertLanguage>('en');
  const [summaryCopied, setSummaryCopied] = useState(false);
  const [alertCopied, setAlertCopied] = useState(false);
  const [downloadedNotice, setDownloadedNotice] = useState(false);

  const actionableChannels = useMemo(() => {
    return resources
      .filter((r) => r.category !== 'guideline')
      .sort((a, b) => getChannelPriority(a, triageMode) - getChannelPriority(b, triageMode));
  }, [resources, triageMode]);

  const primaryUrl = analysis.urls[0]?.raw;
  const category = analysis.matchedRules[0]?.name ?? 'Suspected Online Fraud';
  const summaryLine = inputText.trim()
    ? analysis.summary
    : 'No message scanned yet — manual incident details recorded locally.';

  const complaintInput = useMemo(
    () => ({
      triageMode,
      dateTime,
      suspectContact,
      amountInr,
      utrNumber,
      bankOrApp,
      category,
      riskScore: analysis.score,
      riskLevel: analysis.level,
      summaryLine: analysis.summary,
      originalMessage: inputText,
      primaryUrl,
    }),
    [
      triageMode,
      dateTime,
      suspectContact,
      amountInr,
      utrNumber,
      bankOrApp,
      category,
      analysis.score,
      analysis.level,
      analysis.summary,
      inputText,
      primaryUrl,
    ]
  );

  const displayedSummary = useMemo(
    () => buildComplaintSummary(complaintInput, { ncrpSafe }),
    [complaintInput, ncrpSafe]
  );

  const fullReportForDownload = useMemo(() => {
    const timestamp = new Date().toISOString();
    const base = buildComplaintSummary(complaintInput, { ncrpSafe: false });
    return [
      `Generated: ${timestamp}`,
      'Tool: KavachLens (100% local, zero bytes transmitted)',
      '---',
      base,
      '---',
      'Disclaimer: Educational triage and reporting-prep summary only. This does not constitute legal advice or automatically file a government complaint.',
    ].join('\n');
  }, [complaintInput]);

  const familyAlertText = useMemo(
    () =>
      FAMILY_ALERT_TEMPLATES[alertLang].build({
        category,
        riskScore: analysis.score,
        riskLevel: analysis.level,
        summaryLine: analysis.summary,
        primaryUrl,
      }),
    [alertLang, category, analysis.score, analysis.level, analysis.summary, primaryUrl]
  );

  const checkedCount = useMemo(
    () => EVIDENCE_CHECKLIST.filter((item) => checkedItems[item.id]).length,
    [checkedItems]
  );
  const progressPct = Math.round((checkedCount / EVIDENCE_CHECKLIST.length) * 100);
  const summaryCharCount = displayedSummary.length;
  const ncrpProgressPct = Math.min(100, Math.round((summaryCharCount / 200) * 100));
  const meetsNcrpMin = summaryCharCount >= 200;

  const handleCopySummary = async () => {
    const ok = await copyTextWithFallback(displayedSummary);
    if (ok) {
      setSummaryCopied(true);
      window.setTimeout(() => setSummaryCopied(false), 2000);
    }
  };

  const handleCopyAlert = async () => {
    const ok = await copyTextWithFallback(familyAlertText);
    if (ok) {
      setAlertCopied(true);
      window.setTimeout(() => setAlertCopied(false), 2000);
    }
  };

  const handleDownloadReport = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextReport(`kavachlens-incident-report-${stamp}.txt`, fullReportForDownload);
    setDownloadedNotice(true);
    window.setTimeout(() => setDownloadedNotice(false), 2200);
  };

  const handleFillSampleIncident = () => {
    setDateTime('29 Dec 2026, 3:10 PM IST');
    setSuspectContact('+91-98XXXXXX10 / refund-help@upi');
    if (triageMode === 'loss') {
      setAmountInr('4500');
      setUtrNumber('636412345678');
      setBankOrApp('SBI / PhonePe');
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Triage Mode & Official Channels */}
      <section className="rounded-2xl border border-cyan-500/20 bg-slate-900/70 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-white sm:text-xl">
              <ShieldAlert className="h-5 w-5 text-rose-400" />
              India Cyber Safety Action Kit
            </h2>
            <p className="text-xs text-slate-400 sm:text-sm">
              Prioritizes verified Indian government helplines &amp; builds your NCRP complaint draft offline.
            </p>
          </div>
          <span className="rounded-full border border-slate-700 bg-slate-950/80 px-3 py-1 font-mono text-xs text-cyan-200">
            Scan: {analysis.level.toUpperCase()} ({analysis.score}/100)
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Incident triage status"
          className="mt-4 grid grid-cols-1 gap-2 rounded-xl border border-slate-800 bg-slate-950/80 p-1.5 sm:grid-cols-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={triageMode === 'loss'}
            onClick={() => setTriageMode('loss')}
            className={`min-h-[44px] rounded-lg px-4 py-2 text-sm font-bold transition ${
              triageMode === 'loss'
                ? 'bg-rose-600 text-white shadow-[0_0_20px_rgba(225,29,72,0.3)]'
                : 'text-slate-300 hover:bg-slate-900'
            }`}
          >
            Money Already Lost
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={triageMode === 'no-loss'}
            onClick={() => setTriageMode('no-loss')}
            className={`min-h-[44px] rounded-lg px-4 py-2 text-sm font-bold transition ${
              triageMode === 'no-loss'
                ? 'bg-cyan-500 text-slate-950 shadow-[0_0_20px_rgba(6,182,212,0.28)]'
                : 'text-slate-300 hover:bg-slate-900'
            }`}
          >
            Suspicious Message (No Loss Yet)
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {actionableChannels.map((channel, index) => {
            const isTop = index === 0;
            const isPhone = channel.url?.startsWith('tel:') ?? false;
            return (
              <article
                key={channel.id}
                className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                  isTop
                    ? triageMode === 'loss'
                      ? 'border-rose-500/50 bg-rose-950/35'
                      : 'border-cyan-400/50 bg-cyan-950/30'
                    : 'border-slate-800 bg-slate-950/65'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Priority {index + 1}
                    </span>
                    {isTop && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          triageMode === 'loss'
                            ? 'bg-rose-500 text-white'
                            : 'bg-cyan-400 text-slate-950'
                        }`}
                      >
                        Recommended First
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-white sm:text-base">{channel.title}</h3>
                  <p className="font-mono text-xs text-cyan-300">{channel.contact}</p>
                  <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
                    {channel.description}
                  </p>
                  <ul className="space-y-1 pt-1 text-xs text-slate-400">
                    {channel.steps.map((step) => (
                      <li key={step} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400/70" />
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {channel.url && (
                  <div className="mt-4">
                    <a
                      href={channel.url}
                      {...(isPhone ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
                      className={`inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:w-auto sm:text-sm ${
                        isTop && triageMode === 'loss'
                          ? 'bg-rose-600 text-white hover:bg-rose-500'
                          : isTop
                            ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                            : 'border border-slate-700 bg-slate-900 text-slate-100 hover:border-cyan-400/60'
                      }`}
                    >
                      {isPhone ? (
                        <PhoneCall className="h-4 w-4" />
                      ) : (
                        <ExternalLink className="h-4 w-4" />
                      )}
                      {isPhone ? 'Call 1930 Now' : `Open ${channel.contact}`}
                    </a>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Complaint Summary Builder */}
      <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-white">
              Complaint Summary Builder (Optional Details)
            </h3>
            <p className="text-xs text-slate-400 sm:text-sm">
              Stays 100% in browser memory. Pre-filled with your current scan result.
            </p>
          </div>
          <button
            type="button"
            onClick={handleFillSampleIncident}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:border-cyan-400/60"
          >
            Fill Sample Details
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="kit-datetime" className="mb-1 block text-xs font-medium text-slate-300">
              Date &amp; Time of Incident
            </label>
            <input
              id="kit-datetime"
              type="text"
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
              placeholder="e.g. 29 Dec 2026, 2:45 PM"
              className="min-h-[42px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="kit-suspect" className="mb-1 block text-xs font-medium text-slate-300">
              Suspect Phone / UPI ID / Handle
            </label>
            <input
              id="kit-suspect"
              type="text"
              value={suspectContact}
              onChange={(e) => setSuspectContact(e.target.value)}
              placeholder="e.g. +91-98XXXXXX10 or fake@upi"
              className="min-h-[42px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          {triageMode === 'loss' && (
            <>
              <div>
                <label htmlFor="kit-amount" className="mb-1 block text-xs font-medium text-slate-300">
                  Amount Lost (INR)
                </label>
                <input
                  id="kit-amount"
                  type="text"
                  inputMode="decimal"
                  value={amountInr}
                  onChange={(e) => setAmountInr(e.target.value)}
                  placeholder="e.g. 4500"
                  className="min-h-[42px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="kit-utr" className="mb-1 block text-xs font-medium text-slate-300">
                  12-digit UTR / Transaction ID
                </label>
                <input
                  id="kit-utr"
                  type="text"
                  inputMode="numeric"
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value)}
                  placeholder="e.g. 636412345678"
                  className="min-h-[42px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="kit-bank" className="mb-1 block text-xs font-medium text-slate-300">
                  Bank / UPI App Used
                </label>
                <input
                  id="kit-bank"
                  type="text"
                  value={bankOrApp}
                  onChange={(e) => setBankOrApp(e.target.value)}
                  placeholder="e.g. SBI / HDFC / PhonePe / Google Pay"
                  className="min-h-[42px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </>
          )}
        </div>

        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1">
              <button
                type="button"
                onClick={() => setNcrpSafe(false)}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition ${
                  !ncrpSafe ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Standard
              </button>
              <button
                type="button"
                onClick={() => setNcrpSafe(true)}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition ${
                  ncrpSafe ? 'bg-cyan-500/20 text-cyan-200' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                NCRP Portal-Safe (no #$@^*)
              </button>
            </div>

            <span
              className={`font-mono text-xs font-semibold ${
                meetsNcrpMin ? 'text-emerald-300' : 'text-amber-300'
              }`}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {summaryCharCount} / 200 min chars recommended for NCRP
            </span>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                meetsNcrpMin ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
              style={{ width: `${ncrpProgressPct}%` }}
            />
          </div>
        </div>

        <textarea
          readOnly
          aria-label="Generated complaint summary"
          value={displayedSummary}
          rows={9}
          className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-3 font-mono text-xs leading-relaxed text-slate-200 focus:outline-none"
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              void handleCopySummary();
            }}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
              summaryCopied
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
            }`}
          >
            <Copy className="h-4 w-4" />
            {summaryCopied ? 'Copied!' : 'Copy Summary'}
          </button>

          <button
            type="button"
            onClick={handleDownloadReport}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:border-cyan-400/60"
          >
            <Download className="h-4 w-4" />
            {downloadedNotice ? 'Report Downloaded!' : 'Download .txt Report'}
          </button>
        </div>
      </section>

      {/* Evidence Checklist + Golden Safety Rules */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-base font-bold text-white">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Evidence Checklist
            </h3>
            <span
              className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-300"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {checkedCount} / {EVIDENCE_CHECKLIST.length}
            </span>
          </div>

          <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <ul className="space-y-2">
            {EVIDENCE_CHECKLIST.map((item) => {
              const checked = Boolean(checkedItems[item.id]);
              return (
                <li key={item.id}>
                  <label
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                      checked
                        ? 'border-emerald-500/35 bg-emerald-950/25'
                        : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setCheckedItems((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                      }
                      className="mt-0.5 h-4 w-4 rounded accent-emerald-400"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`text-sm font-medium ${
                            checked ? 'line-through text-slate-400' : 'text-slate-100'
                          }`}
                        >
                          {item.label}
                        </span>
                        {item.requiredForLoss && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                            Loss required
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400">{item.detail}</p>
                    </div>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="rounded-2xl border border-amber-500/30 bg-amber-950/20 p-4 sm:p-6">
          <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-amber-200">
            <AlertTriangle className="h-4 w-4 text-amber-400" />
            Golden Safety Rules
          </h3>
          <ul className="space-y-2.5 text-sm text-amber-100/90">
            {GOLDEN_SAFETY_RULES.map((rule, idx) => (
              <li
                key={rule}
                className="flex items-start gap-3 rounded-xl border border-amber-500/20 bg-slate-950/60 p-3"
              >
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500/20 font-mono text-[11px] font-bold text-amber-300">
                  {idx + 1}
                </span>
                <span className="leading-relaxed">{rule}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* WhatsApp Family Alert */}
      <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-white">
              <MessageSquareShare className="h-4 w-4 text-emerald-400" />
              WhatsApp Family Alert
            </h3>
            <p className="text-xs text-slate-400 sm:text-sm">
              Share a defanged warning in English, हिन्दी, or Hinglish.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Alert language"
            className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1"
          >
            {(['en', 'hi', 'hinglish'] as AlertLanguage[]).map((lang) => (
              <button
                key={lang}
                type="button"
                role="tab"
                aria-selected={alertLang === lang}
                onClick={() => setAlertLang(lang)}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-bold transition ${
                  alertLang === lang
                    ? 'bg-emerald-500/20 text-emerald-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {FAMILY_ALERT_TEMPLATES[lang].label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-emerald-500/30 bg-slate-950/80">
          <div className="flex items-center gap-2.5 bg-emerald-900/80 px-4 py-2 text-white">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-[11px] font-bold">
              KL
            </span>
            <div>
              <p className="text-xs font-semibold">Family Safety Group</p>
              <p className="text-[10px] text-emerald-200">Preview · links defanged</p>
            </div>
          </div>
          <div className="p-4">
            <div className="max-w-xl whitespace-pre-wrap break-words rounded-2xl rounded-tl-sm bg-emerald-950/60 border border-emerald-500/20 p-3.5 text-sm leading-relaxed text-slate-100">
              {familyAlertText}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              void handleCopyAlert();
            }}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:border-emerald-400/60"
          >
            <Copy className="h-4 w-4" />
            {alertCopied ? 'Copied!' : 'Copy Alert'}
          </button>
          <a
            href={buildWhatsAppShareUrl(familyAlertText)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-emerald-500"
          >
            Share on WhatsApp
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      </section>

      <footer className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-xs leading-relaxed text-slate-400">
        <strong className="text-slate-200">Disclaimer:</strong> KavachLens is an educational triage and reporting-preparation tool running locally in your browser. It does not provide legal advice, guarantee fraud recovery, or automatically file complaints with government authorities. Always verify transaction details and submit complaints directly via <strong>1930</strong>, <strong>cybercrime.gov.in</strong>, or <strong>sancharsaathi.gov.in/sfc</strong>.
      </footer>
    </div>
  );
}

export default IndiaActionKit;
