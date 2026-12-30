import { memo, useCallback, useState } from 'react';
import { AlertTriangle, Box, ClipboardPaste, Shield, Terminal, X } from 'lucide-react';
import type { AppTab } from '../../types';

interface DemoSample {
  id: string;
  label: string;
  tag: string;
  text: string;
  tone: 'critical' | 'warning' | 'benign';
}

const DEMO_SAMPLES: DemoSample[] = [
  {
    id: 'fake-kyc-homoglyph',
    label: 'Fake KYC · Homoglyph',
    tag: 'Scam',
    tone: 'critical',
    text: 'URGENT: Dear SBI Customer, your YONO KYC will expire today. Update PAN immediately at http://sb\u0456-kyc-update.top/verify or account will be blocked.',
  },
  {
    id: 'digital-arrest',
    label: 'Digital Arrest Script',
    tag: 'Scam',
    tone: 'critical',
    text: 'URGENT: This is CBI Cyber Crime Branch. A parcel with illegal items is linked to your Aadhaar. Do not disconnect this video call. Transfer Rs. 45,000 to the RBI verification account immediately to avoid digital arrest.',
  },
  {
    id: 'upi-refund-qr',
    label: 'UPI Refund QR',
    tag: 'Scam',
    tone: 'critical',
    text: 'Congratulations! Your order refund of ₹4,500 is approved.\u200B Scan QR code and enter your UPI PIN to receive money instantly. Track status: https://bit.ly/3refund-upi-now',
  },
  {
    id: 'courier-customs',
    label: 'Courier Fee · IP URL',
    tag: 'Scam',
    tone: 'warning',
    text: 'India Post Alert: Your parcel could not be delivered due to unpaid customs fee of Rs. 299. Pay now within 12 hrs at http://198.51.100.42/pay or package will be returned.',
  },
  {
    id: 'legit-bank-debit',
    label: 'Legit Bank Debit',
    tag: 'Benign',
    tone: 'benign',
    text: 'Your A/c XX4821 is debited by INR 850.00 on 29-12-26 at FRESH MART via UPI Ref 636412345678. Not you? Call your bank helpline on the back of your card or SMS BLOCK.',
  },
  {
    id: 'legit-otp-reminder',
    label: 'Legit OTP Reminder',
    tag: 'Benign',
    tone: 'benign',
    text: 'Security Alert: Your login OTP is 482910. Valid for 5 minutes. Never share OTP, UPI PIN, or CVV with anyone. Our bank never asks for your PIN over a call or link.',
  },
];

export interface MessageBufferProps {
  inputText: string;
  onInputChange: (value: string) => void;
  enabledRules: number;
  inspectionLimited?: boolean;
  inspectionLimitReason?: string;
  onNavigateTab?: (tab: AppTab) => void;
}

