import { memo, useCallback, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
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
import { getTrustLevelLabel, VT_UPLOAD_HOME_URL } from '../engine';
import {
  EVIDENCE_CHECKLIST,
  FAMILY_ALERT_TEMPLATES,
  GOLDEN_SAFETY_RULES,
  SAFETY_RESOURCES as defaultSafetyResources,
  buildComplaintSummary,
  buildWhatsAppShareUrl,
  downloadTextReport,
  type FileIncidentEvidence,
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
      className="kl-dossier-paper rounded-lg p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#9B8662]/35 pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#214231]/30 bg-[#214231] text-[#EAE7DF]">
            <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-serif-display text-lg font-semibold leading-tight text-[#141313]">
              WhatsApp Family Alert Card
            </h3>
            <p className="text-xs text-[#282728]">Warn parents &amp; relatives in 1 tap.</p>
          </div>
        </div>

        {/* Antique Gold / Forest Language Switcher */}
        <div
          role="group"
          aria-label="Select Family Alert Language"
          className="inline-flex rounded-md border border-[#9B8662]/45 bg-[#E7E3DC] p-1"
        >
          {ALERT_LANGUAGES.map((lang) => {
            const active = alertLang === lang.id;
            return (
              <button
                key={lang.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectLang(lang.id)}
                className={`kl-pressable inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded px-3 py-1 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#214231] sm:min-h-[34px] sm:min-w-[44px] sm:px-2.5 ${
                  active
                    ? 'bg-[#C7A67B] text-[#141313] shadow-[0_1px_2px_rgba(0,0,0,0.12)]'
                    : 'text-[#282728] hover:bg-[#EAE7DF]'
                }`}
              >
                {lang.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Warm Marble Editorial WhatsApp Preview */}
      <div className="mt-4 overflow-hidden rounded-md border border-[#9B8662]/40 bg-[#E7E3DC]">
        <div className="flex items-center justify-between border-b border-[#9B8662]/30 bg-[#214231] px-4 py-2.5 text-[#EAE7DF]">
          <div className="flex items-center gap-2.5">
            <span
              translate="no"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#DFC69B]/55 bg-[#172D22] font-mono text-xs font-bold text-[#DFC69B]"
            >
              KL
            </span>
            <div>
              <p className="text-xs font-semibold text-[#EAE7DF]">KavachLens Family Dispatch</p>
              <p className="text-[11px] text-[#DFC69B]">
                Local Advisory &middot;{' '}
                {ALERT_LANGUAGES.find((l) => l.id === alertLang)?.badge}
              </p>
            </div>
          </div>
          <span className="rounded border border-[#DFC69B]/40 bg-[#172D22] px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-[#DFC69B]">
            PREVIEW
          </span>
        </div>

        <div className="p-4">
          <div className="break-words rounded-md border border-[#214231]/30 bg-[#EAE7DF] p-3.5 text-xs leading-relaxed whitespace-pre-wrap text-[#282728]">
            {familyAlertText}
            <div className="mt-2.5 flex items-center justify-end gap-1 font-mono text-[11px] font-medium text-[#214231]">
              <span>Drafted Locally</span>
              <CheckCheck className="h-3.5 w-3.5 shrink-0 text-[#214231]" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={onCopyAlert}
          className={`kl-pressable inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#214231] ${
            alertCopied
              ? 'border-[#214231] bg-[#214231] text-[#EAE7DF]'
              : 'border-[#9B8662]/50 bg-[#E7E3DC] text-[#282728] hover:border-[#214231] hover:bg-[#DFC69B]/45'
          }`}
        >
          {alertCopied ? (
            <Check className="h-3.5 w-3.5 shrink-0 text-[#8BA38C]" aria-hidden="true" />
          ) : (
            <ClipboardCopy className="h-3.5 w-3.5 shrink-0 text-[#214231]" aria-hidden="true" />
          )}
          <span>{alertCopied ? 'Copied ✓' : 'Copy Alert'}</span>
        </button>

        <a
          href={buildWhatsAppShareUrl(familyAlertText)}
          target="_blank"
          rel="noopener noreferrer"
          className="kl-pressable inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-[#214231] bg-[#214231] px-3 py-2 text-xs font-semibold text-[#EAE7DF] hover:bg-[#172D22] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#214231]"
        >
          <MessageCircle className="h-3.5 w-3.5 shrink-0 text-[#DFC69B]" aria-hidden="true" />
          <span>Share on WhatsApp</span>
          <span className="rounded border border-[#DFC69B]/35 bg-[#172D22] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#DFC69B]">
            External Link
          </span>
        </a>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-[#282728]/85">
        Clicking Share opens external{' '}
        <span className="font-mono font-semibold">wa.me</span> with this alert draft pre-filled in
        the compose box.
      </p>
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
        aria-label="Official Indian Helpline and Portal Directory"
        className="kl-atelier-card rounded-lg p-5 sm:p-6 lg:col-span-7"
      >
        <div className="border-b border-[#9B8662]/22 pb-3.5">
          <h3 className="font-serif-display text-xl font-semibold text-[#EAE7DF]">
            Official Indian Helpline &amp; Portal Directory ({resources.length})
          </h3>
          <p className="mt-0.5 text-xs text-[#B8B2A7]">
            Direct reference links to government (&lsquo;.gov.in&rsquo;), NPCI, RBI, and
            &lsquo;1930&rsquo; channels (external links open in a new tab).
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {resources.map((res: SafetyResource) => {
            const safeHref = getResourceHref(res);
            const isExternal = Boolean(safeHref && safeHref.startsWith('https://'));

            return (
              <div
                key={res.id}
                className="flex flex-col justify-between rounded-md border border-[#9B8662]/26 bg-[#141313] p-4 transition-colors duration-150 hover:border-[#C7A67B]/65"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded border border-[#9B8662]/30 bg-[#1D1C1C] px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#DFC69B]">
                      {res.category.replace(/_/g, ' ')}
                    </span>
                    {res.available24x7 && (
                      <span className="rounded border border-[#8BA38C]/40 bg-[#214231] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#EAE7DF]">
                        24&times;7
                      </span>
                    )}
                  </div>
                  <h4 className="mt-2.5 text-xs font-semibold text-[#EAE7DF] sm:text-sm">
                    {res.title}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-[#B8B2A7]">
                    {res.description}
                  </p>
                  {res.steps.length > 0 && (
                    <ul className="mt-2.5 space-y-1 border-t border-[#9B8662]/18 pt-2 text-[11px] text-[#EAE7DF]/85">
                      {res.steps.slice(0, 2).map((step) => (
                        <li key={step} className="line-clamp-1">
                          &bull; {step}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#9B8662]/18 pt-2.5">
                  <span
                    translate="no"
                    className="truncate font-mono text-[11px] font-medium text-[#8BA38C]"
                  >
                    {res.contact}
                  </span>
                  {safeHref && (
                    <a
                      href={safeHref}
                      target={isExternal ? '_blank' : undefined}
                      rel={isExternal ? 'noopener noreferrer' : undefined}
                      className="kl-pressable inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded border border-[#9B8662]/40 bg-[#282728] px-3 py-1 font-mono text-[11px] font-medium text-[#DFC69B] hover:border-[#DFC69B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
                    >
                      <span>{isExternal ? 'External Link' : 'Call'}</span>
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
        className="kl-vault-sanctuary rounded-lg p-5 sm:p-6 lg:col-span-5"
      >
        <div className="flex items-start gap-3 border-b border-[#8BA38C]/28 pb-3.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#8BA38C]/45 bg-[#214231] text-[#8BA38C]">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-serif-display text-xl font-semibold text-[#EAE7DF]">
              5 Golden Anti-Scam Habits
            </h3>
            <p className="text-xs text-[#EAE7DF]/85">
              Core digital hygiene for Indian UPI &amp; netbanking.
            </p>
          </div>
        </div>

        <ul className="mt-4 space-y-2.5">
          {GOLDEN_SAFETY_RULES.map((rule, idx) => (
            <li
              key={rule}
              className="flex items-start gap-3 rounded-md border border-[#8BA38C]/26 bg-[#141313]/85 p-3 text-xs leading-relaxed text-[#EAE7DF]"
            >
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border border-[#DFC69B]/45 bg-[#214231] font-mono text-[11px] font-bold text-[#DFC69B] tabular-nums">
                {idx + 1}
              </span>
              <span>{rule}</span>
            </li>
          ))}
        </ul>

        <div className="mt-4 flex items-start gap-2.5 rounded-md border border-[#CFA681]/35 bg-[#141313]/80 p-3 text-[11px] leading-relaxed text-[#CFA681]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#CFA681]" aria-hidden="true" />
          <span>
            KavachLens prepares complaint text offline for speed and accuracy. Always file reports
            directly at <span className="font-mono font-semibold text-[#EAE7DF]">cybercrime.gov.in</span>{' '}
            or by dialing <span className="font-mono font-semibold text-[#EAE7DF]">1930</span>.
          </span>
        </div>
      </section>
    </div>
  );
});

export const IndiaActionKit = memo(function IndiaActionKit({
  analysis,
  inputText,
  scanSource = 'message',
  fileResult = null,
  resources = defaultSafetyResources,
}: IndiaActionKitProps) {
  const [moneyDebited, setMoneyDebited] = useState<boolean | null>(null);
  const [sharedOtp, setSharedOtp] = useState<boolean>(false);
  const [installedRemote, setInstalledRemote] = useState<boolean>(false);

  const [dateTime, setDateTime] = useState<string>('');
  const [suspectContact, setSuspectContact] = useState<string>('');
  const [amountInr, setAmountInr] = useState<string>('');
  const [utrNumber, setUtrNumber] = useState<string>('');
  const [bankOrApp, setBankOrApp] = useState<string>('');
  const [ncrpSafe, setNcrpSafe] = useState<boolean>(true);

  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [showCallScript, setShowCallScript] = useState<boolean>(false);
  const [alertLang, setAlertLang] = useState<AlertLanguage>('hinglish');
  const [summaryCopied, setSummaryCopied] = useState<boolean>(false);
  const [alertCopied, setAlertCopied] = useState<boolean>(false);
  const [downloadedNotice, setDownloadedNotice] = useState<boolean>(false);

  const fileEvidence = useMemo<FileIncidentEvidence | null>(() => {
    if (scanSource !== 'file' || !fileResult) return null;
    return {
      fileName: fileResult.fileName,
      sha256: fileResult.sha256,
      detectedType: fileResult.detectedType,
      sizeBytes: fileResult.sizeBytes,
      flags: fileResult.flags.map((flag) => `${flag.title} (${flag.severity})`),
    };
  }, [fileResult, scanSource]);

  const triageMode: 'loss' | 'no-loss' | 'pending' =
    moneyDebited === null ? 'pending' : moneyDebited ? 'loss' : 'no-loss';
  const primaryUrl = scanSource === 'file' ? undefined : analysis.urls[0]?.raw;
  const trustLabel = getTrustLevelLabel(analysis.level, analysis.inspectionLimited);
  const category =
    scanSource === 'file'
      ? fileResult
        ? `File X-Ray (${fileResult.detectedType})`
        : 'File / APK Inspection'
      : analysis.matchedRules[0]?.name ?? 'Suspected Online Fraud';
  const summaryLine =
    scanSource === 'file'
      ? fileResult
        ? analysis.summary
        : 'No file inspected yet — upload a suspicious file in Scanner Lab or record details manually.'
      : inputText.trim()
        ? analysis.summary
        : 'No message scanned yet — manual incident details recorded locally.';

  const prioritySteps = useMemo<PriorityStep[]>(() => {
    const steps: PriorityStep[] = [];

    if (moneyDebited === true) {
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
    } else if (moneyDebited === false) {
      steps.push({
        id: 'step-chakshu',
        urgency: 'PREVENT',
        title: 'Report Scam Number/Link on Sanchar Saathi Chakshu',
        detail:
          'No money left your account — submit the scam SMS, WhatsApp sender, or call number on sancharsaathi.gov.in/sfc so telecom operators block the fraudster.',
      });
    } else {
      steps.push({
        id: 'step-verify-statement',
        urgency: 'NEXT',
        title: 'Check Your Bank / UPI History Before Choosing Reporting Channel',
        detail:
          'Confirm directly inside your official bank or UPI app whether any debit occurred, then select Yes or No above. If money moved, dial 1930 immediately; if no loss occurred, report the sender on Chakshu.',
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
      triageMode,
      dateTime,
      suspectContact,
      amountInr,
      utrNumber,
      bankOrApp,
      category,
      riskScore: analysis.score,
      riskLevel: analysis.level,
      inspectionLimited: analysis.inspectionLimited,
      primaryUrl,
      summaryLine,
      originalMessage: scanSource === 'file' ? '' : inputText,
      fileEvidence,
    }),
    [
      amountInr,
      analysis.inspectionLimited,
      analysis.level,
      analysis.score,
      bankOrApp,
      category,
      dateTime,
      fileEvidence,
      inputText,
      primaryUrl,
      scanSource,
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

  const callScript = useMemo(() => {
    const amountLabel = amountInr.trim() ? `Rs. ${amountInr.trim()}` : 'an unauthorized amount';
    const bankLabel = bankOrApp.trim() || 'my bank / UPI account';
    const utrLabel = utrNumber.trim() || '[UTR / Reference Number]';
    const contactLabel = suspectContact.trim() || '[Scammer Phone / Header]';

    if (triageMode === 'loss') {
      return `Hello, I am reporting an active online financial fraud under ${category}. Fraudulent transfer of ${amountLabel} occurred from ${bankLabel}, UTR number ${utrLabel}. The suspect contacted me from ${contactLabel}. Please freeze the beneficiary transaction immediately and register my 1930 Golden Hour hold request.`;
    }
    return `Hello, I received a suspected ${category} phishing attempt from ${contactLabel} targeting ${bankLabel}. No money was debited, and I am reporting the sender details to help block further attempts.`;
  }, [amountInr, bankOrApp, category, suspectContact, triageMode, utrNumber]);

  const familyAlertText = useMemo(() => {
    const template = FAMILY_ALERT_TEMPLATES[alertLang] ?? FAMILY_ALERT_TEMPLATES.en;
    return template.build({
      category,
      riskScore: analysis.score,
      riskLevel: analysis.level,
      inspectionLimited: analysis.inspectionLimited,
      summaryLine,
      primaryUrl,
      fileEvidence,
    });
  }, [
    alertLang,
    analysis.inspectionLimited,
    analysis.level,
    analysis.score,
    category,
    fileEvidence,
    primaryUrl,
    summaryLine,
  ]);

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
    downloadTextReport(`kavachlens-incident-${stamp}.txt`, displayedSummary, ncrpSafe);
    setDownloadedNotice(true);
    window.setTimeout(() => setDownloadedNotice(false), 2200);
  }, [displayedSummary, ncrpSafe]);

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
    <div className="space-y-6">
      {/* Top Sovereign Response Portals */}
      <section
        aria-label="Official Indian Cyber Response Channels"
        className="kl-atelier-card rounded-lg p-5 sm:p-6"
      >
        <div className="flex flex-col gap-3 border-b border-[#9B8662]/24 pb-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D97888]/45 bg-[#7B2A3B] px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#EAE7DF]">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                INDIA ACTION KIT
              </span>
              <span className="rounded border border-[#9B8662]/30 bg-[#141313] px-2.5 py-0.5 font-mono text-[11px] text-[#DFC69B] tabular-nums">
                {scanSource === 'file' && !fileResult
                  ? 'File X-Ray: Standby'
                  : `Active Triage: ${category} · ${analysis.score}/100 (${trustLabel})`}
              </span>
              {analysis.inspectionLimited && (
                <span className="rounded border border-[#CFA681]/50 bg-[#6D3628] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#EAE7DF]">
                  INSPECTION LIMITED
                </span>
              )}
              {fileEvidence && (
                <span
                  translate="no"
                  className="max-w-xs truncate rounded border border-[#8BA38C]/40 bg-[#214231]/70 px-2.5 py-0.5 font-mono text-[11px] text-[#EAE7DF]"
                >
                  {fileEvidence.fileName}
                  {fileEvidence.sha256 ? ` · SHA-256 ${fileEvidence.sha256.slice(0, 12)}...` : ''}
                </span>
              )}
              {primaryUrl && (
                <span
                  translate="no"
                  className="max-w-xs truncate rounded border border-[#CFA681]/40 bg-[#282728] px-2 py-0.5 font-mono text-[11px] text-[#CFA681]"
                >
                  {defangPreview(primaryUrl)}
                </span>
              )}
            </div>
            <h2 className="font-serif-display mt-2 text-2xl font-semibold tracking-tight text-[#EAE7DF] sm:text-3xl">
              Rapid Fraud Response, Reporting &amp; Family Protection
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#B8B2A7] sm:text-sm">
              Engineered for calm precision under pressure. Prepare an NCRP-ready complaint dossier
              offline and open official Indian reporting channels only when ready.
            </p>
          </div>
        </div>

        {/* 4 Official Action Portal Cards */}
        <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          <a
            href="tel:1930"
            className={`kl-pressable kl-hover-lift group flex min-h-[128px] flex-col justify-between rounded-md border p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] ${
              moneyDebited === true
                ? 'border-[#D97888]/65 bg-[#7B2A3B]/80 hover:border-[#EAE7DF]'
                : 'border-[#D97888]/40 bg-[#7B2A3B]/45 hover:border-[#D97888]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full border border-[#DFC69B]/40 bg-[#141313]/65 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#DFC69B]">
                24&times;7 GOLDEN HOUR
              </span>
              <PhoneCall className="h-4 w-4 shrink-0 text-[#EAE7DF]" aria-hidden="true" />
            </div>
            <div className="mt-3">
              <p className="font-serif-display text-3xl font-semibold leading-none tracking-tight text-[#EAE7DF] tabular-nums">
                Dial 1930
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#EAE7DF]/85">
                National Cybercrime Helpline (I4C) &middot; Opens your device dialer to call 1930.
              </p>
            </div>
          </a>

          <a
            href="https://cybercrime.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="kl-pressable kl-hover-lift group flex min-h-[128px] flex-col justify-between rounded-md border border-[#C7A67B]/45 bg-[#282728] p-4 hover:border-[#DFC69B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full border border-[#C7A67B]/45 bg-[#141313] px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#DFC69B]">
                  OFFICIAL MHA NCRP
                </span>
                <span className="rounded border border-[#9B8662]/40 bg-[#141313] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#B8B2A7]">
                  External Link
                </span>
              </div>
              <ExternalLink className="h-4 w-4 shrink-0 text-[#DFC69B]" aria-hidden="true" />
            </div>
            <div className="mt-3">
              <p translate="no" className="font-mono text-base font-bold tracking-tight text-[#EAE7DF] sm:text-lg">
                cybercrime.gov.in
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#B8B2A7]">
                Opens external MHA NCRP portal; nothing is sent automatically from KavachLens.
              </p>
            </div>
          </a>

          <a
            href="https://sancharsaathi.gov.in/sfc/"
            target="_blank"
            rel="noopener noreferrer"
            className={`kl-pressable kl-hover-lift group flex min-h-[128px] flex-col justify-between rounded-md border p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] ${
              moneyDebited === false
                ? 'border-[#8BA38C]/65 bg-[#214231] hover:border-[#DFC69B]'
                : 'border-[#8BA38C]/40 bg-[#172D22] hover:border-[#8BA38C]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full border border-[#8BA38C]/45 bg-[#141313]/85 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#8BA38C]">
                  DOT CHAKSHU
                </span>
                <span className="rounded border border-[#8BA38C]/40 bg-[#141313]/85 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#EAE7DF]/80">
                  External Link
                </span>
              </div>
              <ExternalLink className="h-4 w-4 shrink-0 text-[#EAE7DF]" aria-hidden="true" />
            </div>
            <div className="mt-3">
              <p className="font-mono text-base font-bold tracking-tight text-[#EAE7DF] sm:text-lg">
                Sanchar Saathi Chakshu
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#EAE7DF]/85">
                Opens external DoT Chakshu page where you submit scam sender details manually.
              </p>
            </div>
          </a>

          <a
            href="https://sancharsaathi.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="kl-pressable kl-hover-lift group flex min-h-[128px] flex-col justify-between rounded-md border border-[#9B8662]/35 bg-[#141313] p-4 hover:border-[#C7A67B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full border border-[#9B8662]/35 bg-[#1D1C1C] px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#B8B2A7]">
                  TAFCOP &amp; CEIR
                </span>
                <span className="rounded border border-[#9B8662]/35 bg-[#1D1C1C] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#B8B2A7]">
                  External Link
                </span>
              </div>
              <ExternalLink className="h-4 w-4 shrink-0 text-[#C7A67B]" aria-hidden="true" />
            </div>
            <div className="mt-3">
              <p translate="no" className="font-mono text-base font-bold tracking-tight text-[#EAE7DF] sm:text-lg">
                sancharsaathi.gov.in
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#B8B2A7]">
                Opens external DoT TAFCOP/CEIR portal; audit SIMs or block stolen handsets manually.
              </p>
            </div>
          </a>
        </div>

        {/* Understated External Second-Opinion Tools Strip */}
        <div className="mt-4 flex flex-col justify-between gap-3 rounded-md border border-[#9B8662]/26 bg-[#141313]/90 px-4 py-3 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-semibold text-[#EAE7DF]">
                External Second-Opinion Lookup
              </p>
              <span className="rounded border border-[#9B8662]/35 bg-[#1D1C1C] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#DFC69B]">
                External Link
              </span>
            </div>
            <p className="mt-0.5 text-[11px] leading-relaxed text-[#B8B2A7]">
              Clicking opens <span className="font-mono">virustotal.com</span> in a new tab;
              anything you upload or paste there leaves your browser for third-party scanning. Never
              upload Aadhaar, PAN, or bank statements.
            </p>
          </div>

          <a
            href={VT_UPLOAD_HOME_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="kl-pressable inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded border border-[#9B8662]/35 bg-[#1D1C1C] px-3.5 py-1.5 font-mono text-[11px] font-medium text-[#EAE7DF] transition-[border-color,color,background-color,transform] duration-200 hover:border-[#DFC69B] hover:text-[#DFC69B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] sm:min-h-[38px]"
          >
            <span>Open VirusTotal Website</span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#C7A67B]" aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* Quick Situation Triage + Priority Action Sequence */}
      <section
        aria-label="Quick Incident Triage and Priority Steps"
        className="kl-atelier-card rounded-lg p-5 sm:p-6"
      >
        <div className="flex flex-col gap-3 border-b border-[#9B8662]/22 pb-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-serif-display text-xl font-semibold text-[#EAE7DF]">
              Quick Triage &mdash; What Just Happened?
            </h3>
            <p className="mt-0.5 text-xs text-[#B8B2A7]">
              Select whether funds moved to tailor your immediate sequence of steps.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold ${
              triageMode === 'loss'
                ? 'border-[#D97888]/50 bg-[#7B2A3B] text-[#EAE7DF]'
                : triageMode === 'no-loss'
                  ? 'border-[#8BA38C]/45 bg-[#214231] text-[#EAE7DF]'
                  : 'border-[#CFA681]/45 bg-[#282728] text-[#DFC69B]'
            }`}
          >
            {triageMode === 'loss'
              ? 'MODE: ACTIVE LOSS RESPONSE'
              : triageMode === 'no-loss'
                ? 'MODE: PREVENTIVE REPORT'
                : 'MODE: TRIAGE PENDING'}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          {(
            [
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
            ] as {
              id: string;
              question: string;
              value: boolean | null;
              setter: (next: boolean) => void;
            }[]
          ).map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-3 rounded-md border border-[#9B8662]/24 bg-[#141313] p-4"
            >
              <span className="text-xs font-medium text-[#EAE7DF]">{item.question}</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={item.value === true}
                  onClick={() => item.setter(true)}
                  className={`kl-pressable min-h-[44px] cursor-pointer rounded border font-mono text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] sm:min-h-[38px] ${
                    item.value === true
                      ? 'border-[#D97888]/55 bg-[#7B2A3B] text-[#EAE7DF]'
                      : 'border-[#9B8662]/26 bg-[#1D1C1C] text-[#B8B2A7] hover:border-[#C7A67B]'
                  }`}
                >
                  Yes
                </button>
                <button
                  type="button"
                  aria-pressed={item.value === false}
                  onClick={() => item.setter(false)}
                  className={`kl-pressable min-h-[44px] cursor-pointer rounded border font-mono text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] sm:min-h-[38px] ${
                    item.value === false
                      ? 'border-[#8BA38C]/50 bg-[#214231] text-[#EAE7DF]'
                      : 'border-[#9B8662]/26 bg-[#1D1C1C] text-[#B8B2A7] hover:border-[#C7A67B]'
                  }`}
                >
                  No
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Do These Steps First */}
        <div className="mt-5 space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#C7A67B]">
            Do These Steps First
          </p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {prioritySteps.map((step, index) => (
              <div
                key={step.id}
                className="flex items-start gap-3 rounded-md border border-[#9B8662]/24 bg-[#282728]/70 p-4"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-[#C7A67B]/45 bg-[#141313] font-mono text-xs font-bold text-[#DFC69B] tabular-nums">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase ${
                        step.urgency === 'IMMEDIATE'
                          ? 'border-[#D97888]/45 bg-[#7B2A3B] text-[#EAE7DF]'
                          : step.urgency === 'PREVENT'
                            ? 'border-[#8BA38C]/45 bg-[#214231] text-[#EAE7DF]'
                            : 'border-[#CFA681]/45 bg-[#6D3628] text-[#EAE7DF]'
                      }`}
                    >
                      {step.urgency}
                    </span>
                    <h4 className="text-xs font-semibold text-[#EAE7DF] sm:text-sm">
                      {step.title}
                    </h4>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#B8B2A7]">{step.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Main Signature Luxury Stationery Split: Left Warm Cream NCRP Dossier (7 cols) + Right Family Alert & Checklist (5 cols) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Warm Cream & Marble Tactile Dossier for 1930 / NCRP Complaint Generator */}
        <section
          aria-label="Cybercrime Complaint Generator"
          className="kl-dossier-paper space-y-4 rounded-lg p-5 sm:p-6 xl:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#9B8662]/35 pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#214231]/35 bg-[#214231] text-[#EAE7DF]">
                <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-serif-display text-lg font-semibold leading-tight text-[#141313] sm:text-xl">
                  1930 / NCRP Complaint Summary Generator
                </h3>
                <p className="text-xs text-[#282728]">
                  Prepared cleanly on cream stationery for direct portal submission.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(dateTime || suspectContact || amountInr || utrNumber || bankOrApp) && (
                <button
                  type="button"
                  onClick={handleClearDetails}
                  className="kl-pressable inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded border border-[#9B8662]/55 bg-[#E7E3DC] px-2.5 py-1 text-xs font-semibold text-[#282728] hover:border-[#282728] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#214231] sm:min-h-[34px]"
                >
                  Clear details
                </button>
              )}

              <button
                type="button"
                role="switch"
                aria-checked={ncrpSafe}
                onClick={() => setNcrpSafe((prev) => !prev)}
                className={`kl-pressable inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#214231] sm:min-h-[34px] ${
                  ncrpSafe
                    ? 'border-[#214231] bg-[#214231] text-[#EAE7DF]'
                    : 'border-[#6D3628] bg-[#6D3628] text-[#EAE7DF]'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${ncrpSafe ? 'bg-[#8BA38C]' : 'bg-[#CFA681]'}`}
                  aria-hidden="true"
                />
                {ncrpSafe ? 'NCRP-Safe Redaction: ON' : 'Raw Unmasked View'}
              </button>
            </div>
          </div>

          <p className="text-xs text-[#282728]/85">
            Formatted locally inside your browser &mdash; ready to copy cleanly or download as a
            portable <span className="font-mono font-semibold">.txt</span> file (matching{' '}
            <span className="font-mono font-semibold">
              {ncrpSafe ? 'NCRP-Safe Redaction' : 'Raw Unmasked'}
            </span>{' '}
            output above).
          </p>

          {/* Marble Recessed Inputs */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="kit-datetime" className="block text-xs font-semibold text-[#282728]">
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
                className="mt-1 min-h-[42px] w-full rounded border border-[#9B8662]/55 bg-[#E7E3DC] px-3 text-xs text-[#141313] placeholder:text-[#282728]/55 focus:border-[#214231] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#214231]"
              />
            </div>

            <div>
              <label htmlFor="kit-contact" className="block text-xs font-semibold text-[#282728]">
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
                className="mt-1 min-h-[42px] w-full rounded border border-[#9B8662]/55 bg-[#E7E3DC] px-3 text-xs text-[#141313] placeholder:text-[#282728]/55 focus:border-[#214231] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#214231]"
              />
            </div>

            <div>
              <label htmlFor="kit-amount" className="block text-xs font-semibold text-[#282728]">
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
                className="mt-1 min-h-[42px] w-full rounded border border-[#9B8662]/55 bg-[#E7E3DC] px-3 font-mono text-xs text-[#141313] placeholder:text-[#282728]/55 focus:border-[#214231] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#214231]"
              />
            </div>

            <div>
              <label htmlFor="kit-utr" className="block text-xs font-semibold text-[#282728]">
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
                className="mt-1 min-h-[42px] w-full rounded border border-[#9B8662]/55 bg-[#E7E3DC] px-3 font-mono text-xs text-[#141313] placeholder:text-[#282728]/55 focus:border-[#214231] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#214231]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="kit-bank" className="block text-xs font-semibold text-[#282728]">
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
                className="mt-1 min-h-[42px] w-full rounded border border-[#9B8662]/55 bg-[#E7E3DC] px-3 text-xs text-[#141313] placeholder:text-[#282728]/55 focus:border-[#214231] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#214231]"
              />
            </div>
          </div>

          {/* Recessed Marble Complaint Preview + NCRP 200-char Indicator */}
          <div className="rounded-md border border-[#9B8662]/45 bg-[#E7E3DC] p-3.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[#9B8662]/28 pb-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#282728]">
                COMPLAINT SUMMARY PREVIEW
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] font-medium text-[#282728] tabular-nums">
                  {summaryCharCount} / 200 min chars for NCRP
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                    meetsNcrpMin
                      ? 'bg-[#214231] text-[#EAE7DF]'
                      : 'bg-[#6D3628] text-[#EAE7DF]'
                  }`}
                >
                  {meetsNcrpMin ? 'Ready for Portal' : 'Add more detail'}
                </span>
              </div>
            </div>
            <pre
              aria-label="Generated complaint summary"
              className="max-h-60 overflow-y-auto whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-[#141313]"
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
              className={`kl-pressable inline-flex min-h-[44px] min-w-[144px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-md border px-4 py-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#214231] sm:flex-initial ${
                summaryCopied
                  ? 'border-[#214231] bg-[#172D22] text-[#DFC69B]'
                  : 'border-[#214231] bg-[#214231] text-[#EAE7DF] hover:bg-[#172D22]'
              }`}
            >
              {summaryCopied ? (
                <Check className="h-4 w-4 shrink-0 text-[#8BA38C]" aria-hidden="true" />
              ) : (
                <ClipboardCopy className="h-4 w-4 shrink-0 text-[#DFC69B]" aria-hidden="true" />
              )}
              <span>{summaryCopied ? 'Copied ✓' : 'Copy Summary'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadReport}
              className={`kl-pressable inline-flex min-h-[44px] min-w-[172px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-md border px-4 py-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#214231] sm:flex-initial ${
                downloadedNotice
                  ? 'border-[#214231] bg-[#214231] text-[#EAE7DF]'
                  : 'border-[#282728] bg-[#282728] text-[#EAE7DF] hover:bg-[#141313]'
              }`}
            >
              {downloadedNotice ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#8BA38C]" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4 shrink-0 text-[#DFC69B]" aria-hidden="true" />
              )}
              <span>{downloadedNotice ? 'Downloaded ✓' : 'Download .txt Report'}</span>
            </button>
          </div>

          {/* Collapsible 1930 Read-Aloud Call Script */}
          <div className="rounded-md border border-[#9B8662]/45 bg-[#E7E3DC]">
            <button
              type="button"
              aria-expanded={showCallScript}
              onClick={() => setShowCallScript((prev) => !prev)}
              className="kl-pressable flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-semibold text-[#141313] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#214231]"
            >
              <span className="flex items-center gap-2">
                <Volume2 className="h-4 w-4 shrink-0 text-[#6D3628]" aria-hidden="true" />
                Read-Aloud Call Script (1930 / Bank)
              </span>
              <ChevronDown
                aria-hidden="true"
                className={`h-4 w-4 shrink-0 text-[#282728] transition-transform duration-150 ${
                  showCallScript ? 'rotate-180' : ''
                }`}
              />
            </button>
            <div className="kl-accordion-grid" data-open={showCallScript ? 'true' : 'false'}>
              <div className="kl-accordion-inner">
                <div className="border-t border-[#9B8662]/30 px-3.5 py-3 text-xs leading-relaxed text-[#282728]">
                  {callScript}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Right: Cream WhatsApp Family Alert Card + Charcoal Evidence Checklist */}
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
            className="kl-atelier-card rounded-lg p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif-display text-lg font-semibold text-[#EAE7DF]">
                Evidence Preservation Checklist
              </h3>
              <span className="font-mono text-xs font-semibold text-[#DFC69B] tabular-nums">
                {checkedCount} / {EVIDENCE_CHECKLIST.length}
              </span>
            </div>

            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#141313]">
              <div
                className="h-full w-full origin-left rounded-full bg-[#C7A67B] transition-transform duration-200 ease-out"
                style={{
                  transform: `scaleX(${
                    EVIDENCE_CHECKLIST.length > 0
                      ? checkedCount / EVIDENCE_CHECKLIST.length
                      : 0
                  })`,
                }}
              />
            </div>

            <ul className="mt-3.5 space-y-2">
              {EVIDENCE_CHECKLIST.map((item) => {
                const checked = Boolean(checkedItems[item.id]);
                return (
                  <li key={item.id}>
                    <label
                      className={`flex cursor-pointer items-start gap-2.5 rounded-md border p-3 text-xs transition-colors duration-150 ${
                        checked
                          ? 'border-[#8BA38C]/45 bg-[#172D22]/75 text-[#EAE7DF]'
                          : 'border-[#9B8662]/24 bg-[#141313] text-[#EAE7DF] hover:border-[#C7A67B]/65'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleChecklist(item.id)}
                        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#C7A67B]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center justify-between gap-2">
                          <strong
                            className={`font-medium ${
                              checked ? 'line-through text-[#8BA38C]' : 'text-[#EAE7DF]'
                            }`}
                          >
                            {item.label}
                          </strong>
                          {item.requiredForLoss && (
                            <span className="shrink-0 rounded-full border border-[#CFA681]/45 bg-[#6D3628]/75 px-2 py-0.5 font-mono text-[11px] font-medium text-[#EAE7DF]">
                              Needed if money lost
                            </span>
                          )}
                        </span>
                        {item.detail ? (
                          <span className="mt-0.5 block text-[11px] text-[#B8B2A7]">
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

      <footer className="border-t border-[#9B8662]/20 pt-4 text-center text-xs text-[#B8B2A7]">
        KavachLens is an educational triage and reporting-prep tool &mdash; not legal advice, and it
        does not submit complaints to government portals automatically.
      </footer>
    </div>
  );
});

export default IndiaActionKit;
