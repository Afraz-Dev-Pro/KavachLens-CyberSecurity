import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { ThreatSceneProps } from '../types';

function ShieldCoreMesh({ score }: { score: number }) {
  const color =
