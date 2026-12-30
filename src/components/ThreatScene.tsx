import {
  Component,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import {
  AlertTriangle,
  ArrowRight,
  Box,
  Cpu,
  Eye,
  GitBranch,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { getTrustLevelLabel } from '../engine';
import type {
  AnalysisResult,
  AttackStage,
  AttackStageStatus,
  ThreatSceneProps,
} from '../types';

export type ThreatSceneComponentProps = ThreatSceneProps & {
  /** Compatibility alias if caller passes `result` instead of `analysis`. */
  result?: AnalysisResult | null;
};

const DEFAULT_CAMERA_POS: [number, number, number] = [0, 2.2, 11.4];

const STAGE_POSITIONS: [number, number, number][] = [
  [-4.6, 0.28, 0],
  [-2.3, -0.34, 0.52],
  [0, 0.42, -0.28],
  [2.3, -0.34, 0.52],
  [4.6, 0.28, 0],
];

const STATUS_THEME: Record<
  AttackStageStatus,
  {
    hex: string;
    emissive: string;
    ringHex: string;
    plaqueBorder: string;
    label: string;
    badgeClass: string;
    cardBorder: string;
    cardBg: string;
    dotClass: string;
  }
> = {
  clear: {
    hex: '#8BA38C',
    emissive: '#214231',
    ringHex: '#9B8662',
    plaqueBorder: '#8BA38C',
    label: 'CLEAR',
    badgeClass: 'border-[#8BA38C]/45 bg-[#214231] text-[#EAE7DF]',
    cardBorder: 'border-[#8BA38C]/45',
    cardBg: 'bg-[#1D1C1C]',
    dotClass: 'bg-[#8BA38C]',
  },
  triggered: {
    hex: '#CFA681',
    emissive: '#C76B53',
    ringHex: '#DFC69B',
    plaqueBorder: '#CFA681',
    label: 'TRIGGERED',
    badgeClass: 'border-[#CFA681]/50 bg-[#6D3628]/75 text-[#EAE7DF]',
    cardBorder: 'border-[#CFA681]/50',
    cardBg: 'bg-[#1D1C1C]',
    dotClass: 'bg-[#CFA681]',
  },
  critical: {
    hex: '#D97888',
    emissive: '#7B2A3B',
    ringHex: '#DFC69B',
    plaqueBorder: '#D97888',
    label: 'CRITICAL',
    badgeClass: 'border-[#D97888]/55 bg-[#7B2A3B] text-[#EAE7DF]',
    cardBorder: 'border-[#D97888]/55',
    cardBg: 'bg-[#1D1C1C]',
    dotClass: 'bg-[#D97888]',
  },
};

const STAGE_GUIDANCE: Record<
  string,
  {
    attackerGoal: string;
    clearPosture: string;
    mitigationTitle: string;
    mitigationGuidance: string;
  }
> = {
  'lure-channel': {
    attackerGoal:
      'Fabricates artificial deadlines (KYC expiry, disconnected power, or customs hold) to trigger panic before verification.',
    clearPosture:
      'No manufactured deadline, fear trigger, or coercive pressure matched at this stage. Continue verifying sender identity independently via an official app.',
    mitigationTitle: 'Break the Artificial Urgency Loop',
    mitigationGuidance:
      'Pause for 60 seconds and ignore threats of instant SIM block or midnight disconnection. Independently open your bank or utility app directly rather than using numbers or links in this alert.',
  },
  'deception-layer': {
    attackerGoal:
      'Abuses authority impersonation (SBI, CBI, RBI, courier brands) or Cyrillic/invisible Unicode characters to mimic trusted senders.',
    clearPosture:
      'No brand-impersonation phrasing, homoglyph substitution, or zero-width obfuscation matched here. Sender authenticity still cannot be guaranteed locally without official confirmation.',
    mitigationTitle: 'Verify Sender & Strip Character Spoofing',
    mitigationGuidance:
      'Do not trust display names, government logos, or "digital arrest" video claims. Cross-check with official .gov.in portals or customer-care numbers printed on the back of your card.',
  },
  'delivery-vector': {
    attackerGoal:
      'Routes the victim away from official portals via IP literals, URL shorteners, `@` traps, spoofed subdomains, or risky APKs.',
    clearPosture:
      'No suspicious redirectors, raw IP URLs, brand-in-subdomain spoofs, or risky attachment headers matched locally at this stage.',
    mitigationTitle: 'Quarantine Unrecognized Links & Files',
    mitigationGuidance:
      'Do not tap shortened links, sideloaded `.apk` files, or unexpected HTML/archive attachments. Disable "Install unknown apps" in Android settings and verify downloads only via official app stores.',
  },
  'payload-action': {
    attackerGoal:
      'Extracts immediate value via OTP/CVV capture, "enter UPI PIN to receive" collect traps, or live screen-mirroring permissions.',
    clearPosture:
      'No direct UPI PIN-to-receive ask, OTP/CVV request, or dangerous remote-access permission pattern matched at this stage.',
    mitigationTitle: 'Block Credential, PIN & Screen Capture',
    mitigationGuidance:
      'Receiving money never requires entering your UPI PIN or scanning a QR code. Decline any collect request immediately and uninstall unknown screen-share or remote-support apps.',
  },
  'impact-defense': {
    attackerGoal:
      'Combines escalated deception vectors toward unauthorized debit, account takeover, or malicious app installation.',
    clearPosture:
      'Escalation triggers remain below alert thresholds across this local triage pass. Maintain standard digital hygiene before acting on unexpected financial requests.',
    mitigationTitle: 'Execute Rapid Containment via 1930 / Chakshu',
    mitigationGuidance:
      'If any amount was debited or credentials entered, call 1930 immediately and log a dossier at cybercrime.gov.in. If no funds moved, submit screenshots and sender details on Sanchar Saathi Chakshu.',
  },
};

function createIdleAttackPath(): AttackStage[] {
  return [
    {
      id: 'lure-channel',
      step: 1,
      title: 'Lure & Channel',
      description: 'Inspecting psychological urgency and arrival channel cues.',
      status: 'clear',
      matchedRules: [],
    },
    {
      id: 'deception-layer',
      step: 2,
      title: 'Deception Layer',
      description: 'Checking impersonation, Unicode homoglyphs, and ZWSP cloaking.',
      status: 'clear',
      matchedRules: [],
    },
    {
      id: 'delivery-vector',
      step: 3,
      title: 'Delivery Vector',
      description: 'Dissecting URL anatomy, shorteners, raw IPs, and APK traps.',
      status: 'clear',
      matchedRules: [],
    },
    {
      id: 'payload-action',
      step: 4,
      title: 'Payload / Action',
      description: 'Detecting UPI collect PIN asks, OTP scraping, or RAT tools.',
      status: 'clear',
      matchedRules: [],
    },
    {
      id: 'impact-defense',
      step: 5,
      title: 'Impact & Defense',
      description: 'Mapping financial risk vs local 100% client-side interception.',
      status: 'clear',
      matchedRules: [],
    },
  ];
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

function useDocumentHidden(): boolean {
  const [hidden, setHidden] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    return document.hidden;
  });

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibilityChange = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  return hidden;
}

function detectWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (gl && 'getExtension' in gl) {
      const loseExt = (gl as WebGLRenderingContext).getExtension?.('WEBGL_lose_context');
      loseExt?.loseContext();
    }
    return Boolean(gl);
  } catch {
    return false;
  }
}

