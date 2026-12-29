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
  Layers,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type {
  AnalysisResult,
  AppTab,
  AttackStage,
  AttackStageStatus,
  HighlightSpan,
  MatchedRule,
} from '../types';

export interface ThreatSceneComponentProps {
  /** Deterministic analysis output driving the 5-stage 3D & 2D attack path. */
  result: AnalysisResult | null;
  /** Optional callback fired when a user selects a node in 3D or 2D mode. */
  onSelectStage?: (stage: AttackStage) => void;
  /** Compatibility alias if caller passes `analysis` instead of `result`. */
  analysis?: AnalysisResult;
  /** Optional raw text length indicator. */
  inputText?: string;
  /** Optional callback to navigate between top-level tabs. */
  onNavigateTab?: (tab: AppTab) => void;
}

const DEFAULT_CAMERA_POS: [number, number, number] = [0, 2.35, 9.5];
const MOBILE_CAMERA_POS: [number, number, number] = [0, 2.8, 16.6];

const STAGE_POSITIONS: [number, number, number][] = [
  [-4.4, 0.35, 0.35],
  [-2.2, -0.3, -0.35],
  [0, 0.45, 0.4],
  [2.2, -0.3, -0.35],
  [4.4, 0.35, 0.35],
];

const STATUS_THEME: Record<
  AttackStageStatus,
  {
    primary: string;
    emissive: string;
    beam: string;
    badge: string;
    border: string;
    text: string;
    label: string;
  }
> = {
  clear: {
    primary: '#10b981',
    emissive: '#059669',
    beam: '#38bdf8',
    badge: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
    border: 'border-[#1E2536] hover:border-sky-400/50',
    text: 'text-emerald-300',
    label: 'Clear',
  },
  triggered: {
    primary: '#f59e0b',
    emissive: '#d97706',
    beam: '#fbbf24',
    badge: 'border-amber-500/45 bg-amber-500/15 text-amber-300',
    border: 'border-amber-500/45 hover:border-amber-400/75',
    text: 'text-amber-300',
    label: 'Triggered',
  },
  critical: {
    primary: '#ef4444',
    emissive: '#dc2626',
    beam: '#f87171',
    badge: 'border-rose-500/50 bg-rose-500/15 text-rose-300',
    border: 'border-rose-500/50 hover:border-rose-400/80',
    text: 'text-rose-300',
    label: 'Critical',
  },
};

const STAGE_PLAIN_EXPLANATIONS: Record<string, { attackerGoal: string; safeNote: string }> = {
  'lure-channel': {
    attackerGoal:
      'Creates artificial panic (KYC expiry, night-time power cut, or lottery cashback) so the target reacts quickly without verifying.',
    safeNote:
      'No panic deadline, false urgency, or suspicious prize/refund bait was detected in the opening hook.',
  },
  'deception-layer': {
    attackerGoal:
      'Disguises identity using RBI/SBI/CBI authority claims, lookalike subdomains, or invisible Unicode homoglyphs to bypass filters.',
    safeNote:
      'No fake government/bank impersonation or hidden Cyrillic/zero-width obfuscation characters were detected.',
  },
  'delivery-vector': {
    attackerGoal:
      'Pushes the target toward an unverified shortener, spoofed login portal, sideloaded .apk drop, or remote-access tool like AnyDesk.',
    safeNote:
      'No malicious links, deceptive URL shorteners, APK payloads, or screen-sharing app demands were detected.',
  },
  'payload-action': {
    attackerGoal:
      'Harvests sensitive OTP/CVV/PIN secrets or tricks the user into approving a UPI Collect Request thinking they will receive money.',
    safeNote:
      'No demand for OTP, ATM/UPI PIN entry, or payment collect approval was found.',
  },
  'impact-defense': {
    attackerGoal:
      'Completes unauthorized debit or account takeover unless intercepted prior to link click or PIN entry.',
    safeNote:
      'Attack chain halted or absent; message aligns with safe local baseline checks.',
  },
};

