import { memo, useCallback, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ClipboardCopy,
  Download,
  ExternalLink,
  FileText,
  MessageCircle,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import {
  EVIDENCE_CHECKLIST,
  FAMILY_ALERT_TEMPLATES,
  GOLDEN_SAFETY_RULES,
  SAFETY_RESOURCES as defaultSafetyResources,
  buildComplaintSummary,
  buildWhatsAppShareUrl,
  downloadTextReport,
} from '../data/safetyResources';
import type { AlertLanguage, IndiaActionKitProps, SafetyResource } from '../types';

interface PriorityStep {
  id: string;
  urgency: 'IMMEDIATE' | 'NEXT' | 'PREVENT';
  title: string;
  detail: string;
}

const ALERT_LANGUAGES: { id: AlertLanguage; label: string; badge: string }[] = [
  { id: 'en', label: 'EN', badge: 'English' },
  { id: 'hi', label: 'हिन्दी', badge: 'Hindi' },
  { id: 'hinglish', label: 'Hinglish', badge: 'Hinglish' },
];

function getResourceHref(resource: SafetyResource): string | null {
  if (resource.url && resource.url.startsWith('https://')) {
    return resource.url;
  }
  const digits = resource.contact.replace(/[^0-9+]/g, '');
  if (/^\+?\d{3,15}$/.test(digits)) {
    return `tel:${digits}`;
  }
  return null;
}

async function copyToClipboard(text: string): Promise<boolean> {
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
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function defangPreview(url: string): string {
  return url
    .replace(/^http(s?):\/\//i, (_, s: string) => `hxxp${s}://`)
    .replace(/\./g, '[.]');
}

interface WhatsAppAlertCardProps {
  alertLang: AlertLanguage;
  familyAlertText: string;
  alertCopied: boolean;
  onSelectLang: (lang: AlertLanguage) => void;
  onCopyAlert: () => void;
}

const WhatsAppAlertCard = memo(function WhatsAppAlertCard({
  alertLang,
  familyAlertText,
  alertCopied,
  onSelectLang,
  onCopyAlert,
}: WhatsAppAlertCardProps) {
  return (
    <section
      aria-label="WhatsApp Family Alert Card"
      className="rounded-xl border border-[#1E2536] bg-[#0D111A] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2536] pb-3">
        <div className="flex items-center gap-2">
          <MessageCircle className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-semibold tracking-tight text-zinc-100">
              WhatsApp Family Alert Card
            </h3>
            <p className="text-xs text-zinc-400">Warn parents &amp; relatives in 1 tap.</p>
          </div>
        </div>

        {/* Language Segmented Switcher */}
        <div
          role="group"
          aria-label="Select Family Alert Language"
          className="inline-flex rounded-lg border border-[#1E2536] bg-[#05070B] p-1"
        >
          {ALERT_LANGUAGES.map((lang) => {
            const active = alertLang === lang.id;
            return (
              <button
                key={lang.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectLang(lang.id)}
                className={`kl-pressable inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-md px-3 py-1 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[36px] sm:min-w-[44px] sm:px-2.5 ${
                  active
                    ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/40'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {lang.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Realistic Dark-Mode WhatsApp Bubble Mock */}
      <div className="mt-4 overflow-hidden rounded-xl border border-[#1E2536] bg-[#0B141A]">
        <div className="flex items-center justify-between border-b border-[#1B2A33] bg-[#111B21] px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <span
              translate="no"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 font-mono text-xs font-bold text-emerald-300"
            >
              KL
            </span>
            <div>
              <p className="text-xs font-semibold text-zinc-100">KavachLens Family Group</p>
              <p className="text-[11px] text-emerald-400">
                Local Advisory &middot;{' '}
                {ALERT_LANGUAGES.find((l) => l.id === alertLang)?.badge}
              </p>
            </div>
          </div>
          <span className="rounded bg-[#1F2C34] px-2 py-0.5 font-mono text-[11px] text-zinc-300">
            PREVIEW
          </span>
        </div>

        <div className="p-3.5">
          <div className="break-words rounded-lg rounded-tl-none border border-[#1D594B]/60 bg-[#005C4B]/35 p-3 text-xs leading-relaxed whitespace-pre-wrap text-zinc-100">
            {familyAlertText}
            <div className="mt-2 flex items-center justify-end gap-1 font-mono text-[11px] text-emerald-300/90">
              <span>Offline Verified</span>
              <CheckCheck className="h-3.5 w-3.5 shrink-0 text-sky-300" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={onCopyAlert}
          className={`kl-pressable inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
            alertCopied
              ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200'
              : 'border-[#283249] bg-[#121826] text-zinc-100 hover:border-emerald-400/50'
          }`}
        >
          {alertCopied ? (
            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
          ) : (
            <ClipboardCopy className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
          )}
          <span>{alertCopied ? 'Copied ✓' : 'Copy Alert'}</span>
        </button>

        <a
          href={buildWhatsAppShareUrl(familyAlertText)}
          target="_blank"
          rel="noopener noreferrer"
          className="kl-pressable inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
        >
          <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Share on WhatsApp</span>
        </a>
      </div>
    </section>
  );
});

const VerifiedResourcesPanel = memo(function VerifiedResourcesPanel({
  resources,
}: {
  resources: SafetyResource[];
}) {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <section
        aria-label="Verified Indian Safety Resources"
        className="rounded-xl border border-[#1E2536] bg-[#0D111A] p-4 sm:p-5 lg:col-span-7"
      >
        <div className="border-b border-[#1E2536] pb-3">
          <h3 className="text-base font-semibold tracking-tight text-zinc-100">
            Verified Indian Safety &amp; Banking Channels ({resources.length})
          </h3>
          <p className="mt-0.5 text-xs text-zinc-400">
            All external links are strictly verified `.gov.in`, NPCI, RBI, or `1930` official
            destinations.
          </p>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {resources.map((res: SafetyResource) => {
            const safeHref = getResourceHref(res);
            const isExternal = Boolean(safeHref && safeHref.startsWith('https://'));

            return (
              <div
                key={res.id}
                className="flex flex-col justify-between rounded-lg border border-[#171D2B] bg-[#05070B] p-3.5 transition-colors duration-150 hover:border-[#2C3752]"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded border border-[#242D42] bg-[#0D111A] px-2 py-0.5 font-mono text-[11px] text-sky-300">
                      {res.category.replace(/_/g, ' ')}
                    </span>
                    {res.available24x7 && (
                      <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
                        24&times;7
                      </span>
                    )}
                  </div>
                  <h4 className="mt-2 text-xs font-semibold text-zinc-100 sm:text-sm">
                    {res.title}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                    {res.description}
                  </p>
                  {res.steps.length > 0 && (
                    <ul className="mt-2 space-y-1 border-t border-[#171D2B] pt-2 text-[11px] text-zinc-300">
                      {res.steps.slice(0, 2).map((step) => (
                        <li key={step} className="line-clamp-1">
                          &bull; {step}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#171D2B] pt-2">
                  <span
                    translate="no"
                    className="truncate font-mono text-[11px] font-medium text-emerald-300"
                  >
                    {res.contact}
                  </span>
                  {safeHref && (
                    <a
                      href={safeHref}
                      target={isExternal ? '_blank' : undefined}
                      rel={isExternal ? 'noopener noreferrer' : undefined}
                      className="kl-pressable inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded border border-[#283249] bg-[#121826] px-3 py-1 font-mono text-[11px] font-medium text-sky-300 hover:border-sky-400/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[30px] sm:px-2.5"
                    >
                      <span>{isExternal ? 'Open' : 'Call'}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section
        aria-label="5 Golden Cyber Safety Rules"
        className="rounded-xl border border-[#1E2536] bg-[#0D111A] p-4 sm:p-5 lg:col-span-5"
      >
        <div className="flex items-center gap-2 border-b border-[#1E2536] pb-3">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <div>
            <h3 className="text-base font-semibold tracking-tight text-zinc-100">
              5 Golden Anti-Scam Habits
            </h3>
            <p className="text-xs text-zinc-400">Core digital hygiene for Indian UPI &amp; banking.</p>
          </div>
        </div>

        <ul className="mt-3 space-y-2">
          {GOLDEN_SAFETY_RULES.map((rule, idx) => (
            <li
              key={rule}
              className="flex items-start gap-2.5 rounded-lg border border-[#171D2B] bg-[#05070B] p-3 text-xs leading-relaxed text-zinc-300"
            >
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border border-emerald-500/35 bg-emerald-500/10 font-mono text-[11px] font-bold text-emerald-300 tabular-nums">
                {idx + 1}
              </span>
              <span>{rule}</span>
            </li>
          ))}
        </ul>

        <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/[0.06] p-3 text-[11px] leading-relaxed text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
          <span>
            KavachLens generates complaint text offline for convenience. Always submit reports
            yourself directly at <span className="font-mono font-semibold">cybercrime.gov.in</span>{' '}
            or by calling <span className="font-mono font-semibold">1930</span>.
          </span>
        </div>
      </section>
    </div>
  );
});

export const IndiaActionKit = memo(function IndiaActionKit({
  analysis,
  inputText,
  resources = defaultSafetyResources,
}: IndiaActionKitProps) {
  // Quick incident triage state
  const [moneyDebited, setMoneyDebited] = useState<boolean>(true);
  const [sharedOtp, setSharedOtp] = useState<boolean>(false);
  const [installedRemote, setInstalledRemote] = useState<boolean>(false);

  // Incident form fields (100% local in-memory state)
  const [dateTime, setDateTime] = useState<string>('');
  const [suspectContact, setSuspectContact] = useState<string>('');
  const [amountInr, setAmountInr] = useState<string>('');
  const [utrNumber, setUtrNumber] = useState<string>('');
  const [bankOrApp, setBankOrApp] = useState<string>('');
  const [ncrpSafe, setNcrpSafe] = useState<boolean>(true);

  // Action feedback & checklist state
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [showCallScript, setShowCallScript] = useState<boolean>(false);
  const [alertLang, setAlertLang] = useState<AlertLanguage>('hinglish');
  const [summaryCopied, setSummaryCopied] = useState<boolean>(false);
  const [alertCopied, setAlertCopied] = useState<boolean>(false);
  const [downloadedNotice, setDownloadedNotice] = useState<boolean>(false);

  const triageMode = moneyDebited ? 'loss' : 'no-loss';
  const primaryUrl = analysis.urls[0]?.raw;
  const category = analysis.matchedRules[0]?.name ?? 'Suspected Online Fraud';
  const summaryLine = inputText.trim()
    ? analysis.summary
    : 'No message scanned yet — manual incident details recorded locally.';

  const prioritySteps = useMemo<PriorityStep[]>(() => {
    const steps: PriorityStep[] = [];

    if (moneyDebited) {
      steps.push({
        id: 'step-1930',
        urgency: 'IMMEDIATE',
        title: 'Call 1930 Within the Golden Hour',
        detail:
          'Dial 1930 right away with your UTR / Transaction Reference and victim bank/UPI app ready so cyber police can place a lien on beneficiary accounts before funds are withdrawn.',
      });
      steps.push({
        id: 'step-ncrp',
        urgency: 'IMMEDIATE',
        title: 'File Official Complaint on cybercrime.gov.in',
        detail:
          'Submit under "Report Financial Fraud" using the generated summary below and save your NCRP Acknowledgement Number.',
      });
    } else {
      steps.push({
        id: 'step-chakshu',
        urgency: 'PREVENT',
        title: 'Report Scam Number/Link on Sanchar Saathi Chakshu',
        detail:
          'No money left your account — submit the scam SMS, WhatsApp sender, or call number on sancharsaathi.gov.in/sfc so telecom operators block the fraudster.',
      });
    }

    if (sharedOtp) {
      steps.push({
        id: 'step-bank-freeze',
        urgency: 'IMMEDIATE',
        title: 'Block Cards, UPI ID & Reset NetBanking Credentials',
        detail:
          'Call your bank fraud helpline to temporarily freeze debit/credit cards, disable UPI PIN/netbanking, and review recent mini-statements for unauthorized mandates.',
      });
    }

    if (installedRemote) {
      steps.push({
        id: 'step-rat-clean',
        urgency: 'IMMEDIATE',
        title: 'Disconnect Internet & Remove Unknown APKs / Screen-Share Apps',
        detail:
          'Enable Airplane Mode immediately. Uninstall AnyDesk, TeamViewer, QuickSupport, or sideloaded KYC/courier APKs before reconnecting mobile data.',
      });
    }

    steps.push({
      id: 'step-evidence',
      urgency: 'NEXT',
      title: 'Preserve Screenshots, SMS Headers & Transaction IDs',
      detail:
        'Do not delete the chat or SMS thread. Export uncropped screenshots showing the full phone number, URL, and date/time.',
    });

    return steps;
  }, [installedRemote, moneyDebited, sharedOtp]);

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
      primaryUrl,
      summaryLine,
      originalMessage: inputText,
    }),
    [
      amountInr,
      analysis.level,
      analysis.score,
      bankOrApp,
      category,
      dateTime,
      inputText,
      primaryUrl,
      summaryLine,
      suspectContact,
      triageMode,
      utrNumber,
    ]
  );

  const displayedSummary = useMemo(
    () => buildComplaintSummary(complaintInput, { ncrpSafe }),
    [complaintInput, ncrpSafe]
  );

  const fullReportForDownload = useMemo(
    () => buildComplaintSummary(complaintInput, { ncrpSafe: false }),
    [complaintInput]
  );

  const callScript = useMemo(() => {
    const amountLabel = amountInr.trim() ? `Rs. ${amountInr.trim()}` : 'an unauthorized amount';
    const bankLabel = bankOrApp.trim() || 'my bank / UPI account';
    const utrLabel = utrNumber.trim() || '[UTR / Reference Number]';
    const contactLabel = suspectContact.trim() || '[Scammer Phone / Header]';

    if (triageMode === 'loss') {
      return `Hello, I am reporting an active online financial fraud under ${category}. Fraudulent transfer of ${amountLabel} occurred from ${bankLabel}, UTR number ${utrLabel}. The suspect contacted me from ${contactLabel}. Please freeze the beneficiary transaction immediately and register my 1930 Golden Hour hold request.`;
    }
    return `Hello, I received a targeted ${category} phishing attempt from ${contactLabel} attempting to steal credentials on ${bankLabel}. No money was debited, and I am reporting the sender details to prevent harm to other citizens.`;
  }, [amountInr, bankOrApp, category, suspectContact, triageMode, utrNumber]);

  const familyAlertText = useMemo(() => {
    const template = FAMILY_ALERT_TEMPLATES[alertLang] ?? FAMILY_ALERT_TEMPLATES.en;
    return template.build({
      category,
      riskScore: analysis.score,
      riskLevel: analysis.level,
      summaryLine,
      primaryUrl,
    });
  }, [alertLang, analysis.level, analysis.score, category, primaryUrl, summaryLine]);

  const checkedCount = useMemo(
    () => EVIDENCE_CHECKLIST.filter((item) => Boolean(checkedItems[item.id])).length,
    [checkedItems]
  );

  const toggleChecklist = useCallback((id: string) => {
    setCheckedItems((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const handleCopySummary = useCallback(async () => {
    const ok = await copyToClipboard(displayedSummary);
    if (ok) {
      setSummaryCopied(true);
      window.setTimeout(() => setSummaryCopied(false), 2000);
    }
  }, [displayedSummary]);

  const handleCopyAlert = useCallback(async () => {
    const ok = await copyToClipboard(familyAlertText);
    if (ok) {
      setAlertCopied(true);
      window.setTimeout(() => setAlertCopied(false), 2000);
    }
  }, [familyAlertText]);

  const handleDownloadReport = useCallback(() => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextReport(`kavachlens-incident-${stamp}.txt`, fullReportForDownload);
    setDownloadedNotice(true);
    window.setTimeout(() => setDownloadedNotice(false), 2200);
  }, [fullReportForDownload]);

  const handleClearDetails = useCallback(() => {
    setDateTime('');
    setSuspectContact('');
    setAmountInr('');
    setUtrNumber('');
    setBankOrApp('');
  }, []);

  const summaryCharCount = displayedSummary.length;
  const meetsNcrpMin = summaryCharCount >= 200;

  return (
    <div className="space-y-5">
      {/* Top Emergency Portals Strip (All 4 Official Indian Channels) */}
      <section
        aria-label="Official Indian Cyber Response Channels"
        className="rounded-xl border border-[#1E2536] bg-[#0D111A] p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 border-b border-[#1E2536] pb-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-500/40 bg-rose-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-rose-300">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                INDIA ACTION KIT
              </span>
              <span className="rounded-md border border-[#1E2536] bg-[#05070B] px-2 py-0.5 font-mono text-[11px] text-zinc-300 tabular-nums">
                Active Threat: {category} ({analysis.score}/100)
              </span>
              {primaryUrl && (
                <span
                  translate="no"
                  className="max-w-xs truncate rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] text-amber-200"
                >
                  {defangPreview(primaryUrl)}
                </span>
              )}
            </div>
            <h2 className="mt-2 text-[22px] font-semibold tracking-[-0.02em] text-zinc-50 sm:text-2xl">
              Rapid Fraud Response, Reporting &amp; Family Protection
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400 sm:text-sm">
              Built for calm execution under stress. Generate an NCRP-ready complaint draft offline
              and reach verified Indian authorities directly.
            </p>
          </div>
        </div>

        {/* 4 Official Action Portal Cards (1930, cybercrime.gov.in, Chakshu, Sanchar Saathi TAFCOP/CEIR) */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <a
            href="tel:1930"
            className={`kl-pressable group flex min-h-[120px] flex-col justify-between rounded-xl border p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 ${
              moneyDebited
                ? 'border-rose-500/60 bg-rose-500/[0.11] hover:border-rose-400'
                : 'border-rose-500/35 bg-rose-500/[0.06] hover:border-rose-400/70'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded border border-rose-500/45 bg-rose-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-rose-200">
                24&times;7 GOLDEN HOUR
              </span>
              <PhoneCall className="h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
            </div>
            <div className="mt-3">
              <p className="font-mono text-2xl font-bold tracking-tight text-zinc-50 tabular-nums">
                Dial 1930
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-zinc-300">
                National Cybercrime Helpline (I4C) · Freeze stolen UPI / bank transfers fast.
              </p>
            </div>
          </a>

          <a
            href="https://cybercrime.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="kl-pressable group flex min-h-[120px] flex-col justify-between rounded-xl border border-sky-500/35 bg-sky-500/[0.07] p-4 hover:border-sky-400 hover:bg-sky-500/[0.13] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded border border-sky-500/40 bg-sky-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-sky-200">
                OFFICIAL MHA NCRP
              </span>
              <ExternalLink className="h-4 w-4 shrink-0 text-sky-300" aria-hidden="true" />
            </div>
            <div className="mt-3">
              <p translate="no" className="font-mono text-base font-bold tracking-tight text-zinc-50 sm:text-lg">
                cybercrime.gov.in
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-zinc-300">
                Upload ID (.jpg/.png &le; 5 MB) &amp; 200+ char summary without #$@^* symbols.
              </p>
            </div>
          </a>

          <a
            href="https://sancharsaathi.gov.in/sfc/"
            target="_blank"
            rel="noopener noreferrer"
            className={`kl-pressable group flex min-h-[120px] flex-col justify-between rounded-xl border p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
              !moneyDebited
                ? 'border-emerald-500/60 bg-emerald-500/[0.11] hover:border-emerald-400'
                : 'border-emerald-500/35 bg-emerald-500/[0.06] hover:border-emerald-400/70'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-200">
                DOT CHAKSHU
              </span>
              <ExternalLink className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
            </div>
            <div className="mt-3">
              <p className="font-mono text-base font-bold tracking-tight text-zinc-50 sm:text-lg">
                Sanchar Saathi Chakshu
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-zinc-300">
                Report scam SMS headers, WhatsApp accounts, and spoofed caller numbers.
              </p>
            </div>
          </a>

          <a
            href="https://sancharsaathi.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="kl-pressable group flex min-h-[120px] flex-col justify-between rounded-xl border border-[#283249] bg-[#121826]/70 p-4 hover:border-sky-400/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded border border-[#2C3752] bg-[#0D111A] px-2 py-0.5 font-mono text-[11px] font-semibold text-zinc-200">
                TAFCOP &amp; CEIR
              </span>
              <ExternalLink className="h-4 w-4 shrink-0 text-zinc-300" aria-hidden="true" />
            </div>
            <div className="mt-3">
              <p translate="no" className="font-mono text-base font-bold tracking-tight text-zinc-50 sm:text-lg">
                sancharsaathi.gov.in
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-zinc-300">
                Audit SIM cards issued in your name (TAFCOP) or block stolen phones via CEIR.
              </p>
            </div>
          </a>
        </div>
      </section>

      {/* Quick Situation Triage + Priority Action Sequence */}
      <section
        aria-label="Quick Incident Triage and Priority Steps"
        className="rounded-xl border border-[#1E2536] bg-[#0D111A] p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 border-b border-[#1E2536] pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold tracking-tight text-zinc-100 sm:text-base">
              Quick Triage &mdash; What Just Happened?
            </h3>
            <p className="mt-0.5 text-xs text-zinc-400">
              Select what occurred to tailor your immediate checklist.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold ${
              triageMode === 'loss'
                ? 'border-rose-500/45 bg-rose-500/15 text-rose-200'
                : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
            }`}
          >
            {triageMode === 'loss' ? 'MODE: ACTIVE LOSS RESPONSE' : 'MODE: PREVENTIVE REPORT'}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          {[
            {
              id: 'triage-debited',
              question: '1. Was money debited or transferred?',
              value: moneyDebited,
              setter: setMoneyDebited,
            },
            {
              id: 'triage-otp',
              question: '2. Did you share OTP, PIN, or CVV?',
              value: sharedOtp,
              setter: setSharedOtp,
            },
            {
              id: 'triage-apk',
              question: '3. Installed APK / AnyDesk / screen-share?',
              value: installedRemote,
              setter: setInstalledRemote,
            },
          ].map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-3 rounded-lg border border-[#171D2B] bg-[#05070B] p-3.5"
            >
              <span className="text-xs font-medium text-zinc-200">{item.question}</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={item.value}
                  onClick={() => item.setter(true)}
                  className={`kl-pressable min-h-[44px] cursor-pointer rounded-md border font-mono text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[38px] ${
                    item.value
                      ? 'border-rose-500/55 bg-rose-500/15 text-rose-200'
                      : 'border-[#1E2536] bg-[#0D111A] text-zinc-400 hover:border-[#2C3752] hover:text-zinc-200'
                  }`}
                >
                  Yes
                </button>
                <button
                  type="button"
                  aria-pressed={!item.value}
                  onClick={() => item.setter(false)}
                  className={`kl-pressable min-h-[44px] cursor-pointer rounded-md border font-mono text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[38px] ${
                    !item.value
                      ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200'
                      : 'border-[#1E2536] bg-[#0D111A] text-zinc-400 hover:border-[#2C3752] hover:text-zinc-200'
                  }`}
                >
                  No
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Do These Steps First */}
        <div className="mt-4 space-y-2">
          <p className="font-mono text-[11px] font-semibold tracking-wider text-zinc-400">
            DO THESE STEPS FIRST
          </p>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {prioritySteps.map((step, index) => (
              <div
                key={step.id}
                className="flex items-start gap-3 rounded-lg border border-[#1E2536] bg-[#121826]/65 p-3.5"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-sky-500/40 bg-sky-500/15 font-mono text-xs font-bold text-sky-300 tabular-nums">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                        step.urgency === 'IMMEDIATE'
                          ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                          : step.urgency === 'PREVENT'
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                            : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                      }`}
                    >
                      {step.urgency}
                    </span>
                    <h4 className="text-xs font-semibold text-zinc-100 sm:text-sm">{step.title}</h4>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">{step.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Main Split: Left Complaint Studio (7 cols) + Right Family Alert & Directory (5 cols) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Incident Form + NCRP Complaint Generator + Call Script */}
        <section
          aria-label="Cybercrime Complaint Generator"
          className="space-y-4 rounded-xl border border-[#1E2536] bg-[#0D111A] p-4 sm:p-5 xl:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2536] pb-3">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-semibold tracking-tight text-zinc-100 sm:text-base">
                  1930 / NCRP Complaint Summary Generator
                </h3>
                <p className="text-xs text-zinc-400">
                  Formatted purely on your device &mdash; ready to copy or download as `.txt`.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(dateTime || suspectContact || amountInr || utrNumber || bankOrApp) && (
                <button
                  type="button"
                  onClick={handleClearDetails}
                  className="kl-pressable inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-md border border-[#283249] bg-[#121826] px-2.5 py-1 text-xs font-medium text-zinc-300 hover:border-sky-400/50 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[34px]"
                >
                  Clear details
                </button>
              )}

              <button
                type="button"
                role="switch"
                aria-checked={ncrpSafe}
                onClick={() => setNcrpSafe((prev) => !prev)}
                className={`kl-pressable inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1 font-mono text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[34px] sm:px-3 ${
                  ncrpSafe
                    ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                    : 'border-amber-500/45 bg-amber-500/15 text-amber-200'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${ncrpSafe ? 'bg-emerald-400' : 'bg-amber-400'}`}
                  aria-hidden="true"
                />
                {ncrpSafe ? 'NCRP-Safe Redaction: ON' : 'Raw Unmasked View'}
              </button>
            </div>
          </div>

          {/* Structured Form Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="kit-datetime" className="block text-xs font-medium text-zinc-300">
                Date &amp; Time of Incident
              </label>
              <input
                id="kit-datetime"
                name="incidentDateTime"
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={dateTime}
                onChange={(e) => setDateTime(e.target.value)}
                placeholder="e.g. 29 Dec 2026, 14:20 IST"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[#1E2536] bg-[#05070B] px-3 text-xs text-zinc-100 placeholder:text-zinc-400 focus:border-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[40px]"
              />
            </div>

            <div>
              <label htmlFor="kit-contact" className="block text-xs font-medium text-zinc-300">
                Suspect Phone / SMS Header / UPI ID
              </label>
              <input
                id="kit-contact"
                name="suspectContact"
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={suspectContact}
                onChange={(e) => setSuspectContact(e.target.value)}
                placeholder="e.g. +91-98XXXXXX10 or VM-FAKE"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[#1E2536] bg-[#05070B] px-3 text-xs text-zinc-100 placeholder:text-zinc-400 focus:border-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[40px]"
              />
            </div>

            <div>
              <label htmlFor="kit-amount" className="block text-xs font-medium text-zinc-300">
                Amount Lost (INR ₹)
              </label>
              <input
                id="kit-amount"
                name="amountInr"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                spellCheck={false}
                value={amountInr}
                onChange={(e) => setAmountInr(e.target.value)}
                placeholder="e.g. 12500 (or 0 if prevented)"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[#1E2536] bg-[#05070B] px-3 font-mono text-xs text-zinc-100 placeholder:text-zinc-400 focus:border-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[40px]"
              />
            </div>

            <div>
              <label htmlFor="kit-utr" className="block text-xs font-medium text-zinc-300">
                UTR / Bank Reference Number
              </label>
              <input
                id="kit-utr"
                name="utrNumber"
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={utrNumber}
                onChange={(e) => setUtrNumber(e.target.value)}
                placeholder="12-digit UPI / IMPS / NEFT Ref"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[#1E2536] bg-[#05070B] px-3 font-mono text-xs text-zinc-100 placeholder:text-zinc-400 focus:border-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[40px]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="kit-bank" className="block text-xs font-medium text-zinc-300">
                Your Bank / Payment App
              </label>
              <input
                id="kit-bank"
                name="bankOrApp"
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={bankOrApp}
                onChange={(e) => setBankOrApp(e.target.value)}
                placeholder="e.g. SBI YONO, HDFC UPI, PhonePe, Google Pay"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[#1E2536] bg-[#05070B] px-3 text-xs text-zinc-100 placeholder:text-zinc-400 focus:border-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[40px]"
              />
            </div>
          </div>

          {/* Recessed Complaint Draft Preview + NCRP 200-char Readiness */}
          <div className="rounded-lg border border-[#171D2B] bg-[#05070B] p-3.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold text-zinc-400">
                COMPLAINT SUMMARY PREVIEW
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                  {summaryCharCount} / 200 min chars for NCRP
                </span>
                <span
                  className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                    meetsNcrpMin
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                      : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                  }`}
                >
                  {meetsNcrpMin ? 'Ready for Portal' : 'Add more detail'}
                </span>
              </div>
            </div>
            <pre
              aria-label="Generated complaint summary"
              className="max-h-60 overflow-y-auto whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-zinc-200"
            >
              {displayedSummary}
            </pre>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                void handleCopySummary();
              }}
              className={`kl-pressable inline-flex min-h-[44px] min-w-[144px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 sm:flex-initial ${
                summaryCopied
                  ? 'border border-emerald-400/60 bg-emerald-500/20 text-emerald-100'
                  : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
              }`}
            >
              {summaryCopied ? (
                <Check className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
              ) : (
                <ClipboardCopy className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{summaryCopied ? 'Copied ✓' : 'Copy Summary'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadReport}
              className={`kl-pressable inline-flex min-h-[44px] min-w-[168px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:flex-initial ${
                downloadedNotice
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                  : 'border-[#283249] bg-[#121826] text-zinc-100 hover:border-sky-400/50 hover:bg-[#172033]'
              }`}
            >
              {downloadedNotice ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
              )}
              <span>{downloadedNotice ? 'Downloaded ✓' : 'Download .txt Report'}</span>
            </button>
          </div>

          {/* Collapsible 1930 Read-Aloud Script */}
          <div className="rounded-lg border border-[#1E2536] bg-[#121826]/60">
            <button
              type="button"
              aria-expanded={showCallScript}
              onClick={() => setShowCallScript((prev) => !prev)}
              className="kl-pressable flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-semibold text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <span className="flex items-center gap-2">
                <Volume2 className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                Read-Aloud Call Script (1930 / Bank)
              </span>
              <ChevronDown
                aria-hidden="true"
                className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-150 ${
                  showCallScript ? 'rotate-180 text-zinc-100' : ''
                }`}
              />
            </button>
            <div className="kl-accordion-grid" data-open={showCallScript ? 'true' : 'false'}>
              <div className="kl-accordion-inner">
                <div className="border-t border-[#1E2536] px-3.5 py-3 text-xs leading-relaxed text-zinc-300">
                  {callScript}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Right: WhatsApp Family Alert Card + Evidence Checklist */}
        <div className="space-y-5 xl:col-span-5">
          <WhatsAppAlertCard
            alertLang={alertLang}
            familyAlertText={familyAlertText}
            alertCopied={alertCopied}
            onSelectLang={setAlertLang}
            onCopyAlert={() => {
              void handleCopyAlert();
            }}
          />

          {/* Evidence Preservation Checklist */}
          <section
            aria-label="Evidence Preservation Checklist"
            className="rounded-xl border border-[#1E2536] bg-[#0D111A] p-4 sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold tracking-tight text-zinc-100">
                Evidence Preservation Checklist
              </h3>
              <span className="font-mono text-xs font-semibold text-sky-300 tabular-nums">
                {checkedCount} / {EVIDENCE_CHECKLIST.length}
              </span>
            </div>

            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#05070B]">
              <div
                className="h-full w-full origin-left rounded-full bg-sky-400 transition-transform duration-200 ease-out"
                style={{
                  transform: `scaleX(${
                    EVIDENCE_CHECKLIST.length > 0
                      ? checkedCount / EVIDENCE_CHECKLIST.length
                      : 0
                  })`,
                }}
              />
            </div>

            <ul className="mt-3 space-y-2">
              {EVIDENCE_CHECKLIST.map((item) => {
                const checked = Boolean(checkedItems[item.id]);
                return (
                  <li key={item.id}>
                    <label
                      className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 text-xs transition-colors duration-150 ${
                        checked
                          ? 'border-emerald-500/35 bg-emerald-500/[0.08] text-zinc-200'
                          : 'border-[#171D2B] bg-[#05070B] text-zinc-300 hover:border-[#242D42]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleChecklist(item.id)}
                        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-emerald-400"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center justify-between gap-2">
                          <strong
                            className={`font-medium ${
                              checked ? 'line-through text-zinc-400' : 'text-zinc-100'
                            }`}
                          >
                            {item.label}
                          </strong>
                          {item.requiredForLoss && (
                            <span className="shrink-0 rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-amber-200">
                              Needed if money lost
                            </span>
                          )}
                        </span>
                        {item.detail ? (
                          <span className="mt-0.5 block text-[11px] text-zinc-400">
                            {item.detail}
                          </span>
                        ) : null}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </div>

      {/* Verified Helplines Directory + 5 Golden Safety Rules */}
      <VerifiedResourcesPanel resources={resources} />

      <footer className="text-center text-xs text-zinc-400">
        KavachLens is an educational triage and reporting-prep tool &mdash; not legal advice, and it
        does not submit complaints to government portals automatically.
      </footer>
    </div>
  );
});

export default IndiaActionKit;