interface ErrorBoundaryProps {
  onError?: () => void;
  fallback: ReactNode;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class WebGLErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_err: Error, _info: ErrorInfo) {
    this.props.onError?.();
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function createStageLabelTexture(
  step: number,
  title: string,
  status: AttackStageStatus,
  isSelected: boolean
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const theme = STATUS_THEME[status];
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const x = 12;
  const y = 16;
  const w = 488;
  const h = 80;
  const r = 10;

  ctx.fillStyle = isSelected ? '#282728' : '#1D1C1C';
  ctx.strokeStyle = isSelected ? '#DFC69B' : theme.plaqueBorder;
  ctx.lineWidth = isSelected ? 3.2 : 2.2;

  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = theme.hex;
  ctx.beginPath();
  ctx.arc(38, 56, 7.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#EAE7DF';
  ctx.font = '600 22px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(`0${step} · ${title}`, 58, 46, 424);

  ctx.fillStyle = isSelected ? '#DFC69B' : theme.hex;
  ctx.font = '600 15px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(theme.label, 58, 72, 424);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function StageSpriteLabel({
  step,
  title,
  status,
  isSelected,
}: {
  step: number;
  title: string;
  status: AttackStageStatus;
  isSelected: boolean;
}) {
  const texture = useMemo(
    () => createStageLabelTexture(step, title, status, isSelected),
    [step, title, status, isSelected]
  );

  useEffect(() => {
    return () => {
      texture?.dispose();
    };
  }, [texture]);

  if (!texture) return null;

  return (
    <sprite position={[0, 1.24, 0]} scale={[2.45, 0.54, 1]}>
      <spriteMaterial map={texture} transparent depthWrite={false} />
    </sprite>
  );
}

interface StageNodeMeshProps {
  stage: AttackStage;
  position: [number, number, number];
  isSelected: boolean;
  isHovered: boolean;
  reducedMotion: boolean;
  onSelect: (stage: AttackStage) => void;
  onHover: (stage: AttackStage | null) => void;
}

const StageNodeMesh = memo(function StageNodeMesh({
  stage,
  position,
  isSelected,
  isHovered,
  reducedMotion,
  onSelect,
  onHover,
}: StageNodeMeshProps) {
  const groupRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const theme = STATUS_THEME[stage.status];

  useFrame((state, delta) => {
    const targetScale = isSelected ? 1.18 : isHovered ? 1.09 : 1.0;

    if (reducedMotion) {
      if (groupRef.current) {
        groupRef.current.scale.setScalar(targetScale);
        groupRef.current.position.y = 0;
      }
      return;
    }

    const t = state.clock.elapsedTime;
    const speedFactor =
      stage.status === 'critical' ? 1.15 : stage.status === 'triggered' ? 0.78 : 0.42;

    if (groupRef.current) {
      const nextScale = THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, 0.12);
      groupRef.current.scale.setScalar(nextScale);
      // Keep node centered on the outer <group position={position}> conduit anchor
      groupRef.current.position.y = Math.sin(t * 1.15 + stage.step) * 0.045;
    }
    if (coreRef.current) {
      coreRef.current.rotation.y += delta * 0.42 * speedFactor;
      coreRef.current.rotation.x = Math.sin(t * 0.65 + stage.step) * 0.1;
    }
    if (ringRef.current) {
      ringRef.current.rotation.z -= delta * 0.55 * speedFactor;
    }
  });

  const renderCoreGeometry = () => {
    switch (stage.step) {
      case 1:
        return <icosahedronGeometry args={[0.52, 0]} />;
      case 2:
        return <octahedronGeometry args={[0.55, 0]} />;
      case 3:
        return <cylinderGeometry args={[0.38, 0.48, 0.88, 8]} />;
      case 4:
        return <torusKnotGeometry args={[0.35, 0.12, 72, 12]} />;
      case 5:
      default:
        return <cylinderGeometry args={[0.52, 0.52, 0.42, 6]} />;
    }
  };

  const plinthBottomLocalY = -position[1] - 1.98;
  const stemTopLocalY = -0.62;
  const stemHeight = Math.max(0.4, stemTopLocalY - (plinthBottomLocalY + 0.05));
  const stemCenterY = plinthBottomLocalY + 0.05 + stemHeight * 0.5;

  return (
    <group position={position}>
      {/* Architectural Plinth on Exhibition Floor */}
      <group position={[0, plinthBottomLocalY, 0]}>
        <mesh>
          <cylinderGeometry args={[0.68, 0.76, 0.1, 32]} />
          <meshStandardMaterial color="#282728" metalness={0.35} roughness={0.65} />
        </mesh>
        <mesh position={[0, 0.052, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.62, 0.67, 32]} />
          <meshStandardMaterial
            color={isSelected ? '#DFC69B' : '#9B8662'}
            metalness={0.85}
            roughness={0.22}
          />
        </mesh>
      </group>

      {/* Slender Bronze Pedestal Stem anchoring node to exhibition floor plinth */}
      <mesh position={[0, stemCenterY, 0]}>
        <cylinderGeometry args={[0.024, 0.036, stemHeight, 12]} />
        <meshStandardMaterial
          color={isSelected ? '#DFC69B' : '#9B8662'}
          metalness={0.78}
          roughness={0.3}
        />
      </mesh>

      <group
        ref={groupRef}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(stage);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
          onHover(stage);
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
          onHover(null);
        }}
      >
        <mesh ref={coreRef} castShadow>
          {renderCoreGeometry()}
          <meshStandardMaterial
            color={theme.hex}
            emissive={theme.emissive}
            emissiveIntensity={isSelected ? 0.55 : isHovered ? 0.4 : 0.25}
            metalness={0.72}
            roughness={0.24}
          />
        </mesh>

        {/* Brushed Bronze Equatorial Horizon Ring */}
        <mesh ref={ringRef} rotation={[Math.PI / 2.25, 0.2, 0]}>
          <torusGeometry args={[0.8, 0.026, 16, 64]} />
          <meshStandardMaterial
            color={isSelected ? '#DFC69B' : theme.ringHex}
            emissive="#9B8662"
            emissiveIntensity={isSelected ? 0.45 : 0.15}
            metalness={0.88}
            roughness={0.2}
          />
        </mesh>

        <StageSpriteLabel
          step={stage.step}
          title={stage.title}
          status={stage.status}
          isSelected={isSelected}
        />
      </group>
    </group>
  );
});