function createIdleAttackPath(): AttackStage[] {
  return [
    {
      id: 'lure-channel',
      step: 1,
      title: 'Lure & Channel',
      description: 'Inspects urgency, fear, or prize hooks across SMS, WhatsApp, and UPI.',
      status: 'clear',
      matchedRules: [],
    },
    {
      id: 'deception-layer',
      step: 2,
      title: 'Deception Layer',
      description: 'Checks brand impersonation, authority claims, and Unicode homoglyphs.',
      status: 'clear',
      matchedRules: [],
    },
    {
      id: 'delivery-vector',
      step: 3,
      title: 'Delivery Vector',
      description: 'Dissects URLs, subdomains, shorteners, APKs, and fake callback numbers.',
      status: 'clear',
      matchedRules: [],
    },
    {
      id: 'payload-action',
      step: 4,
      title: 'Payload / Action',
      description: 'Flags OTP/PIN harvesting, UPI collect lures, and AnyDesk takeover.',
      status: 'clear',
      matchedRules: [],
    },
    {
      id: 'impact-defense',
      step: 5,
      title: 'Impact & Defense',
      description: 'Evaluates net financial loss exposure versus local KavachLens block.',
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
      return undefined;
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
    if (typeof document === 'undefined') return undefined;
    const onVisibilityChange = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  return hidden;
}

function detectWebGLSupport(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return false;
    const loseExt = (gl as WebGLRenderingContext).getExtension?.('WEBGL_lose_context');
    loseExt?.loseContext();
    return true;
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

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    this.props.onError?.();
  }

  render(): ReactNode {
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
  const r = 18;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();

  ctx.fillStyle = isSelected ? 'rgba(18, 24, 38, 0.96)' : 'rgba(5, 7, 11, 0.92)';
  ctx.fill();
  ctx.lineWidth = isSelected ? 3.5 : 2;
  ctx.strokeStyle = isSelected ? '#38bdf8' : theme.beam;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(48, 56, 9, 0, Math.PI * 2);
  ctx.fillStyle = theme.primary;
  ctx.fill();

  ctx.font = '600 26px ui-sans-serif, system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#f4f4f5';
  ctx.textBaseline = 'middle';
  ctx.fillText(`0${step} · ${title}`, 74, 57, 404);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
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
    <sprite position={[0, 1.08, 0]} scale={[2.15, 0.47, 1]}>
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
    const targetScale = isSelected ? 1.2 : isHovered ? 1.1 : 1.0;

    if (reducedMotion) {
      if (groupRef.current) {
        groupRef.current.scale.setScalar(targetScale);
        groupRef.current.position.y = position[1];
      }
      return;
    }

    const t = state.clock.elapsedTime;
    const speedFactor = stage.status === 'critical' ? 1.7 : stage.status === 'triggered' ? 1.15 : 0.55;

    if (groupRef.current) {
      const nextScale = THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, 0.14);
      groupRef.current.scale.setScalar(nextScale);
      groupRef.current.position.y = position[1] + Math.sin(t * 1.3 + stage.step) * 0.07;
    }

    if (coreRef.current) {
      coreRef.current.rotation.y += delta * 0.5 * speedFactor;
      coreRef.current.rotation.x += delta * 0.2 * speedFactor;
    }

    if (ringRef.current) {
      ringRef.current.rotation.z -= delta * 0.65 * speedFactor;
    }
  });

  return (
    <group
      ref={groupRef}
      position={position}
      onClick={(event) => {
        event.stopPropagation();
        onSelect(stage);
      }}
      onPointerOver={(event) => {
        event.stopPropagation();
        onHover(stage);
      }}
      onPointerOut={(event) => {
        event.stopPropagation();
        onHover(null);
      }}
    >
      <mesh ref={coreRef}>
        {stage.step === 5 ? (
          <dodecahedronGeometry args={[0.47, 0]} />
        ) : stage.step % 2 === 0 ? (
          <octahedronGeometry args={[0.45, 0]} />
        ) : (
          <icosahedronGeometry args={[0.45, 0]} />
        )}
        <meshStandardMaterial
          color={theme.primary}
          emissive={theme.emissive}
          emissiveIntensity={isSelected ? 1.25 : stage.status === 'critical' ? 0.95 : 0.5}
          roughness={0.22}
          metalness={0.78}
        />
      </mesh>

      <mesh ref={ringRef} rotation={[Math.PI / 2.6, 0.2, 0]}>
        <torusGeometry args={[0.68, 0.028, 12, 44]} />
        <meshStandardMaterial
          color={isSelected ? '#38bdf8' : theme.beam}
          emissive={theme.emissive}
          emissiveIntensity={isSelected ? 1.0 : 0.45}
          roughness={0.2}
          metalness={0.85}
        />
      </mesh>

      <mesh position={[0, -0.78, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.32, 0.52, 28]} />
        <meshBasicMaterial
          color={isSelected ? '#38bdf8' : theme.beam}
          transparent
          opacity={isSelected ? 0.6 : 0.22}
          side={THREE.DoubleSide}
        />
      </mesh>

      <StageSpriteLabel
        step={stage.step}
        title={stage.title}
        status={stage.status}
        isSelected={isSelected}
      />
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
  const scratchPoint = useRef(new THREE.Vector3());
  const theme = STATUS_THEME[status];

  const { curve, tubeGeo } = useMemo(() => {
    const startVec = new THREE.Vector3(...from);
    const endVec = new THREE.Vector3(...to);
    const mid = startVec.clone().add(endVec).multiplyScalar(0.5);
    mid.y += 0.35;
    const catmull = new THREE.CatmullRomCurve3([startVec, mid, endVec]);
    const geometry = new THREE.TubeGeometry(catmull, 24, 0.032, 8, false);
    return { curve: catmull, tubeGeo: geometry };
  }, [from, to]);

  useEffect(() => {
    return () => {
      tubeGeo.dispose();
    };
  }, [tubeGeo]);

  useFrame((state) => {
    if (!pulseRef.current) return;
    if (reducedMotion) {
      curve.getPointAt(0.5, scratchPoint.current);
      pulseRef.current.position.copy(scratchPoint.current);
      return;
    }
    const speed = status === 'critical' ? 0.65 : status === 'triggered' ? 0.45 : 0.24;
    const progress = (state.clock.elapsedTime * speed + offsetSeed * 0.22) % 1;
    curve.getPointAt(progress, scratchPoint.current);
    pulseRef.current.position.copy(scratchPoint.current);
  });

  return (
    <group>
      <mesh geometry={tubeGeo}>
        <meshBasicMaterial
          color={theme.beam}
          transparent
          opacity={status === 'clear' ? 0.32 : 0.72}
        />
      </mesh>
      <mesh ref={pulseRef}>
        <sphereGeometry args={[status === 'clear' ? 0.075 : 0.105, 12, 12]} />
        <meshBasicMaterial color={theme.primary} />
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
  const isNarrow = size.height > 0 && size.width / size.height < 1.15;

  useEffect(() => {
    const targetPos = isNarrow ? MOBILE_CAMERA_POS : DEFAULT_CAMERA_POS;
    camera.position.set(...targetPos);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  }, [resetCounter, isNarrow, camera]);

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={false}
      enableDamping
      dampingFactor={0.07}
      minDistance={5.5}
      maxDistance={20}
      minPolarAngle={Math.PI * 0.18}
      maxPolarAngle={Math.PI * 0.64}
      autoRotate={autoRotate}
      autoRotateSpeed={0.6}
    />
  );
}

