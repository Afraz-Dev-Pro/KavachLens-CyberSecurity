// TODO(Member 2): Replace this stub with the complete Indian scam rule catalog.
import type { ScamRule } from '../types';

export const SCAM_RULES: ScamRule[] = [
  {
    id: 'IN_KYC_URGENCY',
    name: 'Urgent KYC / Account Suspension Threat',
    category: 'urgency',
    weight: 28,
    enabled: true,
    description: 'Detects urgent bank or SIM KYC suspension threats demanding immediate action.',
    keywords: ['kyc expire', 'account blocked', 'sim will be deactivated', 'update kyc immediately'],
    patterns: ['kyc.*(?:suspend|block|expire|deactivat)'],
    indianContext: 'Common SBI/HDFC/ICICI and TRAI SIM deactivation phishing lure in India.',
  },
  {
    id: 'IN_UPI_COLLECT_TRAP',
    name: 'UPI Collect / QR Receive Money Lure',
    category: 'upi_payment',
    weight: 35,
    enabled: true,
    description: 'Flags deceptive prompts asking users to enter their UPI PIN or approve a collect request to receive money.',
    keywords: ['enter upi pin to receive', 'approve collect request', 'scan qr to receive'],
    patterns: ['(?:enter|submit)\\s+upi\\s+pin.*(?:receive|credit|refund)'],
    indianContext: 'Exploits confusion between UPI Collect Requests and incoming payments.',
  },
  {
    id: 'IN_DIGITAL_ARREST_COERCION',
    name: 'Digital Arrest / Law Enforcement Impersonation',
    category: 'authority',
    weight: 40,
    enabled: true,
    description: 'Identifies fake CBI, ED, Mumbai Police, or NCB parcel coercion threats.',
    keywords: ['digital arrest', 'cbi officer', 'narcotics parcel', 'aadhaar linked to crime'],
    patterns: ['(?:cbi|ed|ncb|cyber\\s+cell).*(?:arrest|warrant|parcel)'],
    indianContext: 'Targets Indian citizens with fake Skype/video interrogation and escrow transfer demands.',
  },
];

export const rules: ScamRule[] = SCAM_RULES;
export default SCAM_RULES;