interface ConduitBeamProps {
  from: [number, number, number];
  to: [number, number, number];
  status: AttackStageStatus;
  offsetSeed: number;
  reducedMotion: boolean;
}

const ConduitBeam = memo(function ConduitBeam({
  from,
  to,
  status,
  offsetSeed,
  reducedMotion,
}: ConduitBeamProps) {
  const pulseRef = useRef<THREE.Mesh>(null);
  const theme = STATUS_THEME[status];

  const { curve, tubeGeo } = useMemo(() => {
    const start = new THREE.Vector3(...from);
    const end = new THREE.Vector3(...to);
    const midY = (start.y + end.y) * 0.5 + 0.52;
    const midZ = (start.z + end.z) * 0.5;
    const bezier = new THREE.QuadraticBezierCurve3(
      start,
      new THREE.Vector3((start.x + end.x) * 0.5, midY, midZ),
      end
    );
    const geometry = new THREE.TubeGeometry(bezier, 32, 0.034, 8, false);
    return { curve: bezier, tubeGeo: geometry };
  }, [from, to]);

  useEffect(() => {
    return () => {
      tubeGeo.dispose();
    };
  }, [tubeGeo]);

  useFrame((state) => {
    if (!pulseRef.current) return;
    if (reducedMotion) {
      pulseRef.current.position.copy(curve.getPointAt(0.5));
      return;
    }
    const speed = status === 'critical' ? 0.44 : status === 'triggered' ? 0.32 : 0.18;
    const progress = (state.clock.elapsedTime * speed + offsetSeed * 0.27) % 1;
    pulseRef.current.position.copy(curve.getPointAt(progress));
  });

  return (
    <group>
      <mesh geometry={tubeGeo}>
        <meshStandardMaterial
          color={status === 'clear' ? '#9B8662' : theme.hex}
          emissive={theme.emissive}
          emissiveIntensity={status === 'clear' ? 0.12 : 0.32}
          metalness={0.78}
          roughness={0.28}
          transparent
          opacity={status === 'clear' ? 0.52 : 0.9}
        />
      </mesh>
      <mesh ref={pulseRef}>
        <sphereGeometry args={[0.095, 16, 16]} />
        <meshStandardMaterial
          color={status === 'critical' ? '#D97888' : '#DFC69B'}
          emissive={status === 'critical' ? '#7B2A3B' : '#C7A67B'}
          emissiveIntensity={0.7}
          metalness={0.85}
          roughness={0.18}
        />
      </mesh>
    </group>
  );
});