export const MessageBuffer = memo(function MessageBuffer({
  inputText,
  onInputChange,
  enabledRules,
  inspectionLimited = false,
  inspectionLimitReason,
  onNavigateTab,
}: MessageBufferProps) {
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);
  const hasInput = inputText.trim().length > 0;

  const handlePaste = useCallback(async () => {
    setPasteNotice(null);
    if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
      try {
        const text = await navigator.clipboard.readText();
        if (text) {
          onInputChange(text);
          return;
        }
        setPasteNotice('Clipboard is empty — paste manually into the buffer.');
        return;
      } catch {
        // Fall through to focus prompt
      }
    }
    setPasteNotice('Use Ctrl+V / Cmd+V in the message box below (clipboard access restricted).');
  }, [onInputChange]);

  return (
    <section
      aria-label="Message Forensic Input"
      className="kl-atelier-card flex flex-col justify-between rounded-lg p-5 sm:p-6 lg:col-span-8"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#9B8662]/22 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#9B8662]/35 bg-[#282728] text-[#C7A67B]">
              <Terminal className="h-4 w-4 shrink-0" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-serif-display text-xl font-semibold tracking-tight text-[#EAE7DF] sm:text-2xl">
                Forensic Message Inspection Buffer
              </h2>
              <p className="text-xs text-[#B8B2A7]">
                SMS, WhatsApp, email, or UPI payload evaluated 100% locally.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void handlePaste();
              }}
              className="kl-pressable inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded border border-[#9B8662]/40 bg-[#282728] px-3 py-1.5 text-xs font-medium text-[#EAE7DF] hover:border-[#DFC69B] hover:text-[#DFC69B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] sm:min-h-[36px]"
            >
              <ClipboardPaste className="h-3.5 w-3.5 shrink-0 text-[#C7A67B]" aria-hidden="true" />
              <span>Paste</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onInputChange('');
                setPasteNotice(null);
              }}
              disabled={!hasInput}
              className="kl-pressable inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded border border-[#9B8662]/30 bg-[#141313] px-3 py-1.5 text-xs font-medium text-[#B8B2A7] hover:border-[#C76B53]/70 hover:text-[#EAE7DF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-[36px]"
            >
              <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        {pasteNotice && (
          <p
            role="status"
            className="mt-3 rounded border border-[#CFA681]/40 bg-[#282728] px-3 py-2 text-xs text-[#CFA681]"
          >
            {pasteNotice}
          </p>
        )}

        {inspectionLimited && inspectionLimitReason && (
          <div
            role="status"
            className="mt-3 flex items-start gap-2 rounded border border-[#CFA681]/50 bg-[#282728] px-3 py-2 text-xs text-[#DFC69B]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#CFA681]" aria-hidden="true" />
            <span>
              <strong className="font-mono uppercase text-[#CFA681]">INSPECTION LIMITED:</strong>{' '}
              {inspectionLimitReason}
            </span>
          </div>
        )}

        <label htmlFor="kavach-message-input" className="sr-only">
          Paste SMS, WhatsApp, email, or UPI message to analyze locally
        </label>
        <textarea
          id="kavach-message-input"
          value={inputText}
          onChange={(e) => onInputChange(e.target.value)}
          spellCheck={false}
          rows={5}
          placeholder="Paste any suspicious SMS, KYC warning, UPI refund message, courier fee notice, or official bank alert here for instant offline inspection..."
          className="kl-recessed mt-4 w-full resize-y rounded-md p-4 font-mono text-xs leading-relaxed text-[#EAE7DF] placeholder:font-sans placeholder:text-[#B8B2A7]/70 focus:border-[#C7A67B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] sm:text-[13px]"
        />
      </div>

      <div className="mt-5 border-t border-[#9B8662]/20 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#C7A67B]">
            Curated Indian Scenarios (1-Tap Test)
          </span>
          <span className="font-mono text-xs text-[#B8B2A7] tabular-nums">
            {inputText.length} chars &middot; {enabledRules} rules armed
          </span>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-2">
          {DEMO_SAMPLES.map((sample) => {
            const active = inputText === sample.text;
            const toneClasses =
              sample.tone === 'critical'
                ? {
                    dot: 'bg-[#D97888]',
                    badge: 'border-[#D97888]/40 bg-[#7B2A3B] text-[#EAE7DF]',
                  }
                : sample.tone === 'warning'
                  ? {
                      dot: 'bg-[#CFA681]',
                      badge: 'border-[#C76B53]/50 bg-[#6D3628] text-[#EAE7DF]',
                    }
                  : {
                      dot: 'bg-[#8BA38C]',
                      badge: 'border-[#8BA38C]/45 bg-[#214231] text-[#EAE7DF]',
                    };

            return (
              <button
                key={sample.id}
                type="button"
                aria-pressed={active}
                onClick={() => onInputChange(sample.text)}
                className={`kl-pressable kl-hover-lift inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-left text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] sm:min-h-[36px] ${
                  active
                    ? 'border-[#C7A67B] bg-[#282728] text-[#EAE7DF] shadow-[inset_0_1px_0_rgba(223,198,155,0.16)]'
                    : 'border-[#9B8662]/26 bg-[#141313] text-[#EAE7DF]/90 hover:border-[#C7A67B]/65 hover:bg-[#282728]/70'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${toneClasses.dot}`}
                  aria-hidden="true"
                />
                <span>{sample.label}</span>
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wider uppercase ${toneClasses.badge}`}
                >
                  {sample.tag}
                </span>
              </button>
            );
          })}
        </div>

        {onNavigateTab && (
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigateTab('visualizer')}
              className="kl-pressable inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded border border-[#9B8662]/40 bg-[#282728] px-3 py-1.5 text-xs font-medium text-[#DFC69B] hover:border-[#DFC69B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
            >
              <Box className="h-3.5 w-3.5 shrink-0 text-[#C7A67B]" aria-hidden="true" />
              <span>Inspect 3D Attack Path</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('action')}
              className="kl-pressable inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded border border-[#9B8662]/40 bg-[#214231] px-3 py-1.5 text-xs font-medium text-[#EAE7DF] hover:border-[#DFC69B] hover:bg-[#284e3b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
            >
              <Shield className="h-3.5 w-3.5 shrink-0 text-[#DFC69B]" aria-hidden="true" />
              <span>Open Action Kit &amp; 1930 Draft</span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
});