function higherSeverityStatus(a: AttackStageStatus, b: AttackStageStatus): AttackStageStatus {
  if (a === 'critical' || b === 'critical') return 'critical';
  if (a === 'triggered' || b === 'triggered') return 'triggered';
  return 'clear';
}

function resolveStageHighlights(
  stage: AttackStage,
  result: AnalysisResult | null
): HighlightSpan[] {
  if (!result) return [];
  const stageRuleIds = new Set(stage.matchedRules);
  return result.highlights.filter((span) => {
    if (stageRuleIds.has(span.ruleId)) return true;
    if (stage.id === 'deception-layer' && span.category === 'obfuscation') return true;
    if (stage.id === 'delivery-vector' && span.category === 'link_deception') return true;
    return false;
  });
}

function resolveStageMatchedRules(
  stage: AttackStage,
  result: AnalysisResult | null
): MatchedRule[] {
  if (!result) return [];
  const stageRuleIds = new Set(stage.matchedRules);
  return result.matchedRules.filter((rule) => {
    if (stageRuleIds.has(rule.ruleId)) return true;
    if (stage.id === 'deception-layer' && rule.category === 'obfuscation') return true;
    if (stage.id === 'delivery-vector' && rule.category === 'link_deception') return true;
    return false;
  });
}

interface Fallback2DFlowProps {
  stages: AttackStage[];
  selectedId: string;
  onSelect: (stage: AttackStage) => void;
  onHover: (stage: AttackStage | null) => void;
  reason?: string;
}

