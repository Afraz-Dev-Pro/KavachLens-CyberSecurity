import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Cpu, Lock, ShieldCheck, WifiOff, X } from 'lucide-react';
import { getPrivacyGuardStatus } from '../engine/index';

export interface PrivacyBadgeProps {
  /** Synchronous analysis latency in milliseconds for the latest scan. */
  lastLatencyMs: number;
  /** Number of active rules evaluated locally. */
  activeRuleCount: number;
}

export function PrivacyBadge({ lastLatencyMs, activeRuleCount }: PrivacyBadgeProps) {
  const [open, setOpen] = useState(false);
  const [showExecutionDetails, setShowExecutionDetails] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const guardStatus = getPrivacyGuardStatus();

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Inspect 0 Bytes Sent local privacy telemetry"