interface CameraControllerProps {
  autoRotate: boolean;
  resetCounter: number;
}

function CameraController({ autoRotate, resetCounter }: CameraControllerProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const { camera, size } = useThree();
  const userInteractedRef = useRef(false);

  const applyFittedCamera = useCallback(() => {
    const isNarrowViewport = size.width < 640;
    const vFovDeg = isNarrowViewport ? 48 : 42;
    const aspect = Math.max(0.55, size.width / Math.max(size.height, 1));
    const halfStageSpan = 5.95;
    const fitZ = halfStageSpan / (aspect * Math.tan((vFovDeg * Math.PI) / 360));
    const targetZ = Math.max(10.6, Math.min(25, fitZ));
    const targetY = isNarrowViewport ? 2.65 : 2.15;

    camera.position.set(0, targetY, targetZ);
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = vFovDeg;
      camera.updateProjectionMatrix();
    }
    camera.lookAt(0, 0.05, 0);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0.05, 0);
      controlsRef.current.update();
    }
  }, [camera, size.height, size.width]);

  useEffect(() => {
    if (!userInteractedRef.current) {
      applyFittedCamera();
    }
  }, [applyFittedCamera]);

  useEffect(() => {
    if (resetCounter === 0) return;
    userInteractedRef.current = false;
    applyFittedCamera();
  }, [resetCounter, applyFittedCamera]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      minDistance={5.5}
      maxDistance={32}
      minPolarAngle={Math.PI / 5}
      maxPolarAngle={Math.PI / 2.05}
      autoRotate={autoRotate}
      autoRotateSpeed={0.5}
      enableDamping
      dampingFactor={0.07}
      onStart={() => {
        userInteractedRef.current = true;
      }}
    />
  );
}

interface Fallback2DFlowProps {
  stages: AttackStage[];
  selectedId: string;
  onSelect: (stage: AttackStage) => void;
  onHover: (stage: AttackStage | null) => void;
  reason?: string;
}