function AttackPath2DFlowchart({
  stages,
  selectedId,
  onSelect,
  onHover,
  reason,
}: Fallback2DFlowProps) {
  return (
    <div className="kavach-grid-bg relative flex min-h-[21rem] flex-col justify-between rounded-lg border border-[#1E2536] bg-[#05070B] p-4 sm:p-5">
      {reason && (
        <div className="mb-3 inline-flex w-fit items-center gap-2 rounded-md border border-amber-500/35 bg-amber-500/10 px-3 py-1 text-xs text-amber-200">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{reason}</span>
        </div>
      )}

      <div className="relative my-auto">
        <svg
          aria-hidden="true"
          viewBox="0 0 1000 80"
          preserveAspectRatio="none"
          className="pointer-events-none absolute top-1/2 hidden h-16 w-full -translate-y-1/2 md:block"
        >
          {stages.slice(0, -1).map((stage, idx) => {
            const x1 = 100 + idx * 200;
            const x2 = 100 + (idx + 1) * 200;
            const linkStatus = higherSeverityStatus(stage.status, stages[idx + 1].status);
            const strokeColor = STATUS_THEME[linkStatus].beam;
            return (
              <g key={stage.id}>
                <line
                  x1={x1}
                  y1={40}
                  x2={x2}
                  y2={40}
                  stroke={strokeColor}
                  strokeOpacity={0.2}
                  strokeWidth={4}
                />
                <line
                  x1={x1}
                  y1={40}
                  x2={x2}
                  y2={40}
                  stroke={strokeColor}
                  strokeWidth={2.2}
                  className="kavach-flow-line"
                />
              </g>
            );
          })}
        </svg>

        <div className="relative z-10 grid gap-3 md:grid-cols-5">
          {stages.map((stage, index) => {
            const theme = STATUS_THEME[stage.status];
            const isSelected = stage.id === selectedId;
            return (
              <div key={stage.id} className="relative flex flex-col">
                <button
                  type="button"
                  onClick={() => onSelect(stage)}
                  onMouseEnter={() => onHover(stage)}
                  onMouseLeave={() => onHover(null)}
                  className={`kl-pressable flex h-full cursor-pointer flex-col justify-between rounded-lg border bg-[#0D111A] p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                    isSelected
                      ? 'border-sky-400/75 bg-[#121826] ring-1 ring-sky-400/35'
                      : theme.border
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-zinc-400 tabular-nums">
                        STAGE 0{stage.step}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold uppercase ${theme.badge}`}
                      >
                        {theme.label}
                      </span>
                    </div>
                    <h3 className="mt-2 text-sm font-semibold text-zinc-100">{stage.title}</h3>
                    <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-zinc-400">
                      {stage.description}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-[#1E2536] pt-2 font-mono text-[11px] tabular-nums">
                    <span className={theme.text}>
                      {stage.matchedRules.length} signal{stage.matchedRules.length === 1 ? '' : 's'}
                    </span>
                    <span className="text-zinc-400">{isSelected ? 'Selected' : 'Inspect'}</span>
                  </div>
                </button>

                {index < stages.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="mx-auto my-1 h-4 w-0.5 rounded-full md:hidden"
                    style={{
                      backgroundColor:
                        STATUS_THEME[higherSeverityStatus(stage.status, stages[index + 1].status)]
                          .beam,
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <p className="mt-3 font-mono text-[11px] text-zinc-400">
        2D Lite Mode · SVG vector kill-chain graph with zero WebGL overhead.
      </p>
    </div>
  );
}

export function ThreatScene({
  result,
  onSelectStage,
  analysis,
  inputText = '',
  onNavigateTab,
}: ThreatSceneComponentProps) {
  const activeResult = result ?? analysis ?? null;
  const stages = useMemo(
    () => (activeResult?.attackPath.length ? activeResult.attackPath : createIdleAttackPath()),
    [activeResult]
  );

  const webglAvailable = useMemo(() => detectWebGLSupport(), []);
  const prefersReducedMotion = usePrefersReducedMotion();
  const documentHidden = useDocumentHidden();
  const [liteMode, setLiteMode] = useState<boolean>(() => !webglAvailable);
  const [webglCrashed, setWebglCrashed] = useState(false);
  const [autoRotate, setAutoRotate] = useState<boolean>(() => !prefersReducedMotion);
  const [resetCounter, setResetCounter] = useState(0);
  const [selectedStageId, setSelectedStageId] = useState<string>(stages[0].id);
  const [hoveredStage, setHoveredStage] = useState<AttackStage | null>(null);
  const webglResourcesRef = useRef<{
    gl: THREE.WebGLRenderer;
    scene: THREE.Scene;
    abortController: AbortController;
  } | null>(null);

  useEffect(() => {
    const highest =
      stages.find((s) => s.status === 'critical') ??
      stages.find((s) => s.status === 'triggered') ??
      stages[0];
    setSelectedStageId(highest.id);
  }, [activeResult, stages]);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    document.body.style.cursor = hoveredStage ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hoveredStage]);

  const disposeWebGLResources = useCallback(() => {
    const active = webglResourcesRef.current;
    if (!active) return;
    active.abortController.abort();
    active.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (!mat) continue;
          const map = (mat as THREE.MeshStandardMaterial).map;
          map?.dispose();
          mat.dispose();
        }
      }
    });
    active.gl.renderLists?.dispose();
    active.gl.dispose();
    webglResourcesRef.current = null;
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

  const handleSelectStage = useCallback(
    (stage: AttackStage) => {
      setSelectedStageId(stage.id);
      onSelectStage?.(stage);
    },
    [onSelectStage]
  );

  const selectedStage =
    hoveredStage ?? stages.find((stage) => stage.id === selectedStageId) ?? stages[0];
  const selectedTheme = STATUS_THEME[selectedStage.status];
  const stageMatchedRules = resolveStageMatchedRules(selectedStage, activeResult);
  const stageHighlights = resolveStageHighlights(selectedStage, activeResult);
  const explanation = STAGE_PLAIN_EXPLANATIONS[selectedStage.id] ?? {
    attackerGoal: selectedStage.description,
    safeNote: selectedStage.description,
  };

  const use2DMode = liteMode || webglCrashed || !webglAvailable;
  const effectiveAutoRotate = autoRotate && !prefersReducedMotion;
  const canvasFrameloop: 'always' | 'demand' | 'never' = documentHidden
    ? 'never'
    : prefersReducedMotion && !effectiveAutoRotate
      ? 'demand'
      : 'always';

  return (
    <section className="space-y-4 rounded-xl border border-[#1E2536] bg-[#0D111A] p-4 sm:p-5">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[22px] font-semibold tracking-tight text-zinc-50 sm:text-2xl">
            Attack-Path Forensics Visualizer
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400 sm:text-sm">
            {!inputText.trim()
              ? 'No message scanned yet — showing baseline idle shield (paste text in Scanner Lab to trace an attack).'
              : activeResult
                ? `Score ${activeResult.score}/100 (${activeResult.level}) · Select or hover any stage node to inspect attacker tactics.`
                : `Baseline idle shield · ${inputText.length} characters queued.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!use2DMode && (
            <>
              <button
                type="button"
                disabled={prefersReducedMotion}
                onClick={() => setAutoRotate((prev) => !prev)}
                className="kl-pressable inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#283249] bg-[#121826] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-sky-400/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[36px]"
              >
                {effectiveAutoRotate ? (
                  <Pause className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
                )}
                {prefersReducedMotion ? 'Motion Reduced' : effectiveAutoRotate ? 'Pause Orbit' : 'Auto-Rotate'}
              </button>

              <button
                type="button"
                onClick={() => setResetCounter((c) => c + 1)}
                className="kl-pressable inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#283249] bg-[#121826] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-sky-400/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:min-h-[36px]"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden="true" />
                Reset Camera
              </button>
            </>
          )}

          <button
            type="button"
            disabled={!webglAvailable || webglCrashed}
            onClick={() => setLiteMode((prev) => !prev)}
            className="kl-pressable inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-200 hover:border-sky-400/70 hover:bg-sky-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-[36px]"
          >
            {use2DMode ? (
              <Box className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            {use2DMode ? 'Switch to 3D View' : '2D Lite Mode'}
          </button>

          {onNavigateTab && (
            <button
              type="button"
              onClick={() =>
                onNavigateTab(activeResult && activeResult.score >= 25 ? 'action' : 'scanner')
              }
              className="kl-pressable inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 sm:min-h-[36px]"
            >
              <span>{activeResult && activeResult.score >= 25 ? 'Open Action Kit' : 'Scan Message'}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* 3D Canvas OR Interactive 2D Flowchart */}
      {use2DMode ? (
        <AttackPath2DFlowchart
          stages={stages}
          selectedId={selectedStage.id}
          onSelect={handleSelectStage}
          onHover={setHoveredStage}
          reason={
            !webglAvailable
              ? 'WebGL unavailable — displaying 2D Attack-Path Flowchart'
              : webglCrashed
                ? 'WebGL context recovered into 2D Lite Mode'
                : undefined
          }
        />
      ) : (
        <WebGLErrorBoundary
          onError={() => setWebglCrashed(true)}
          fallback={
            <AttackPath2DFlowchart
              stages={stages}
              selectedId={selectedStage.id}
              onSelect={handleSelectStage}
              onHover={setHoveredStage}
              reason="3D renderer switched cleanly to 2D fallback"
            />
          }
        >
          <div className="relative h-80 w-full overflow-hidden rounded-lg border border-[#1E2536] bg-[#05070B] sm:h-96">
            <Canvas
              frameloop={canvasFrameloop}
              camera={{ position: DEFAULT_CAMERA_POS, fov: 44 }}
              dpr={[1, 2]}
              style={{ background: '#05070B' }}
              gl={{
                alpha: true,
                antialias: true,
                preserveDrawingBuffer: true,
                powerPreference: 'default',
              }}
              onCreated={({ gl, scene }) => {
                gl.setClearColor('#05070B', 1);
                const abortController = new AbortController();
                webglResourcesRef.current = { gl, scene, abortController };
                const canvasEl = gl.domElement;
                canvasEl.style.backgroundColor = '#05070B';
                canvasEl.addEventListener(
                  'webglcontextlost',
                  (event) => {
                    event.preventDefault();
                    setWebglCrashed(true);
                  },
                  { once: true, signal: abortController.signal }
                );
              }}
            >
              <color attach="background" args={['#05070B']} />
              <fog attach="fog" args={['#05070B', 11, 24]} />
              <ambientLight intensity={0.55} />
              <directionalLight position={[4, 8, 6]} intensity={1.45} color="#e0f2fe" />
              <pointLight position={[5, 5, 5]} intensity={1.5} color="#38bdf8" />
              <pointLight position={[-5, 3, -4]} intensity={0.9} color="#10b981" />

              <gridHelper args={[16, 24, '#164e63', '#0f172a']} position={[0, -1.25, 0]} />

              {stages.slice(0, -1).map((stage, index) => (
                <ConduitBeam
                  key={`${stage.id}-beam`}
                  from={STAGE_POSITIONS[index]}
                  to={STAGE_POSITIONS[index + 1]}
                  status={higherSeverityStatus(stage.status, stages[index + 1].status)}
                  offsetSeed={index}
                  reducedMotion={prefersReducedMotion}
                />
              ))}

              {stages.map((stage, index) => (
                <StageNodeMesh
                  key={stage.id}
                  stage={stage}
                  position={STAGE_POSITIONS[index]}
                  isSelected={selectedStage.id === stage.id}
                  isHovered={hoveredStage?.id === stage.id}
                  reducedMotion={prefersReducedMotion}
                  onSelect={handleSelectStage}
                  onHover={setHoveredStage}
                />
              ))}

              <CameraController autoRotate={effectiveAutoRotate} resetCounter={resetCounter} />
            </Canvas>

            <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-3 rounded-md border border-[#1E2536] bg-[#07090E]/90 px-3 py-1.5 font-mono text-[11px] text-zinc-300 backdrop-blur-sm">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" /> Clear
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" /> Triggered
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-rose-500" aria-hidden="true" /> Critical
              </span>
              <span className="hidden text-zinc-400 sm:inline">· Drag to orbit · Scroll to zoom</span>
            </div>
          </div>
        </WebGLErrorBoundary>
      )}

      {/* Keyboard / Touch Quick Stage Selector */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {stages.map((stage) => {
          const theme = STATUS_THEME[stage.status];
          const active = stage.id === selectedStage.id;
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => handleSelectStage(stage)}
              aria-pressed={active}
              className={`kl-pressable min-h-[52px] cursor-pointer rounded-lg border px-3 py-2 text-left text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                active
                  ? 'border-sky-400/70 bg-[#121826] text-zinc-50'
                  : 'border-[#1E2536] bg-[#05070B] text-zinc-400 hover:border-[#2C3752] hover:text-zinc-200'
              }`}
            >
              <div className="flex items-center justify-between gap-1 font-mono text-[11px] tabular-nums">
                <span translate="no">STAGE 0{stage.step}</span>
                <span className={`font-semibold ${theme.text}`}>{theme.label}</span>
              </div>
              <p className="mt-0.5 truncate font-medium text-zinc-100">{stage.title}</p>
            </button>
          );
        })}
      </div>

      {/* Synchronized Stage Forensics HUD Detail Panel */}
      <div className="rounded-lg border border-[#1E2536] bg-[#05070B] p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#1E2536] pb-3">
          <div className="flex items-center gap-2.5">
            {selectedStage.status === 'clear' ? (
              <ShieldCheck className="h-5 w-5 text-emerald-400" aria-hidden="true" />
            ) : (
              <ShieldAlert
                aria-hidden="true"
                className={`h-5 w-5 ${
                  selectedStage.status === 'critical' ? 'text-rose-400' : 'text-amber-400'
                }`}
              />
            )}
            <div>
              <p className="font-mono text-[11px] text-zinc-400 tabular-nums">
                STAGE 0{selectedStage.step}
              </p>
              <h3 className="text-base font-semibold text-zinc-100">{selectedStage.title}</h3>
            </div>
          </div>

          <span
            className={`rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase ${selectedTheme.badge}`}
          >
            {selectedTheme.label}
          </span>
        </div>

        <div className="mt-3.5 grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <p className="font-mono text-[11px] font-medium text-zinc-400">
              FORENSIC INTERPRETATION
            </p>
            <p className="text-sm leading-relaxed text-zinc-200">
              {selectedStage.status === 'clear' ? explanation.safeNote : explanation.attackerGoal}
            </p>
            <p className="text-xs leading-relaxed text-zinc-400">{selectedStage.description}</p>
          </div>

          <div className="space-y-3">
            <div>
              <p className="font-mono text-[11px] font-medium text-zinc-400 tabular-nums">
                MATCHED RULES ({stageMatchedRules.length || selectedStage.matchedRules.length})
              </p>
              {stageMatchedRules.length > 0 ? (
                <ul className="mt-1.5 space-y-1.5">
                  {stageMatchedRules.map((rule) => (
                    <li
                      key={rule.ruleId}
                      className="rounded-lg border border-[#1E2536] bg-[#0D111A] px-3 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-zinc-100">{rule.name}</span>
                        <span className="font-mono font-semibold text-sky-300 tabular-nums">
                          +{rule.scoreContribution}
                        </span>
                      </div>
                      <p className="mt-0.5 text-zinc-400">{rule.indianContext}</p>
                    </li>
                  ))}
                </ul>
              ) : selectedStage.matchedRules.length > 0 ? (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {selectedStage.matchedRules.map((ruleId) => (
                    <span
                      key={ruleId}
                      translate="no"
                      className="rounded border border-[#283249] bg-[#0D111A] px-2 py-0.5 font-mono text-xs text-sky-300"
                    >
                      {ruleId}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-xs text-zinc-400">No adversarial rules triggered here.</p>
              )}
            </div>

            <div>
              <p className="font-mono text-[11px] font-medium text-zinc-400 tabular-nums">
                HIGHLIGHTED EVIDENCE ({stageHighlights.length})
              </p>
              {stageHighlights.length > 0 ? (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {stageHighlights.map((span) => (
                    <span
                      key={`${span.start}-${span.end}-${span.ruleId}`}
                      title={span.reason}
                      className="rounded border border-rose-500/40 bg-rose-500/10 px-2 py-0.5 font-mono text-xs text-rose-200"
                    >
                      {span.text}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-xs text-zinc-400">No suspicious spans tied to this stage.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default ThreatScene;
