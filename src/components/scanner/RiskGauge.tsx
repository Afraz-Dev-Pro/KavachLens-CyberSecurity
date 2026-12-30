import { memo } from 'react';
import { AlertTriangle } from 'lucide-react';
import { TRIAGE_SCOPE_BANNER, getGaugeTrustLabel } from '../../engine';
import type { RiskLevel } from '../../types';

export interface RiskGaugeProps {
  score: number;
  level: RiskLevel;
  inspectionLimited?: boolean;
  inspectionLimitReason?: string;
}

const RISK_META: Record<
  RiskLevel,
  {
    ring: string;
    badge: string;
    dot: string;
  }
> = {
  safe: {
    ring: '#8BA38C',
    badge: 'border-[#8BA38C]/50 bg-[#214231] text-[#EAE7DF]',
    dot: 'bg-[#8BA38C]',
  },
  caution: {
    ring: '#CFA681',
    badge: 'border-[#CFA681]/50 bg-[#282728] text-[#CFA681]',
    dot: 'bg-[#CFA681]',
  },
  suspicious: {
    ring: '#C76B53',
    badge: 'border-[#C76B53]/55 bg-[#6D3628]/75 text-[#EAE7DF]',
    dot: 'bg-[#C76B53]',
  },
  critical: {
    ring: '#D97888',
    badge: 'border-[#D97888]/55 bg-[#7B2A3B] text-[#EAE7DF]',
    dot: 'bg-[#D97888]',
  },
};

const GAUGE_TICKS = Array.from({ length: 21 }, (_, i) => {
  const angle = Math.PI - (i / 20) * Math.PI;
  const isMajor = i % 5 === 0;
  const rOuter = 94;
  const rInner = isMajor ? 83 : 88;
  return {
    i,
    isMajor,
    x1: (105 + rInner * Math.cos(angle)).toFixed(2),
    y1: (102 - rInner * Math.sin(angle)).toFixed(2),
    x2: (105 + rOuter * Math.cos(angle)).toFixed(2),
    y2: (102 - rOuter * Math.sin(angle)).toFixed(2),
  };
});

export const RiskGauge = memo(function RiskGauge({
  score,
  level,
  inspectionLimited = false,
  inspectionLimitReason,
}: RiskGaugeProps) {
  const safeScore = Math.max(0, Math.min(100, Math.round(score)));
  const radius = 74;
  const circumference = Math.PI * radius;
  const strokeDashoffset = circumference * (1 - safeScore / 100);
  const needleRotation = -90 + (safeScore / 100) * 180;
  const meta = RISK_META[level];
  const verdictLabel = getGaugeTrustLabel(level, inspectionLimited);

  const badgeStyle = inspectionLimited
    ? 'border-[#CFA681]/60 bg-[#282728] text-[#CFA681]'
    : meta.badge;
  const dotStyle = inspectionLimited ? 'bg-[#CFA681]' : meta.dot;
  const ringColor = inspectionLimited && level === 'safe' ? '#CFA681' : meta.ring;

  return (
    <div className="flex w-full flex-col items-center justify-center py-1">
      <svg
        viewBox="0 0 210 122"
        className="h-auto w-full max-w-[228px]"
        role="img"
        aria-label={`Risk score ${safeScore} out of 100, ${verdictLabel}`}
      >
        {GAUGE_TICKS.map((tick) => (
          <line
            key={tick.i}
            x1={tick.x1}
            y1={tick.y1}
            x2={tick.x2}
            y2={tick.y2}
            stroke={tick.isMajor ? '#C7A67B' : 'rgba(155, 134, 98, 0.36)'}
            strokeWidth={tick.isMajor ? 1.8 : 1.05}
            strokeLinecap="round"
          />
        ))}

        <path
          d="M 31 102 A 74 74 0 0 1 179 102"
          fill="none"
          stroke="#282728"
          strokeWidth="10"
          strokeLinecap="round"
        />

        <path
          d="M 31 102 A 74 74 0 0 1 179 102"
          fill="none"
          stroke={ringColor}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="kl-gauge-arc"
        />

        <g
          className="kl-gauge-needle"
          style={{
            transform: `rotate(${needleRotation}deg)`,
            transformOrigin: '105px 102px',
          }}
        >
          <polygon points="105,25 101.4,16.5 108.6,16.5" fill="#DFC69B" />
        </g>

        <text
          x="105"
          y="85"
          textAnchor="middle"
          className="fill-[#EAE7DF] font-serif-display text-[40px] font-semibold tabular-nums"
        >
          {safeScore}
        </text>
        <text
          x="105"
          y="105"
          textAnchor="middle"
          className="fill-[#C7A67B] font-mono text-[11px] font-semibold tracking-[0.14em]"
        >
          RISK INDEX / 100
        </text>
      </svg>

      <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold tracking-wider ${badgeStyle}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${dotStyle}`} aria-hidden="true" />
          {verdictLabel}
        </span>

        {inspectionLimited && safeScore >= 25 && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wider ${meta.badge}`}
          >
            {getGaugeTrustLabel(level, false)}
          </span>
        )}
      </div>

      {inspectionLimited && inspectionLimitReason && (
        <div className="mt-2.5 flex w-full items-start gap-2 rounded-md border border-[#CFA681]/45 bg-[#282728] px-3 py-2 text-[11px] leading-relaxed text-[#DFC69B]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#CFA681]" aria-hidden="true" />
          <span>{inspectionLimitReason}</span>
        </div>
      )}

      <p className="mt-3 w-full rounded-md border border-[#9B8662]/28 bg-[#141313] px-3 py-2 text-[11px] leading-relaxed text-[#B8B2A7]">
        {TRIAGE_SCOPE_BANNER}
      </p>
    </div>
  );
});