const AttackPath2DFlowchart = memo(function AttackPath2DFlowchart({
  stages,
  selectedId,
  onSelect,
  onHover,
  reason,
}: Fallback2DFlowProps) {
  return (
    <div className="relative overflow-hidden rounded-lg border border-[#9B8662]/30 bg-[#141313] p-5 sm:p-6">
      {reason && (
        <div className="mb-5 flex items-center gap-2 rounded border border-[#9B8662]/35 bg-[#1D1C1C] px-3.5 py-2 text-xs text-[#DFC69B]">
          <GitBranch className="h-3.5 w-3.5 shrink-0 text-[#C7A67B]" aria-hidden="true" />
          <span>{reason}</span>
        </div>
      )}

      {/* Architectural SVG Conduit Rail */}
      <div className="relative">
        <svg
          aria-hidden="true"
          viewBox="0 0 1000 32"
          preserveAspectRatio="none"
          className="pointer-events-none mb-4 hidden h-6 w-full lg:block"
        >
          <line
            x1="85"
            y1="16"
            x2="915"
            y2="16"
            stroke="rgba(155, 134, 98, 0.3)"
            strokeWidth="2"
          />
          {stages.slice(0, -1).map((stage, idx) => {
            const x1 = 90 + idx * 205;
            const x2 = 90 + (idx + 1) * 205;
            const nextStatus = stages[idx + 1]?.status ?? stage.status;
            const activeStatus: AttackStageStatus =
              stage.status === 'critical' || nextStatus === 'critical'
                ? 'critical'
                : stage.status === 'triggered' || nextStatus === 'triggered'
                  ? 'triggered'
                  : 'clear';
            const color = STATUS_THEME[activeStatus].hex;

            return (
              <line
                key={stage.id}
                x1={x1}
                y1="16"
                x2={x2}
                y2="16"
                stroke={color}
                strokeWidth="2.5"
                className={activeStatus === 'clear' ? '' : 'kavach-flow-line'}
              />
            );
          })}
        </svg>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
          {stages.map((stage) => {
            const theme = STATUS_THEME[stage.status];
            const isSelected = stage.id === selectedId;
            return (
              <button
                key={stage.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelect(stage)}
                onMouseEnter={() => onHover(stage)}
                onMouseLeave={() => onHover(null)}
                className={`kl-pressable kl-hover-lift group relative flex flex-col justify-between rounded-md border p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] ${
                  isSelected
                    ? 'border-[#C7A67B] bg-[#282728] shadow-[inset_0_1px_0_rgba(223,198,155,0.16)]'
                    : `${theme.cardBorder} ${theme.cardBg} hover:border-[#C7A67B]/75`
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-[#C7A67B] tabular-nums">
                      STAGE 0{stage.step}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wider ${theme.badgeClass}`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${theme.dotClass}`}
                        aria-hidden="true"
                      />
                      {theme.label}
                    </span>
                  </div>

                  <h4 className="font-serif-display mt-2.5 text-lg font-semibold leading-tight text-[#EAE7DF]">
                    {stage.title}
                  </h4>
                  <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-[#B8B2A7]">
                    {stage.description}
                  </p>
                </div>

                <div className="mt-3.5 border-t border-[#9B8662]/20 pt-2.5 font-mono text-[11px] text-[#C7A67B] tabular-nums">
                  {stage.matchedRules.length > 0
                    ? `${stage.matchedRules.length} signal${stage.matchedRules.length > 1 ? 's' : ''} matched`
                    : 'No signals at stage'}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
});

export function ThreatScene({
  result,
  onSelectStage,
  analysis,
  inputText = '',
  scanSource = 'message',
  fileResult = null,
  onNavigateTab,
}: ThreatSceneComponentProps) {
  const activeResult = result ?? analysis ?? null;
  const stages = useMemo(
    () => (activeResult?.attackPath?.length ? activeResult.attackPath : createIdleAttackPath()),
    [activeResult]
  );

  const [webglAvailable] = useState<boolean>(() => detectWebGLSupport());
  const [forceLite, setForceLite] = useState<boolean>(false);
  const [webglCrashed, setWebglCrashed] = useState<boolean>(false);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [resetCounter, setResetCounter] = useState<number>(0);
  const [selectedStageId, setSelectedStageId] = useState<string>(stages[0].id);
  const [hoveredStage, setHoveredStage] = useState<AttackStage | null>(null);
  const webglHandlesRef = useRef<{ gl: THREE.WebGLRenderer; scene: THREE.Scene } | null>(null);
  const intentionalUnmountRef = useRef<boolean>(false);

  const reducedMotion = usePrefersReducedMotion();
  const documentHidden = useDocumentHidden();

  const liteMode = forceLite || webglCrashed || !webglAvailable;

  const disposeWebGLResources = useCallback(() => {
    const active = webglHandlesRef.current;
    if (!active) return;
    intentionalUnmountRef.current = true;

    active.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of materials) {
          if (!mat) continue;
          const map = (mat as THREE.MeshStandardMaterial).map;
          map?.dispose();
          mat.dispose();
        }
      } else if (obj instanceof THREE.Sprite) {
        obj.material?.map?.dispose();
        obj.material?.dispose();
      }
    });

    active.gl.renderLists?.dispose();
    active.gl.dispose();
    webglHandlesRef.current = null;
  }, []);

  useEffect(() => {
    if (liteMode) {
      disposeWebGLResources();
    }
  }, [liteMode, disposeWebGLResources]);

  useEffect(() => {
    return () => {
      disposeWebGLResources();
    };
  }, [disposeWebGLResources]);

  useEffect(() => {
    const firstActive = stages.find((s) => s.status !== 'clear') ?? stages[0];
    setSelectedStageId((prev) => (stages.some((s) => s.id === prev) ? prev : firstActive.id));
  }, [stages]);

  useEffect(() => {
    const firstHotStage = stages.find((s) => s.status !== 'clear');
    if (firstHotStage) {
      setSelectedStageId(firstHotStage.id);
    }
  }, [activeResult?.score, stages]);

  const handleSelectStage = useCallback(
    (stage: AttackStage) => {
      setSelectedStageId(stage.id);
      onSelectStage?.(stage);
    },
    [onSelectStage]
  );

  const displayedStage =
    hoveredStage ?? stages.find((s) => s.id === selectedStageId) ?? stages[0];

  const hasActiveInput =
    scanSource === 'file' ? Boolean(fileResult) : inputText.trim().length > 0;
  const stageKnowledge = STAGE_GUIDANCE[displayedStage.id];
  const displayedTheme = STATUS_THEME[displayedStage.status];
  const trustLabel = getTrustLevelLabel(
    activeResult?.level ?? 'safe',
    activeResult?.inspectionLimited
  );

  const overallBadgeClass = activeResult?.inspectionLimited
    ? 'border-[#CFA681]/55 bg-[#6D3628] text-[#EAE7DF]'
    : activeResult?.level === 'critical'
      ? 'border-[#D97888]/55 bg-[#7B2A3B] text-[#EAE7DF]'
      : activeResult?.level === 'suspicious'
        ? 'border-[#C76B53]/55 bg-[#6D3628] text-[#EAE7DF]'
        : activeResult?.level === 'caution'
          ? 'border-[#CFA681]/50 bg-[#282728] text-[#CFA681]'
          : 'border-[#8BA38C]/45 bg-[#214231] text-[#EAE7DF]';

  return (
    <div className="space-y-5">
      {/* Exhibition Studio Header Bar */}
      <section
        aria-label="3D Attack-Path Controls"
        className="kl-atelier-card flex flex-wrap items-center justify-between gap-4 rounded-lg p-5"
      >
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-serif-display text-xl font-semibold tracking-tight text-[#EAE7DF] sm:text-2xl">
              5-Stage Interactive Social-Engineering Kill Chain
            </h2>
            <span
              className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${overallBadgeClass}`}
            >
              {scanSource === 'file' && !fileResult
                ? 'File X-Ray: Standby'
                : `${activeResult?.score ?? 0}/100 · ${trustLabel}`}
            </span>
            {scanSource === 'file' && fileResult && (
              <span className="max-w-[260px] truncate rounded-full border border-[#9B8662]/35 bg-[#141313] px-2.5 py-0.5 font-mono text-[11px] text-[#DFC69B]">
                File: {fileResult.fileName}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-[#B8B2A7]">
            {scanSource === 'file'
              ? 'Visualizing structural file signature, extension, and APK inspection stages mapped locally.'
              : 'Inspect how Indian scammers escalate from psychological urgency to financial capture.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!liteMode && (
            <>
              <button
                type="button"
                aria-pressed={autoRotate}
                onClick={() => setAutoRotate((prev) => !prev)}
                className={`kl-pressable inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] ${
                  autoRotate
                    ? 'border-[#C7A67B] bg-[#282728] text-[#DFC69B]'
                    : 'border-[#9B8662]/35 bg-[#141313] text-[#B8B2A7] hover:border-[#C7A67B] hover:text-[#EAE7DF]'
                }`}
              >
                {autoRotate ? (
                  <Pause className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{autoRotate ? 'Pause Orbit' : 'Auto-Orbit'}</span>
              </button>

              <button
                type="button"
                onClick={() => setResetCounter((prev) => prev + 1)}
                className="kl-pressable inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded border border-[#9B8662]/35 bg-[#141313] px-3 py-1.5 text-xs font-medium text-[#EAE7DF] hover:border-[#C7A67B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0 text-[#C7A67B]" aria-hidden="true" />
                <span>Reset Camera</span>
              </button>
            </>
          )}

          <button
            type="button"
            aria-pressed={liteMode}
            onClick={() => setForceLite((prev) => !prev)}
            disabled={!webglAvailable || webglCrashed}
            className="kl-pressable inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded border border-[#9B8662]/50 bg-[#214231] px-3.5 py-1.5 text-xs font-semibold text-[#EAE7DF] hover:border-[#DFC69B] hover:bg-[#284e3b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] disabled:cursor-not-allowed disabled:opacity-55"
          >
            {liteMode ? (
              <Box className="h-3.5 w-3.5 shrink-0 text-[#DFC69B]" aria-hidden="true" />
            ) : (
              <Eye className="h-3.5 w-3.5 shrink-0 text-[#DFC69B]" aria-hidden="true" />
            )}
            <span>{liteMode ? 'Switch to 3D Gallery' : '2D Lite Mode'}</span>
          </button>
        </div>
      </section>

      {!hasActiveInput && (
        <div className="flex items-start gap-2.5 rounded-lg border border-[#9B8662]/30 bg-[#1D1C1C] px-4 py-3 text-xs text-[#DFC69B]">
          <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-[#C7A67B]" aria-hidden="true" />
          <span>
            {scanSource === 'file'
              ? 'No file loaded in File / APK X-Ray yet — upload a suspicious file in Tab 1 to illuminate binary & archive findings.'
              : 'No message entered in Scanner Lab yet — showing standby stage posture across all 5 triage stages. Paste or select a message in Tab 1 to illuminate live vectors.'}
          </span>
        </div>
      )}

      {activeResult?.inspectionLimited && (
        <div className="flex items-start gap-2.5 rounded-lg border border-[#CFA681]/50 bg-[#6D3628]/45 px-4 py-3 text-xs text-[#EAE7DF]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#CFA681]" aria-hidden="true" />
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#CFA681]">
              INSPECTION LIMITED
            </span>
            <p className="mt-0.5 text-[#EAE7DF]/90">
              {activeResult.inspectionLimitReason ??
                'Partial local inspection only — not all file or message content could be parsed locally.'}
            </p>
          </div>
        </div>
      )}

      {/* Main 3D Architectural Viewport or Editorial 2D Fallback */}
      {liteMode ? (
        <AttackPath2DFlowchart
          stages={stages}
          selectedId={selectedStageId}
          onSelect={handleSelectStage}
          onHover={setHoveredStage}
          reason={
            webglCrashed
              ? 'WebGL context became unavailable; rendering synchronized 2D architectural schematic.'
              : !webglAvailable
                ? 'Device WebGL hardware disabled; rendering synchronized 2D architectural schematic.'
                : '2D Lite Schematic Mode enabled for low-power devices and instant stage inspection.'
          }
        />
      ) : (
        <div className="relative h-[430px] overflow-hidden rounded-lg border border-[#9B8662]/32 bg-[#141313] sm:h-[490px]">
          <WebGLErrorBoundary
            onError={() => setWebglCrashed(true)}
            fallback={
              <AttackPath2DFlowchart
                stages={stages}
                selectedId={selectedStageId}
                onSelect={handleSelectStage}
                onHover={setHoveredStage}
                reason="WebGL runtime tripped error boundary; gracefully switched to 2D schematic."
              />
            }
          >
            <Canvas
              dpr={[1, 1.5]}
              frameloop={documentHidden ? 'never' : 'always'}
              camera={{ position: DEFAULT_CAMERA_POS, fov: 42, near: 0.1, far: 80 }}
              gl={{ antialias: true, powerPreference: 'default' }}
              onCreated={({ gl, scene }) => {
                intentionalUnmountRef.current = false;
                webglHandlesRef.current = { gl, scene };
                gl.domElement.addEventListener(
                  'webglcontextlost',
                  (e) => {
                    e.preventDefault();
                    if (!intentionalUnmountRef.current) {
                      setWebglCrashed(true);
                    }
                  },
                  false
                );
              }}
            >
              <color attach="background" args={['#141313']} />
              <fog attach="fog" args={['#141313', 28, 60]} />

              {/* Museum Gallery Warm Lighting */}
              <ambientLight intensity={0.48} color="#EAE7DF" />
              <hemisphereLight args={['#DFC69B', '#282728', 0.44]} />
              <directionalLight position={[6, 9, 6]} intensity={1.35} color="#EAE7DF" />
              <pointLight position={[-6, 4, 4]} intensity={0.88} color="#CFA681" />
              <pointLight position={[6, -3, 3]} intensity={0.62} color="#8BA38C" />

              {/* Quiet Architectural Floor Grid */}
              <gridHelper args={[24, 24, '#9B8662', '#282728']} position={[0, -2.04, 0]} />

              {/* Curved Brushed Bronze / Burgundy Conduits */}
              {stages.slice(0, -1).map((stage, index) => {
                const nextStage = stages[index + 1];
                const beamStatus: AttackStageStatus =
                  stage.status === 'critical' || nextStage.status === 'critical'
                    ? 'critical'
                    : stage.status === 'triggered' || nextStage.status === 'triggered'
                      ? 'triggered'
                      : 'clear';
                return (
                  <ConduitBeam
                    key={`beam-${stage.id}-${nextStage.id}`}
                    from={STAGE_POSITIONS[index]}
                    to={STAGE_POSITIONS[index + 1]}
                    status={beamStatus}
                    offsetSeed={index}
                    reducedMotion={reducedMotion}
                  />
                );
              })}

              {/* 5 Sculptural Horology / Vault Nodes */}
              {stages.map((stage, index) => (
                <StageNodeMesh
                  key={stage.id}
                  stage={stage}
                  position={STAGE_POSITIONS[index]}
                  isSelected={stage.id === selectedStageId}
                  isHovered={hoveredStage?.id === stage.id}
                  reducedMotion={reducedMotion}
                  onSelect={handleSelectStage}
                  onHover={setHoveredStage}
                />
              ))}

              <CameraController autoRotate={autoRotate && !reducedMotion} resetCounter={resetCounter} />
            </Canvas>
          </WebGLErrorBoundary>

          {/* Subtle Gallery Legend HUD Pill */}
          <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-2 rounded-full border border-[#9B8662]/35 bg-[#1D1C1C]/90 px-3 py-1.5 font-mono text-[11px] backdrop-blur-sm">
            <span className="inline-flex items-center gap-1.5 text-[#8BA38C]">
              <span className="h-2 w-2 rounded-full bg-[#8BA38C]" />
              Clear
            </span>
            <span className="text-[#9B8662]">&middot;</span>
            <span className="inline-flex items-center gap-1.5 text-[#CFA681]">
              <span className="h-2 w-2 rounded-full bg-[#CFA681]" />
              Triggered
            </span>
            <span className="text-[#9B8662]">&middot;</span>
            <span className="inline-flex items-center gap-1.5 text-[#D97888]">
              <span className="h-2 w-2 rounded-full bg-[#D97888]" />
              Critical
            </span>
          </div>

          <div className="pointer-events-none absolute right-3 bottom-3 hidden rounded border border-[#9B8662]/30 bg-[#1D1C1C]/90 px-2.5 py-1 font-mono text-[11px] text-[#B8B2A7] sm:block">
            Drag to orbit &middot; Scroll to zoom &middot; Click node to inspect
          </div>
        </div>
      )}

      {/* Stage Quick Selector Rail (5 Touch-Safe Buttons) */}
      <div
        role="tablist"
        aria-label="Kill-Chain Stage Selector"
        className="grid grid-cols-2 gap-2 sm:grid-cols-5"
      >
        {stages.map((stage) => {
          const isSelected = stage.id === selectedStageId;
          const theme = STATUS_THEME[stage.status];
          return (
            <button
              key={stage.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => handleSelectStage(stage)}
              className={`kl-pressable flex min-h-[48px] cursor-pointer items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B] ${
                isSelected
                  ? 'border-[#C7A67B] bg-[#282728] text-[#EAE7DF]'
                  : 'border-[#9B8662]/26 bg-[#1D1C1C] text-[#B8B2A7] hover:border-[#C7A67B]/70 hover:text-[#EAE7DF]'
              }`}
            >
              <span className="truncate font-mono text-[11px]">
                0{stage.step} {stage.title}
              </span>
              <span className={`h-2 w-2 shrink-0 rounded-full ${theme.dotClass}`} aria-hidden="true" />
            </button>
          );
        })}
      </div>

      {/* Selected Stage Forensics HUD Detail Card */}
      <section
        aria-label="Selected Attack Stage Details"
        className={`kl-atelier-card rounded-lg p-5 sm:p-6 ${displayedTheme.cardBorder}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#9B8662]/22 pb-4">
          <div className="flex items-start gap-3">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded border ${
                displayedStage.status === 'clear'
                  ? 'border-[#8BA38C]/45 bg-[#214231] text-[#8BA38C]'
                  : displayedStage.status === 'triggered'
                    ? 'border-[#CFA681]/45 bg-[#6D3628] text-[#CFA681]'
                    : 'border-[#D97888]/55 bg-[#7B2A3B] text-[#EAE7DF]'
              }`}
            >
              {displayedStage.status === 'clear' ? (
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : displayedStage.status === 'triggered' ? (
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-serif-display text-xl font-semibold text-[#EAE7DF]">
                  Stage 0{displayedStage.step}: {displayedStage.title}
                </h3>
                <span
                  className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-wider ${displayedTheme.badgeClass}`}
                >
                  {displayedTheme.label}
                </span>
              </div>
            </div>
          </div>

          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('action')}
              className="kl-pressable inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded border border-[#9B8662]/45 bg-[#214231] px-3.5 py-1.5 text-xs font-semibold text-[#EAE7DF] hover:border-[#DFC69B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC69B]"
            >
              <span>Defend in Action Kit</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#DFC69B]" aria-hidden="true" />
            </button>
          )}
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[#EAE7DF]">{displayedStage.description}</p>

        {stageKnowledge && (
          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#9B8662]/20 pt-4 md:grid-cols-2">
            {displayedStage.status === 'clear' ? (
              <>
                <div className="rounded border border-[#8BA38C]/30 bg-[#172D22]/60 p-3.5 text-xs">
                  <p className="font-mono text-[11px] font-semibold tracking-[0.12em] uppercase text-[#8BA38C]">
                    Stage Local Status · Clear
                  </p>
                  <p className="mt-1.5 leading-relaxed text-[#EAE7DF]/90">
                    {stageKnowledge.clearPosture}
                  </p>
                </div>
                <div className="rounded border border-[#9B8662]/24 bg-[#141313] p-3.5 text-xs">
                  <p className="font-mono text-[11px] font-semibold tracking-[0.12em] uppercase text-[#C7A67B]">
                    What Scammers Typically Attempt Here
                  </p>
                  <p className="mt-1.5 leading-relaxed text-[#B8B2A7]">
                    {stageKnowledge.attackerGoal}
                  </p>
                </div>
              </>
            ) : (
              <>
                <div
                  className={`rounded border p-3.5 text-xs ${
                    displayedStage.status === 'critical'
                      ? 'border-[#D97888]/45 bg-[#7B2A3B]/25'
                      : 'border-[#CFA681]/45 bg-[#6D3628]/25'
                  }`}
                >
                  <p
                    className={`font-mono text-[11px] font-semibold tracking-[0.12em] uppercase ${
                      displayedStage.status === 'critical' ? 'text-[#D97888]' : 'text-[#CFA681]'
                    }`}
                  >
                    Adversary Tradecraft Objective
                  </p>
                  <p className="mt-1.5 leading-relaxed text-[#EAE7DF]">
                    {stageKnowledge.attackerGoal}
                  </p>
                </div>
                <div className="rounded border border-[#CFA681]/40 bg-[#141313] p-3.5 text-xs">
                  <p className="font-mono text-[11px] font-semibold tracking-[0.12em] uppercase text-[#DFC69B]">
                    Mitigation &middot; {stageKnowledge.mitigationTitle}
                  </p>
                  <p className="mt-1.5 leading-relaxed text-[#B8B2A7]">
                    {stageKnowledge.mitigationGuidance}
                  </p>
                </div>
              </>
            )}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#B8B2A7]">
            Matched Signals:
          </span>
          {displayedStage.matchedRules.length === 0 ? (
            <span className="rounded border border-[#9B8662]/25 bg-[#141313] px-2.5 py-0.5 font-mono text-[11px] text-[#8BA38C]">
              None at this stage
            </span>
          ) : (
            displayedStage.matchedRules.map((ruleId) => (
              <span
                key={ruleId}
                className="rounded border border-[#C7A67B]/40 bg-[#282728] px-2.5 py-0.5 font-mono text-[11px] text-[#DFC69B]"
              >
                {ruleId}
              </span>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

export default ThreatScene;
