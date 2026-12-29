import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Cpu, Lock, ShieldCheck, WifiOff, X } from 'lucide-react';
import { getPrivacyGuardStatus } from '../engine/index';

export interface PrivacyBadgeProps {
