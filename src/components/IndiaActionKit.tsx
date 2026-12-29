import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  PhoneCall,
  Share2,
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
import type { AlertLanguage, IndiaActionKitProps } from '../types';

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

export function IndiaActionKit({
  analysis,
  inputText,
  resources = defaultSafetyResources,
}: IndiaActionKitProps) {
  const [moneyDebited, setMoneyDebited] = useState(true);
  const [sharedOtp, setSharedOtp] = useState(false);
  const [installedRemote, setInstalledRemote] = useState(false);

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

  const triageMode = moneyDebited ? 'loss' : 'no-loss';
  const primaryUrl = analysis.urls[0]?.raw;
  const category = analysis.matchedRules[0]?.name ?? 'Suspected Online Fraud';
  const summaryLine = inputText.trim()
    ? analysis.summary
    : 'No message scanned yet — manual incident details recorded locally.';

  const prioritySteps = useMemo(() => {
    const steps: string[] = [];
    if (installedRemote) {
      steps.push('Disconnect Wi-Fi / Mobile Data immediately and uninstall AnyDesk / TeamViewer / RustDesk.');
    }
    if (sharedOtp) {
      steps.push('Reset your UPI PIN, netbanking password, and ask your bank to temporarily lock debit/credit cards.');
    }
    if (moneyDebited) {
      steps.push('Call 1930 & notify your bank/UPI app immediately with your 12-digit UTR to freeze the receiving account.');
      steps.push('File a formal complaint on cybercrime.gov.in within 24 hours and save your acknowledgement number.');
    } else {
      steps.push('Report the sender number/SMS/WhatsApp on Chakshu (sancharsaathi.gov.in/sfc/) before anyone else loses money.');
    }
    steps.push('Preserve evidence: keep uncropped SMS/WhatsApp screenshots and the defanged URL ready.');
    return steps;
  }, [moneyDebited, sharedOtp, installedRemote]);

  const complaintInput = useMemo(
    () => ({
      triageMode: triageMode as 'loss' | 'no-loss',
      dateTime,
      suspectContact,
      amountInr,
      utrNumber,
      bankOrApp,
      category,
      riskScore: analysis.score,
      riskLevel: analysis.level,
      summaryLine,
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
      summaryLine,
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
      'Disclaimer: Educational triage and reporting-prep summary only.',
    ].join('\n');
  }, [complaintInput]);

  const callScript = useMemo(() => {
    return [
      `Namaste, I am reporting a suspected cyber fraud (${category}).`,
      dateTime ? `It happened on ${dateTime}.` : 'I have the exact date and time ready.',
      moneyDebited
        ? `An amount of INR ${amountInr || '___'} was debited from my ${bankOrApp || 'bank/UPI app'}. My 12-digit UTR/transaction ID is ${utrNumber || '___'}. Please place an urgent freeze/lien on the beneficiary account.`
        : 'No money has been debited yet, and I want to report this phishing attempt.',
      suspectContact ? `The suspect contact/UPI ID is ${suspectContact}.` : '',
    ]
      .filter(Boolean)
      .join(' ');
  }, [category, dateTime, moneyDebited, amountInr, bankOrApp, utrNumber, suspectContact]);

  const familyAlertText = useMemo(
    () =>
      FAMILY_ALERT_TEMPLATES[alertLang].build({
        category,
        riskScore: analysis.score,
        riskLevel: analysis.level,
        summaryLine,
        primaryUrl,
      }),
    [alertLang, category, analysis.score, analysis.level, summaryLine, primaryUrl]
  );

  const checkedCount = useMemo(
    () => EVIDENCE_CHECKLIST.filter((item) => checkedItems[item.id]).length,
    [checkedItems]
  );
  const progressPct = Math.round((checkedCount / EVIDENCE_CHECKLIST.length) * 100);
  const summaryCharCount = displayedSummary.length;
  const meetsNcrpMin = summaryCharCount >= 200;

  const findResource = (id: string) => resources.find((r) => r.id === id);
  const res1930 = findResource('cybercrime-1930');
  const resNcrp = findResource('ncrp-portal');
  const resChakshu = findResource('sanchar-saathi-chakshu');
  const resPortal = findResource('sanchar-saathi-portal');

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

  const handleClearDetails = () => {
    setDateTime('');
    setSuspectContact('');
    setAmountInr('');
    setUtrNumber('');
    setBankOrApp('');
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-8 text-[#F1F5F9]">
      {/* Pre-filled Scan Context Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#263554] bg-[#131E36] px-4 py-3 text-xs">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              analysis.level === 'safe' ? 'bg-[#10B981]' : 'bg-[#EF4444]'
            }`}
          />
          <span className="text-[#CBD5E1]">
            Pre-filled from your last scan ·{' '}
            <strong className="text-[#F8FAFC]">
              {category} ({analysis.score}/100 {analysis.level.toUpperCase()})
            </strong>
          </span>
        </div>
        <button
          type="button"
          onClick={handleClearDetails}
          className="font-semibold text-[#94A3B8] transition hover:text-white"
        >
          Clear details
        </button>
      </div>

      {/* Quick Triage — 3 Fast Questions */}
      <section className="rounded-2xl border border-[#263554] bg-[#131E36] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.25)] sm:p-6">
        <h2
          className="text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-[26px]"
          style={{ fontFamily: 'Georgia, Cambria, "Times New Roman", serif' }}
        >
          Quick Triage — Answer 3 fast questions
        </h2>
        <p className="mt-1 text-xs text-[#94A3B8] sm:text-sm">
          Get your exact first steps in 5 seconds. Everything stays in your browser.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          {/* Q1 */}
          <div className="flex flex-col justify-between rounded-xl border border-[#263554] bg-[#090F1D]/70 p-4">
            <p className="mb-3 text-sm font-semibold text-[#F1F5F9]">1. Money debited?</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={moneyDebited}
                onClick={() => setMoneyDebited(true)}
                className={`min-h-[40px] rounded-lg text-xs font-bold transition ${
                  moneyDebited
                    ? 'bg-[#B91C1C] text-white'
                    : 'border border-[#263554] bg-[#1C2A48] text-[#CBD5E1]'
                }`}
              >
                Yes
              </button>
              <button
                type="button"
                aria-pressed={!moneyDebited}
                onClick={() => setMoneyDebited(false)}
                className={`min-h-[40px] rounded-lg text-xs font-bold transition ${
                  !moneyDebited
                    ? 'bg-[#1D4ED8] text-white'
                    : 'border border-[#263554] bg-[#1C2A48] text-[#CBD5E1]'
                }`}
              >
                No
              </button>
            </div>
          </div>

          {/* Q2 */}
          <div className="flex flex-col justify-between rounded-xl border border-[#263554] bg-[#090F1D]/70 p-4">
            <p className="mb-3 text-sm font-semibold text-[#F1F5F9]">2. Shared OTP or UPI PIN?</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={sharedOtp}
                onClick={() => setSharedOtp(true)}
                className={`min-h-[40px] rounded-lg text-xs font-bold transition ${
                  sharedOtp
                    ? 'bg-[#B45309] text-white'
                    : 'border border-[#263554] bg-[#1C2A48] text-[#CBD5E1]'
                }`}
              >
                Yes
              </button>
              <button
                type="button"
                aria-pressed={!sharedOtp}
                onClick={() => setSharedOtp(false)}
                className={`min-h-[40px] rounded-lg text-xs font-bold transition ${
                  !sharedOtp
                    ? 'bg-[#1D4ED8] text-white'
                    : 'border border-[#263554] bg-[#1C2A48] text-[#CBD5E1]'
                }`}
              >
                No
              </button>
            </div>
          </div>

          {/* Q3 */}
          <div className="flex flex-col justify-between rounded-xl border border-[#263554] bg-[#090F1D]/70 p-4">
            <p className="mb-3 text-sm font-semibold text-[#F1F5F9]">
              3. Installed AnyDesk / TeamViewer / RustDesk?
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={installedRemote}
                onClick={() => setInstalledRemote(true)}
                className={`min-h-[40px] rounded-lg text-xs font-bold transition ${
                  installedRemote
                    ? 'bg-[#B91C1C] text-white'
                    : 'border border-[#263554] bg-[#1C2A48] text-[#CBD5E1]'
                }`}
              >
                Yes
              </button>
              <button
                type="button"
                aria-pressed={!installedRemote}
                onClick={() => setInstalledRemote(false)}
                className={`min-h-[40px] rounded-lg text-xs font-bold transition ${
                  !installedRemote
                    ? 'bg-[#1D4ED8] text-white'
                    : 'border border-[#263554] bg-[#1C2A48] text-[#CBD5E1]'
                }`}
              >
                No
              </button>
            </div>
          </div>
        </div>

        {/* Dynamic Action Banner */}
        <div
          className={`mt-4 rounded-xl border p-4 ${
            moneyDebited || installedRemote
              ? 'border-[#B91C1C]/70 bg-[#450A0A]'
              : sharedOtp
                ? 'border-[#B45309]/70 bg-[#451A03]'
                : 'border-[#0F766E]/70 bg-[#064E3B]'
          }`}
        >
          <p className="flex items-center gap-2 text-sm font-bold text-white">
            <AlertCircle className="h-4 w-4 shrink-0" />
            Do These Steps First
          </p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs leading-relaxed text-[#F1F5F9] sm:text-sm">
            {prioritySteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
      </section>

      {/* Official India Channels (2x2 Grid) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3
            className="text-xl font-bold text-[#F8FAFC]"
            style={{ fontFamily: 'Georgia, Cambria, "Times New Roman", serif' }}
          >
            Official India Channels
          </h3>
          <span className="text-xs text-[#94A3B8]">Verified Govt &amp; Telecom Portals</span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* 1930 */}
          <article
            className={`flex flex-col justify-between rounded-2xl border p-5 ${
              moneyDebited
                ? 'border-[#B91C1C]/80 bg-[#131E36] ring-1 ring-[#B91C1C]/40'
                : 'border-[#263554] bg-[#131E36]'
            }`}
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-[#450A0A] px-2.5 py-0.5 text-[11px] font-semibold text-[#FECACA]">
                  Money Lost · Golden Hour
                </span>
                <span className="text-[11px] text-[#94A3B8]">24×7 Toll-Free MHA</span>
              </div>
              <h4 className="text-base font-bold text-[#F8FAFC]">
                {res1930?.title ?? 'Call 1930 — Cyber Fraud Helpline'}
              </h4>
              <p className="text-xs leading-relaxed text-[#CBD5E1] sm:text-sm">
                {res1930?.description ??
                  'Call immediately if money was debited. Have your 12-digit UTR, bank name, and transaction timestamp ready.'}
              </p>
            </div>
            <a
              href="tel:1930"
              className="mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#B91C1C] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#991B1B]"
            >
              <PhoneCall className="h-4 w-4" />
              Dial 1930
            </a>
          </article>

          {/* NCRP */}
          <article className="flex flex-col justify-between rounded-2xl border border-[#263554] bg-[#131E36] p-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-[#172554] px-2.5 py-0.5 text-[11px] font-semibold text-[#DBEAFE]">
                  Formal Complaint
                </span>
                <span className="font-mono text-[11px] text-[#94A3B8]">cybercrime.gov.in</span>
              </div>
              <h4 className="text-base font-bold text-[#F8FAFC]">
                {resNcrp?.title ?? 'cybercrime.gov.in (NCRP)'}
              </h4>
              <p className="text-xs leading-relaxed text-[#CBD5E1] sm:text-sm">
                Upload ID proof in <strong>.jpg/.jpeg/.png</strong> (max 5 MB) and write a 200+ character description without <code>#$@^*</code> symbols.
              </p>
            </div>
            <a
              href="https://cybercrime.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#263554] bg-[#1C2A48] px-4 py-2 text-sm font-semibold text-[#F8FAFC] transition hover:border-[#384C75]"
            >
              Open NCRP Portal
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </article>

          {/* Chakshu */}
          <article
            className={`flex flex-col justify-between rounded-2xl border p-5 ${
              !moneyDebited
                ? 'border-[#0F766E]/80 bg-[#131E36] ring-1 ring-[#0F766E]/40'
                : 'border-[#263554] bg-[#131E36]'
            }`}
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-[#064E3B] px-2.5 py-0.5 text-[11px] font-semibold text-[#A7F3D0]">
                  No Money Lost Yet
                </span>
                <span className="font-mono text-[11px] text-[#94A3B8]">
                  {resChakshu?.contact ?? 'sancharsaathi.gov.in/sfc/'}
                </span>
              </div>
              <h4 className="text-base font-bold text-[#F8FAFC]">
                {resChakshu?.title ?? 'Chakshu — Sanchar Saathi'}
              </h4>
              <p className="text-xs leading-relaxed text-[#CBD5E1] sm:text-sm">
                {resChakshu?.description ??
                  'Report suspected fraud calls, SMS, or WhatsApp messages before any financial loss occurs so DoT can block the sender.'}
              </p>
            </div>
            <a
              href={resChakshu?.url ?? 'https://sancharsaathi.gov.in/sfc/'}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#263554] bg-[#1C2A48] px-4 py-2 text-sm font-semibold text-[#F8FAFC] transition hover:border-[#384C75]"
            >
              Report on Chakshu
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </article>

          {/* Sanchar Saathi Portal */}
          <article className="flex flex-col justify-between rounded-2xl border border-[#263554] bg-[#131E36] p-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-[#1C2A48] px-2.5 py-0.5 text-[11px] font-semibold text-[#CBD5E1]">
                  Extra Telecom Tools
                </span>
                <span className="font-mono text-[11px] text-[#94A3B8]">sancharsaathi.gov.in</span>
              </div>
              <h4 className="text-base font-bold text-[#F8FAFC]">
                {resPortal?.title ?? 'Sanchar Saathi Official Portal'}
              </h4>
              <p className="text-xs leading-relaxed text-[#CBD5E1] sm:text-sm">
                {resPortal?.description ??
                  'Check SIM connections issued in your name (TAFCOP) or block a lost/stolen handset via CEIR.'}
              </p>
            </div>
            <a
              href="https://sancharsaathi.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#263554] bg-[#1C2A48] px-4 py-2 text-sm font-semibold text-[#F8FAFC] transition hover:border-[#384C75]"
            >
              Visit Portal
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </article>
        </div>
      </section>

      {/* Incident Details (5 cols) + Complaint Summary (7 cols) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="space-y-3 rounded-2xl border border-[#263554] bg-[#131E36] p-5 lg:col-span-5">
          <div>
            <h3 className="text-base font-bold text-[#F8FAFC]">Incident Details</h3>
            <p className="text-xs text-[#94A3B8]">Auto-fills your summary and 1930 call script.</p>
          </div>

          <div className="space-y-3">
            <div>
              <label htmlFor="kl-dt" className="mb-1 block text-xs font-medium text-[#CBD5E1]">
                Date &amp; Time
              </label>
              <input
                id="kl-dt"
                type="text"
                value={dateTime}
                onChange={(e) => setDateTime(e.target.value)}
                placeholder="29 Dec 2026, 15:40 IST"
                className="min-h-[42px] w-full rounded-xl border border-[#263554] bg-[#090F1D] px-3 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="kl-suspect" className="mb-1 block text-xs font-medium text-[#CBD5E1]">
                Suspect Phone / UPI / Handle
              </label>
              <input
                id="kl-suspect"
                type="text"
                value={suspectContact}
                onChange={(e) => setSuspectContact(e.target.value)}
                placeholder="+91-98XXX-XXXXX / kyc-help@okaxis"
                className="min-h-[42px] w-full rounded-xl border border-[#263554] bg-[#090F1D] px-3 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            {moneyDebited && (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="kl-amt" className="mb-1 block text-xs font-medium text-[#CBD5E1]">
                      Amount (INR)
                    </label>
                    <input
                      id="kl-amt"
                      type="text"
                      inputMode="decimal"
                      value={amountInr}
                      onChange={(e) => setAmountInr(e.target.value)}
                      placeholder="14500"
                      className="min-h-[42px] w-full rounded-xl border border-[#263554] bg-[#090F1D] px-3 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="kl-bank" className="mb-1 block text-xs font-medium text-[#CBD5E1]">
                      Bank / UPI App
                    </label>
                    <input
                      id="kl-bank"
                      type="text"
                      value={bankOrApp}
                      onChange={(e) => setBankOrApp(e.target.value)}
                      placeholder="SBI YONO / GPay"
                      className="min-h-[42px] w-full rounded-xl border border-[#263554] bg-[#090F1D] px-3 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="kl-utr" className="mb-1 block text-xs font-medium text-[#CBD5E1]">
                    12-Digit UTR / Transaction ID
                  </label>
                  <input
                    id="kl-utr"
                    type="text"
                    inputMode="numeric"
                    value={utrNumber}
                    onChange={(e) => setUtrNumber(e.target.value)}
                    placeholder="636419284712"
                    className="min-h-[42px] w-full rounded-xl border border-[#263554] bg-[#090F1D] px-3 font-mono text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
              </>
            )}
          </div>
        </section>

        <div className="space-y-4 lg:col-span-7">
          <section className="space-y-3 rounded-2xl border border-[#263554] bg-[#131E36] p-5">
            <h3 className="text-base font-bold text-[#F8FAFC]">Copyable Complaint Summary</h3>

            <div className="inline-flex rounded-xl border border-[#263554] bg-[#090F1D] p-1">
              <button
                type="button"
                onClick={() => setNcrpSafe(false)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  !ncrpSafe ? 'bg-[#1C2A48] text-white' : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Standard Summary
              </button>
              <button
                type="button"
                onClick={() => setNcrpSafe(true)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  ncrpSafe ? 'bg-[#172554] text-[#DBEAFE]' : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                NCRP Portal-Safe (strips #$@^*)
              </button>
            </div>

            <textarea
              readOnly
              aria-label="Generated complaint summary"
              value={displayedSummary}
              rows={7}
              className="w-full rounded-xl border border-[#263554] bg-[#090F1D] px-4 py-3 font-mono text-xs leading-relaxed text-[#E2E8F0] focus:outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono text-[#94A3B8]" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {summaryCharCount} / 200 min chars recommended for NCRP
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  meetsNcrpMin
                    ? 'bg-[#064E3B] text-[#A7F3D0]'
                    : 'bg-[#451A03] text-[#FDE68A]'
                }`}
              >
                {meetsNcrpMin ? 'Ready for Portal' : 'Add more detail'}
              </span>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => {
                  void handleCopySummary();
                }}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white transition ${
                  summaryCopied ? 'bg-[#0F766E]' : 'bg-[#1D4ED8] hover:bg-[#1E40AF]'
                }`}
              >
                <Copy className="h-4 w-4" />
                {summaryCopied ? 'Copied!' : 'Copy Summary'}
              </button>
              <button
                type="button"
                onClick={handleDownloadReport}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#263554] bg-[#1C2A48] px-4 py-2 text-sm font-semibold text-[#F8FAFC] transition hover:border-[#384C75]"
              >
                <Download className="h-4 w-4" />
                {downloadedNotice ? 'Downloaded!' : 'Download .txt Report'}
              </button>
            </div>
          </section>

          {/* Collapsible Read-Aloud Call Script */}
          <details className="group overflow-hidden rounded-2xl border border-[#263554] bg-[#131E36]">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-5 py-3.5 text-sm font-semibold text-[#F1F5F9] hover:bg-[#1C2A48]/50">
              <span className="flex items-center gap-2">
                <PhoneCall className="h-4 w-4 text-[#60A5FA]" />
                Read-Aloud Call Script (1930 / Bank)
              </span>
              <ChevronDown className="h-4 w-4 text-[#94A3B8] transition-transform group-open:rotate-180" />
            </summary>
            <div className="border-t border-[#263554] bg-[#090F1D]/80 px-5 py-4 text-xs leading-relaxed text-[#E2E8F0] sm:text-sm">
              {callScript}
            </div>
          </details>
        </div>
      </div>

      {/* Evidence Checklist + 5 Golden Safety Rules */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-[#263554] bg-[#131E36] p-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[#F8FAFC]">Evidence Checklist</h3>
            <span className="rounded-full bg-[#172554] px-2.5 py-0.5 font-mono text-xs font-bold text-[#DBEAFE]">
              {checkedCount} / {EVIDENCE_CHECKLIST.length} collected
            </span>
          </div>
          <div className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-[#263554]">
            <div
              className="h-full rounded-full bg-[#0F766E] transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <ul className="space-y-2">
            {EVIDENCE_CHECKLIST.map((item) => {
              const checked = Boolean(checkedItems[item.id]);
              return (
                <li key={item.id}>
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#263554] bg-[#090F1D]/60 p-3 transition hover:border-[#384C75]">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setCheckedItems((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                      }
                      className="mt-0.5 h-4 w-4 rounded accent-[#1D4ED8]"
                    />
                    <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2">
                      <span
                        className={`text-xs font-medium sm:text-sm ${
                          checked ? 'line-through text-[#94A3B8]' : 'text-[#F1F5F9]'
                        }`}
                      >
                        {item.label}
                      </span>
                      {item.requiredForLoss && (
                        <span className="shrink-0 rounded-full bg-[#451A03] px-2 py-0.5 text-[10px] font-semibold text-[#FDE68A]">
                          Needed if money lost
                        </span>
                      )}
                    </div>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="rounded-2xl border border-[#B45309]/70 bg-[#451A03]/65 p-5">
          <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-[#FDE68A]">
            <ShieldAlert className="h-4 w-4" />
            5 Golden Safety Rules
          </h3>
          <ol className="list-decimal space-y-2.5 pl-5 text-xs leading-relaxed text-[#FEF3C7] sm:text-sm">
            {GOLDEN_SAFETY_RULES.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ol>
        </section>
      </div>

      {/* Warn Your Family Group */}
      <section className="space-y-4 rounded-2xl border border-[#263554] bg-[#131E36] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#F8FAFC]">Warn Your Family Group</h3>
            <p className="text-xs text-[#94A3B8]">
              Share a clear, non-clickable warning with parents and shopkeepers.
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-[#263554] bg-[#090F1D] p-1">
            {(['en', 'hi', 'hinglish'] as AlertLanguage[]).map((lang) => (
              <button
                key={lang}
                type="button"
                aria-pressed={alertLang === lang}
                onClick={() => setAlertLang(lang)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  alertLang === lang
                    ? 'bg-[#1C2A48] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {FAMILY_ALERT_TEMPLATES[lang].label}
              </button>
            ))}
          </div>
        </div>

        <div className="max-w-2xl whitespace-pre-wrap break-words rounded-2xl border border-[#0F766E]/60 bg-[#064E3B] p-4 text-xs leading-relaxed text-[#ECFDF5] sm:text-sm">
          {familyAlertText}
          <div className="mt-2 flex items-center justify-end gap-1 text-[10px] text-[#A7F3D0]">
            <span>Preview · ✓✓</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => {
              void handleCopyAlert();
            }}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#263554] bg-[#1C2A48] px-4 py-2 text-sm font-semibold text-[#F8FAFC] transition hover:border-[#384C75]"
          >
            <Copy className="h-4 w-4" />
            {alertCopied ? 'Copied!' : 'Copy Alert'}
          </button>
          <a
            href={buildWhatsAppShareUrl(familyAlertText)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#0D9488]"
          >
            <Share2 className="h-4 w-4" />
            Share on WhatsApp
          </a>
        </div>
      </section>

      <footer className="text-center text-[11px] text-[#94A3B8]">
        KavachLens is an educational triage and reporting-prep tool—not legal advice, and it does not submit complaints to government portals automatically.
      </footer>
    </div>
  );
}

export default IndiaActionKit;
