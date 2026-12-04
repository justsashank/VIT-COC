import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Line, Html } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import * as THREE from 'three';
import {
  Crosshair,
  Eye,
  Grid,
  Layers,
  Plus,
  RotateCcw,
  Trash2,
  CheckCircle2,
  Sliders,
} from 'lucide-react';
import type {
  AttackPlan,
  BaseMarker,
  CameraPreset,
  ConfidenceLevel,
  CouncilViewMode,
  MarkerType,
  ScoutReport,
  TableLayerState,
} from '../types/warCouncil';
import {
  getBoardDimensions,
  normalizedToWorld,
  runAlignmentSelfTest,
} from '../utils/coords';
import { warAudio } from '../utils/audio';

const MARKER_TYPES: MarkerType[] = [
  'Scattershot',
  'Inferno Tower',
  'Air Defense',
  'Clan Castle range',
  'Town Hall',
  'Eagle Artillery',
  'Monolith',
  'X-Bow',
  'Air Sweeper',
  'Trap Risk Zone',
  'Other Defence',
];

function getMarkerColor(type: string): string {
  const lower = type.toLowerCase();
  if (lower.includes('scatter')) return '#9D3B27';
  if (lower.includes('inferno')) return '#E87A35';
  if (lower.includes('air defense')) return '#C8553D';
  if (lower.includes('clan castle')) return '#1A8885';
  if (lower.includes('town hall')) return '#D97706';
  if (lower.includes('eagle') || lower.includes('monolith')) return '#5B4B9E';
  if (lower.includes('trap')) return '#B93829';
  return '#374151';
}

function getMarkerRangeRadius(type: string): number {
  const lower = type.toLowerCase();
  if (lower.includes('clan castle')) return 1.65;
  if (lower.includes('scatter')) return 1.35;
  if (lower.includes('air defense')) return 1.25;
  if (lower.includes('inferno')) return 1.1;
  if (lower.includes('eagle')) return 2.2;
  return 0.95;
}

function samplePath(
  points: Array<[number, number]>,
  progress: number
): [number, number] {
  if (points.length === 0) return [0.5, 0.5];
  if (points.length === 1) return points[0];
  const clamped = Math.max(0, Math.min(1, progress));
  const scaled = clamped * (points.length - 1);
  const idx = Math.min(points.length - 2, Math.floor(scaled));
  const localT = scaled - idx;
  const p0 = points[idx];
  const p1 = points[idx + 1];
  return [p0[0] + (p1[0] - p0[0]) * localT, p0[1] + (p1[1] - p0[1]) * localT];
}

function detectWebGL(): { ok: boolean; isSoftwareGl: boolean } {
  if (typeof document === 'undefined') return { ok: false, isSoftwareGl: true };
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return { ok: false, isSoftwareGl: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return {
      ok: true,
      isSoftwareGl: /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu),
    };
  } catch {
    return { ok: false, isSoftwareGl: true };
  }
}

/** Composite 3D Defence Totem on the Council Table */
const DefenceTotem3D: React.FC<{
  marker: BaseMarker;
  imageWidth: number;
  imageHeight: number;
  selected: boolean;
  highlighted: boolean;
  showDome: boolean;
  domeOpacity: number;
  onSelect: (id: string) => void;
}> = ({
  marker,
  imageWidth,
  imageHeight,
  selected,
  highlighted,
  showDome,
  domeOpacity,
  onSelect,
}) => {
  const { wx, wz } = normalizedToWorld(marker.x, marker.y, imageWidth, imageHeight);
  const color = getMarkerColor(marker.type);
  const radius = getMarkerRangeRadius(marker.type);
  const [hovered, setHovered] = useState(false);
  const beaconRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (beaconRef.current) {
      beaconRef.current.position.y =
        1.15 + Math.sin(clock.getElapsedTime() * 2.6 + wx) * 0.08;
    }
  });

  const lower = marker.type.toLowerCase();

  return (
    <group
      position={[wx, 0.06, wz]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(marker.id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      {/* Stone plinth base */}
      <mesh position={[0, 0.09, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.32, 0.38, 0.18, 8]} />
        <meshStandardMaterial
          color={selected || highlighted ? '#F2B154' : '#6C4332'}
          roughness={0.8}
          flatShading
        />
      </mesh>

      {/* Distinct totem silhouette per defence family */}
      {lower.includes('inferno') ? (
        <>
          <mesh position={[0, 0.52, 0]} castShadow>
            <cylinderGeometry args={[0.14, 0.24, 0.72, 6]} />
            <meshStandardMaterial color="#232642" roughness={0.65} flatShading />
          </mesh>
          <mesh ref={beaconRef} position={[0, 1.05, 0]}>
            <octahedronGeometry args={[0.2, 0]} />
            <meshStandardMaterial
              color="#FFE4A3"
              emissive="#E87A35"
              emissiveIntensity={1.6}
              roughness={0.2}
            />
          </mesh>
        </>
      ) : lower.includes('scatter') ? (
        <>
          <mesh position={[0, 0.42, 0]} castShadow>
            <boxGeometry args={[0.48, 0.48, 0.48]} />
            <meshStandardMaterial color={color} roughness={0.75} flatShading />
          </mesh>
          <mesh ref={beaconRef} position={[0, 0.85, 0]} castShadow>
            <dodecahedronGeometry args={[0.22, 0]} />
            <meshStandardMaterial color="#F4A259" roughness={0.5} flatShading />
          </mesh>
        </>
      ) : lower.includes('clan castle') ? (
        <>
          <mesh position={[0, 0.36, 0]} castShadow>
            <cylinderGeometry args={[0.3, 0.34, 0.45, 8]} />
            <meshStandardMaterial color="#1A8885" roughness={0.4} metalness={0.2} flatShading />
          </mesh>
          <mesh position={[0, 0.76, 0]} castShadow>
            <coneGeometry args={[0.38, 0.38, 8]} />
            <meshStandardMaterial color="#F2B154" roughness={0.4} flatShading />
          </mesh>
        </>
      ) : (
        <>
          <mesh position={[0, 0.44, 0]} castShadow>
            <coneGeometry args={[0.26, 0.65, 6]} />
            <meshStandardMaterial color={color} roughness={0.65} flatShading />
          </mesh>
          <mesh ref={beaconRef} position={[0, 0.92, 0]}>
            <sphereGeometry args={[0.14, 10, 10]} />
            <meshStandardMaterial color="#FFFBF4" emissive={color} emissiveIntensity={0.8} />
          </mesh>
        </>
      )}

      {/* Selection / Spotlight ring */}
      {(selected || highlighted) && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
          <ringGeometry args={[0.44, 0.58, 24]} />
          <meshBasicMaterial color="#2BB3A9" side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Translucent Range Dome */}
      {showDome && domeOpacity > 0.01 && (
        <mesh position={[0, 0.02, 0]} renderOrder={4}>
          <sphereGeometry args={[radius, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial
            color={color}
            transparent
            opacity={domeOpacity * 0.45}
            depthWrite={false}
            roughness={0.25}
          />
        </mesh>
      )}

      {/* Hover Tooltip */}
      {(hovered || selected) && (
        <Html position={[0, 1.45, 0]} center distanceFactor={14}>
          <div className="px-2.5 py-1 rounded bg-[#1A1C30] text-[#F6EFE4] text-xs font-medium whitespace-nowrap shadow-md border border-[#F2B154]/60 pointer-events-none">
            {marker.type} · {marker.confidence}
          </div>
        </Html>
      )}
    </group>
  );
};

/** 3D Council Table Scene Content */
const CouncilTable3DScene: React.FC<{
  scoutReport: ScoutReport;
  plan: AttackPlan | null;
  selectedMarkerId: string | null;
  highlightedMarkerId: string | null;
  onSelectMarker: (id: string) => void;
  layers: TableLayerState;
  cameraPreset: CameraPreset;
  replayTime: number;
  reducedMotion: boolean;
}> = ({
  scoutReport,
  plan,
  selectedMarkerId,
  highlightedMarkerId,
  onSelectMarker,
  layers,
  cameraPreset,
  replayTime,
  reducedMotion,
}) => {
  const { width, depth } = getBoardDimensions(
    scoutReport.imageWidth,
    scoutReport.imageHeight
  );
  const controlsRef = useRef<any>(null);
  const { camera } = useThree();
  const transitionActive = useRef(true);
  const targetPos = useRef(new THREE.Vector3(0, 9.5, 9.5));
  const targetLook = useRef(new THREE.Vector3(0, 0, 0));

  // Load base image into CanvasTexture with SRGBColorSpace
  const baseTexture = useMemo(() => {
    const tex = new THREE.Texture();
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      tex.image = img;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
    };
    img.src = scoutReport.imageDataUrl;
    return tex;
  }, [scoutReport.imageDataUrl]);

  useEffect(() => {
    return () => {
      baseTexture.dispose();
    };
  }, [baseTexture]);

  // Camera preset target calculation
  useEffect(() => {
    transitionActive.current = true;
    if (cameraPreset === 'overview') {
      targetPos.current.set(0, 9.8, 9.8);
      targetLook.current.set(0, 0, 0);
    } else if (cameraPreset === 'entry') {
      targetPos.current.set(0, 5.8, depth * 0.92);
      targetLook.current.set(0, 0.2, depth * 0.25);
    } else if (cameraPreset === 'core') {
      targetPos.current.set(2.2, 5.4, 3.6);
      targetLook.current.set(0, 0.4, 0);
    }
  }, [cameraPreset, depth]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (cameraPreset === 'follow' && plan && plan.paths.main.length >= 2) {
      const progress = Math.max(0, Math.min(1, (replayTime - 15) / 55));
      const [nx, ny] = samplePath(plan.paths.main, progress);
      const { wx, wz } = normalizedToWorld(
        nx,
        ny,
        scoutReport.imageWidth,
        scoutReport.imageHeight
      );
      targetPos.current.set(wx + 2.4, 5.8, wz + 5.2);
      targetLook.current.set(wx, 0.3, wz);
      transitionActive.current = true;
    }

    if (transitionActive.current) {
      const lambda = reducedMotion ? 20 : 4.2;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetPos.current.x, lambda, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetPos.current.y, lambda, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetPos.current.z, lambda, dt);
      if (controlsRef.current) {
        controlsRef.current.target.x = THREE.MathUtils.damp(
          controlsRef.current.target.x,
          targetLook.current.x,
          lambda,
          dt
        );
        controlsRef.current.target.y = THREE.MathUtils.damp(
          controlsRef.current.target.y,
          targetLook.current.y,
          lambda,
          dt
        );
        controlsRef.current.target.z = THREE.MathUtils.damp(
          controlsRef.current.target.z,
          targetLook.current.z,
          lambda,
          dt
        );
        controlsRef.current.update();
      }
      if (
        cameraPreset !== 'follow' &&
        camera.position.distanceTo(targetPos.current) < 0.08
      ) {
        transitionActive.current = false;
      }
    }
  });

  // Compute 3D troop path lines
  const pathLines = useMemo(() => {
    if (!plan) return [];
    const convert = (pts: Array<[number, number]>) =>
      pts.map(([nx, ny]) => {
        const { wx, wz } = normalizedToWorld(
          nx,
          ny,
          scoutReport.imageWidth,
          scoutReport.imageHeight
        );
        return [wx, 0.24, wz] as [number, number, number];
      });
    const out: Array<{ key: string; points: Array<[number, number, number]>; color: string }> = [];
    if (plan.paths.westFunnel && plan.paths.westFunnel.length >= 2) {
      out.push({ key: 'west', points: convert(plan.paths.westFunnel), color: '#2BB3A9' });
    }
    if (plan.paths.eastFunnel && plan.paths.eastFunnel.length >= 2) {
      out.push({ key: 'east', points: convert(plan.paths.eastFunnel), color: '#2BB3A9' });
    }
    if (plan.paths.main.length >= 2) {
      out.push({ key: 'main', points: convert(plan.paths.main), color: '#F2B154' });
    }
    return out;
  }, [plan, scoutReport.imageWidth, scoutReport.imageHeight]);

  // Moving troop tokens synced to replayTime (0..75s)
  const mainProgress = Math.max(0, Math.min(1, (replayTime - 18) / 52));
  const funnelProgress = Math.max(0, Math.min(1, replayTime / 24));

  return (
    <>
      <color attach="background" args={['#242742']} />
      <fog attach="fog" args={['#242742', 20, 46]} />
      <hemisphereLight args={['#FFE4BD', '#2C2F52', 0.95]} />
      <directionalLight
        position={[8, 14, 9]}
        intensity={1.45}
        color="#FFF0D4"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
      />

      <OrbitControls
        ref={controlsRef}
        enableDamping
        dampingFactor={0.08}
        minPolarAngle={Math.PI * 0.14}
        maxPolarAngle={Math.PI * 0.42}
        minDistance={6.5}
        maxDistance={22}
        onStart={() => {
          transitionActive.current = false;
        }}
      />

      {/* Carved Canyon Council Table Frame */}
      <mesh position={[0, -0.32, 0]} receiveShadow>
        <boxGeometry args={[width + 1.1, 0.56, depth + 1.1]} />
        <meshStandardMaterial color="#593524" roughness={0.85} flatShading />
      </mesh>
      <mesh position={[0, -0.04, 0]} receiveShadow>
        <boxGeometry args={[width + 0.55, 0.08, depth + 0.55]} />
        <meshStandardMaterial color="#1A8885" roughness={0.35} metalness={0.2} />
      </mesh>

      {/* Sharp Base Screenshot Map Plane (exact aspect ratio) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial map={baseTexture} roughness={0.82} />
      </mesh>

      {/* Optional Tactical Grid */}
      {layers.grid && (
        <gridHelper
          args={[Math.max(width, depth), 10, '#F2B154', '#FFFFFF']}
          position={[0, 0.03, 0]}
        />
      )}

      {/* 3D Defence Totems & Range Domes */}
      {layers.markers &&
        scoutReport.markers.map((marker) => (
          <DefenceTotem3D
            key={marker.id}
            marker={marker}
            imageWidth={scoutReport.imageWidth}
            imageHeight={scoutReport.imageHeight}
            selected={marker.id === selectedMarkerId}
            highlighted={marker.id === highlightedMarkerId}
            showDome={layers.domes}
            domeOpacity={layers.domeOpacity}
            onSelect={onSelectMarker}
          />
        ))}

      {/* Risk Zones */}
      {layers.riskZones &&
        plan?.riskZones?.map((rz, idx) => {
          const { wx, wz } = normalizedToWorld(
            rz.x,
            rz.y,
            scoutReport.imageWidth,
            scoutReport.imageHeight
          );
          const rad = rz.radius * depth;
          return (
            <group key={idx} position={[wx, 0.04, wz]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[rad, 24]} />
                <meshBasicMaterial
                  color="#B93829"
                  transparent
                  opacity={0.28}
                  depthWrite={false}
                />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[rad * 0.9, rad, 24]} />
                <meshBasicMaterial color="#F2B154" side={THREE.DoubleSide} />
              </mesh>
            </group>
          );
        })}

      {/* Animated Trails & Deployment Flags & Moving Troop Tokens */}
      {layers.paths &&
        pathLines.map((pl) => (
          <group key={pl.key}>
            <Line points={pl.points} color={pl.color} lineWidth={3.5} />
            {/* Deployment Flag at start point */}
            <group position={pl.points[0]}>
              <mesh position={[0, 0.35, 0]}>
                <cylinderGeometry args={[0.03, 0.03, 0.7, 6]} />
                <meshStandardMaterial color="#F6EFE4" />
              </mesh>
              <mesh position={[0.18, 0.56, 0]}>
                <boxGeometry args={[0.35, 0.22, 0.04]} />
                <meshStandardMaterial color={pl.color} emissive={pl.color} emissiveIntensity={0.4} />
              </mesh>
            </group>
          </group>
        ))}

      {/* Moving Troop Tokens along Paths */}
      {layers.paths && plan && (
        <>
          {plan.paths.westFunnel && plan.paths.westFunnel.length >= 2 && (() => {
            const [nx, ny] = samplePath(plan.paths.westFunnel, funnelProgress);
            const { wx, wz } = normalizedToWorld(nx, ny, scoutReport.imageWidth, scoutReport.imageHeight);
            return (
              <mesh position={[wx, 0.42, wz]} castShadow>
                <octahedronGeometry args={[0.22, 0]} />
                <meshStandardMaterial color="#2BB3A9" emissive="#2BB3A9" emissiveIntensity={0.8} />
              </mesh>
            );
          })()}
          {plan.paths.eastFunnel && plan.paths.eastFunnel.length >= 2 && (() => {
            const [nx, ny] = samplePath(plan.paths.eastFunnel, funnelProgress);
            const { wx, wz } = normalizedToWorld(nx, ny, scoutReport.imageWidth, scoutReport.imageHeight);
            return (
              <mesh position={[wx, 0.42, wz]} castShadow>
                <octahedronGeometry args={[0.22, 0]} />
                <meshStandardMaterial color="#2BB3A9" emissive="#2BB3A9" emissiveIntensity={0.8} />
              </mesh>
            );
          })()}
          {plan.paths.main.length >= 2 && (() => {
            const [nx, ny] = samplePath(plan.paths.main, mainProgress);
            const { wx, wz } = normalizedToWorld(nx, ny, scoutReport.imageWidth, scoutReport.imageHeight);
            return (
              <group position={[wx, 0.52, wz]}>
                <mesh castShadow>
                  <coneGeometry args={[0.28, 0.55, 6]} />
                  <meshStandardMaterial color="#F2B154" emissive="#E87A35" emissiveIntensity={1.1} />
                </mesh>
              </group>
            );
          })()}
        </>
      )}

      {/* Spell Pulses */}
      {layers.spells &&
        plan?.spellDrops?.map((sp, idx) => {
          const active = replayTime === 0 || replayTime >= sp.t - 2;
          if (!active) return null;
          const { wx, wz } = normalizedToWorld(
            sp.x,
            sp.y,
            scoutReport.imageWidth,
            scoutReport.imageHeight
          );
          const isRage = sp.spell.toLowerCase().includes('rage');
          const color = isRage ? '#A855F7' : '#38BDF8';
          const rad = (sp.radius ?? 0.085) * depth;
          return (
            <group key={idx} position={[wx, 0.06, wz]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[rad, 28]} />
                <meshBasicMaterial color={color} transparent opacity={0.34} depthWrite={false} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[rad * 0.88, rad, 28]} />
                <meshBasicMaterial color={color} side={THREE.DoubleSide} />
              </mesh>
            </group>
          );
        })}
    </>
  );
};

interface CouncilTableProps {
  scoutReport: ScoutReport;
  plan?: AttackPlan | null;
  viewMode: CouncilViewMode;
  onChangeViewMode: (mode: CouncilViewMode) => void;
  editable?: boolean;
  onUpdateMarkers?: (markers: BaseMarker[]) => void;
  selectedMarkerId: string | null;
  onSelectMarker: (id: string | null) => void;
  highlightedMarkerId?: string | null;
  layers: TableLayerState;
  onChangeLayers: (layers: TableLayerState) => void;
  cameraPreset: CameraPreset;
  onChangeCameraPreset: (preset: CameraPreset) => void;
  replayTime?: number;
  lowGraphics: boolean;
  reducedMotion: boolean;
  showSandstorm?: boolean;
  showApprovalBurst?: boolean;
}

export const CouncilTable: React.FC<CouncilTableProps> = ({
  scoutReport,
  plan = null,
  viewMode,
  onChangeViewMode,
  editable = false,
  onUpdateMarkers,
  selectedMarkerId,
  onSelectMarker,
  highlightedMarkerId = null,
  layers,
  onChangeLayers,
  cameraPreset,
  onChangeCameraPreset,
  replayTime = 0,
  lowGraphics,
  reducedMotion,
  showSandstorm = false,
  showApprovalBurst = false,
}) => {
  const glInfo = useMemo(() => detectWebGL(), []);
  const [contextLost, setContextLost] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [draggingMarkerId, setDraggingMarkerId] = useState<string | null>(null);
  const [panning, setPanning] = useState(false);
  const [addMode, setAddMode] = useState(false);
  const [newMarkerType, setNewMarkerType] = useState<MarkerType>('Air Defense');
  const [showAlignTest, setShowAlignTest] = useState(false);
  const panOriginRef = useRef({ x: 0, y: 0, startPanX: 0, startPanY: 0 });
  const stageRef = useRef<HTMLDivElement>(null);

  const alignmentTest = useMemo(
    () => runAlignmentSelfTest(scoutReport.imageWidth, scoutReport.imageHeight),
    [scoutReport.imageWidth, scoutReport.imageHeight]
  );

  // Keyboard shortcuts 1 (Top View) and 2 (3D View)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === '1') {
        handleSwitchView('top');
      } else if (e.key === '2' && !editable) {
        handleSwitchView('3d');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editable]);

  const handleSwitchView = (next: CouncilViewMode) => {
    if (next === viewMode) return;
    warAudio.playClick();
    if (!reducedMotion) {
      setTransitioning(true);
      window.setTimeout(() => setTransitioning(false), 950);
    }
    onChangeViewMode(next);
  };

  const resetTopView = () => {
    warAudio.playClick();
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const getNormalizedFromPointer = (clientX: number, clientY: number) => {
    if (!stageRef.current) return null;
    const rect = stageRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / (rect.width || 1)));
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / (rect.height || 1)));
    return { x, y };
  };

  const handleStagePointerDown = (e: React.PointerEvent) => {
    if (addMode && editable && onUpdateMarkers) {
      const coords = getNormalizedFromPointer(e.clientX, e.clientY);
      if (coords) {
        warAudio.playClick();
        const created: BaseMarker = {
          id: `m-${Date.now().toString().slice(-5)}`,
          type: newMarkerType,
          x: Number(coords.x.toFixed(3)),
          y: Number(coords.y.toFixed(3)),
          confidence: 'Verified',
          note: 'Added manually in Top View',
        };
        onUpdateMarkers([...scoutReport.markers, created]);
        onSelectMarker(created.id);
        setAddMode(false);
      }
      return;
    }

    if (!draggingMarkerId) {
      setPanning(true);
      panOriginRef.current = {
        x: e.clientX,
        y: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
      };
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent) => {
    if (draggingMarkerId && editable && onUpdateMarkers) {
      const coords = getNormalizedFromPointer(e.clientX, e.clientY);
      if (coords) {
        onUpdateMarkers(
          scoutReport.markers.map((m) =>
            m.id === draggingMarkerId
              ? {
                  ...m,
                  x: Number(coords.x.toFixed(3)),
                  y: Number(coords.y.toFixed(3)),
                  confidence: 'Verified',
                }
              : m
          )
        );
      }
      return;
    }
    if (panning) {
      const dx = e.clientX - panOriginRef.current.x;
      const dy = e.clientY - panOriginRef.current.y;
      setPan({
        x: Math.max(-240, Math.min(240, panOriginRef.current.startPanX + dx)),
        y: Math.max(-180, Math.min(180, panOriginRef.current.startPanY + dy)),
      });
    }
  };

  const handleStagePointerUp = () => {
    setDraggingMarkerId(null);
    setPanning(false);
  };

  const selectedMarker =
    scoutReport.markers.find((m) => m.id === selectedMarkerId) ?? null;

  const aspectRatio =
    scoutReport.imageWidth && scoutReport.imageHeight
      ? scoutReport.imageWidth / scoutReport.imageHeight
      : 4 / 3;

  const use3DCanvas =
    viewMode === '3d' && !editable && glInfo.ok && !lowGraphics && !contextLost;

  // Replay progress for Top View animated markers
  const mainProgress = Math.max(0, Math.min(1, (replayTime - 18) / 52));
  const funnelProgress = Math.max(0, Math.min(1, replayTime / 24));

  return (
    <div className="ceramic-panel rounded-2xl overflow-hidden flex flex-col">
      {/* Top Toolbar: View Mode Toggle (1 / 2) + Camera Presets / Top View Controls */}
      <div className="px-4 py-3 bg-[#EFE3D0] border-b-2 border-[#D9C7AE] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-[#D9C7AE]/60 p-1">
            <button
              type="button"
              onClick={() => handleSwitchView('top')}
              className={`canyon-btn px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                viewMode === 'top' || editable
                  ? 'bg-[#1A1C30] text-[#F6EFE4] shadow-sm'
                  : 'text-[#1A1C30] hover:bg-white/60'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
              Top View (1)
            </button>
            {!editable && (
              <button
                type="button"
                onClick={() => handleSwitchView('3d')}
                className={`canyon-btn px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  viewMode === '3d'
                    ? 'bg-[#1A8885] text-[#FFFBF4] shadow-sm'
                    : 'text-[#1A1C30] hover:bg-white/60'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                3D View (2)
              </button>
            )}
          </div>

          {viewMode === '3d' && !editable && (
            <div className="flex items-center gap-1">
              {(['overview', 'entry', 'core', 'follow'] as CameraPreset[]).map(
                (preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      warAudio.playClick();
                      onChangeCameraPreset(preset);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize whitespace-nowrap shrink-0 transition-colors ${
                      cameraPreset === preset
                        ? 'bg-[#E87A35] text-white'
                        : 'bg-white/70 text-[#1A1C30] hover:bg-white'
                    }`}
                  >
                    {preset === 'entry'
                      ? 'Entry Side'
                      : preset === 'follow'
                      ? 'Follow Attack'
                      : preset}
                  </button>
                )
              )}
            </div>
          )}

          {(viewMode === 'top' || editable) && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.2).toFixed(2))))}
                className="px-2.5 py-1 rounded-lg bg-white/80 hover:bg-white text-xs font-bold text-[#1A1C30]"
                title="Zoom in"
              >
                +
              </button>
              <span className="text-xs font-mono tabular-nums text-[#59473A] w-10 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.2).toFixed(2))))}
                className="px-2.5 py-1 rounded-lg bg-white/80 hover:bg-white text-xs font-bold text-[#1A1C30]"
                title="Zoom out"
              >
                -
              </button>
              <button
                type="button"
                onClick={resetTopView}
                className="px-2.5 py-1 rounded-lg bg-white/80 hover:bg-white text-xs font-semibold text-[#1A1C30] flex items-center gap-1 whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                Reset View
              </button>
            </div>
          )}
        </div>

        {/* Editable Controls or Alignment Test */}
        <div className="flex items-center gap-2">
          {editable && (
            <>
              <select
                value={newMarkerType}
                onChange={(e) => setNewMarkerType(e.target.value as MarkerType)}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-[#CEB898] text-xs font-medium text-[#1A1C30]"
                aria-label="Marker type to add"
              >
                {MARKER_TYPES.map((mt) => (
                  <option key={mt} value={mt}>
                    {mt}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  warAudio.playClick();
                  setAddMode((v) => !v);
                }}
                className={`canyon-btn px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 whitespace-nowrap ${
                  addMode
                    ? 'bg-[#C8553D] text-white'
                    : 'bg-[#1A8885] text-white hover:bg-[#14706D]'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                {addMode ? 'Click Map to Place' : 'Add Marker'}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setShowAlignTest((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 whitespace-nowrap ${
              showAlignTest
                ? 'bg-[#1A1C30] text-[#F6EFE4]'
                : 'bg-white/75 text-[#1A1C30] hover:bg-white'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-[#1A8885]" />
            Alignment Test
          </button>
        </div>
      </div>

      {/* Main Council Table Viewport */}
      <div className="relative bg-[#232642] min-h-[380px] lg:min-h-[440px] flex items-center justify-center overflow-hidden select-none">
        {use3DCanvas ? (
          <div
            className="w-full h-[440px] transition-opacity duration-500"
            style={{ opacity: transitioning ? 0.72 : 1 }}
          >
            <Canvas
              shadows={!glInfo.isSoftwareGl}
              dpr={glInfo.isSoftwareGl ? 1 : [1, 1.75]}
              camera={{ position: [0, 9.8, 9.8], fov: 42 }}
              onCreated={({ gl }) => {
                gl.domElement.addEventListener('webglcontextlost', (e) => {
                  e.preventDefault();
                  setContextLost(true);
                });
              }}
            >
              <CouncilTable3DScene
                scoutReport={scoutReport}
                plan={plan}
                selectedMarkerId={selectedMarkerId}
                highlightedMarkerId={highlightedMarkerId}
                onSelectMarker={(id) => onSelectMarker(id)}
                layers={layers}
                cameraPreset={cameraPreset}
                replayTime={replayTime}
                reducedMotion={reducedMotion}
              />
              {!glInfo.isSoftwareGl && (
                <EffectComposer>
                  <Bloom luminanceThreshold={1.1} intensity={0.4} mipmapBlur />
                </EffectComposer>
              )}
            </Canvas>
          </div>
        ) : (
          /* TOP VIEW (Orthographic sharp image in exact original aspect ratio) OR 2D Fallback */
          <div
            className="w-full h-[440px] flex items-center justify-center overflow-hidden relative"
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            onPointerLeave={handleStagePointerUp}
          >
            {viewMode === '3d' && !editable && (lowGraphics || !glInfo.ok || contextLost) && (
              <div className="absolute top-2.5 left-3 z-20 px-2.5 py-1 rounded bg-[#1A1C30]/90 text-[#F2B154] text-xs font-semibold">
                2D Tactical Fallback Active (Low Graphics / WebGL Off)
              </div>
            )}

            <div
              ref={stageRef}
              onPointerDown={handleStagePointerDown}
              className={`relative shadow-2xl border-2 border-[#1A8885] rounded-lg overflow-hidden ${
                addMode ? 'cursor-crosshair' : panning ? 'cursor-grabbing' : 'cursor-grab'
              }`}
              style={{
                aspectRatio: `${aspectRatio}`,
                height: '92%',
                maxWidth: '94%',
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transition: panning || draggingMarkerId ? 'none' : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              <img
                src={scoutReport.imageDataUrl}
                alt="Enemy base scouted map"
                draggable={false}
                className="w-full h-full object-contain block pointer-events-none"
              />

              {/* SVG Overlay for Grid, Range Domes, Risk Zones, Paths, Spells, Moving Troops & Alignment Test */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none"
              >
                {/* Optional Grid */}
                {layers.grid &&
                  Array.from({ length: 9 }).map((_, idx) => {
                    const pos = (idx + 1) * 10;
                    return (
                      <g key={idx} opacity="0.32">
                        <line x1={pos} y1="0" x2={pos} y2="100" stroke="#FFFBF4" strokeWidth="0.25" />
                        <line x1="0" y1={pos} x2="100" y2={pos} stroke="#FFFBF4" strokeWidth="0.25" />
                      </g>
                    );
                  })}

                {/* Range Domes */}
                {layers.markers &&
                  layers.domes &&
                  scoutReport.markers.map((m) => (
                    <circle
                      key={`dome-${m.id}`}
                      cx={m.x * 100}
                      cy={m.y * 100}
                      r={getMarkerRangeRadius(m.type) * 8.2}
                      fill={getMarkerColor(m.type)}
                      fillOpacity={layers.domeOpacity * 0.32}
                      stroke={getMarkerColor(m.type)}
                      strokeWidth="0.4"
                      strokeDasharray="1.5 1.2"
                      strokeOpacity={Math.min(0.85, layers.domeOpacity + 0.25)}
                    />
                  ))}

                {/* Risk Zones */}
                {layers.riskZones &&
                  plan?.riskZones?.map((rz, idx) => (
                    <g key={`rz-${idx}`}>
                      <circle
                        cx={rz.x * 100}
                        cy={rz.y * 100}
                        r={rz.radius * 100}
                        fill="#B93829"
                        fillOpacity="0.26"
                        stroke="#F2B154"
                        strokeWidth="0.55"
                        strokeDasharray="2 1.2"
                      />
                    </g>
                  ))}

                {/* Paths */}
                {layers.paths && plan?.paths.westFunnel && (
                  <polyline
                    points={plan.paths.westFunnel.map(([x, y]) => `${x * 100},${y * 100}`).join(' ')}
                    fill="none"
                    stroke="#2BB3A9"
                    strokeWidth="1.15"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray="2.5 1.5"
                  />
                )}
                {layers.paths && plan?.paths.eastFunnel && (
                  <polyline
                    points={plan.paths.eastFunnel.map(([x, y]) => `${x * 100},${y * 100}`).join(' ')}
                    fill="none"
                    stroke="#2BB3A9"
                    strokeWidth="1.15"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray="2.5 1.5"
                  />
                )}
                {layers.paths && plan?.paths.main && (
                  <polyline
                    points={plan.paths.main.map(([x, y]) => `${x * 100},${y * 100}`).join(' ')}
                    fill="none"
                    stroke="#F2B154"
                    strokeWidth="1.55"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Moving Troop Tokens (Blueprint Replay / Plan preview) */}
                {layers.paths && plan && replayTime > 0 && (
                  <>
                    {plan.paths.westFunnel && (() => {
                      const [x, y] = samplePath(plan.paths.westFunnel, funnelProgress);
                      return <circle cx={x * 100} cy={y * 100} r="2.1" fill="#2BB3A9" stroke="#1A1C30" strokeWidth="0.6" />;
                    })()}
                    {plan.paths.eastFunnel && (() => {
                      const [x, y] = samplePath(plan.paths.eastFunnel, funnelProgress);
                      return <circle cx={x * 100} cy={y * 100} r="2.1" fill="#2BB3A9" stroke="#1A1C30" strokeWidth="0.6" />;
                    })()}
                    {plan.paths.main.length >= 2 && (() => {
                      const [x, y] = samplePath(plan.paths.main, mainProgress);
                      return <circle cx={x * 100} cy={y * 100} r="2.7" fill="#F2B154" stroke="#1A1C30" strokeWidth="0.7" />;
                    })()}
                  </>
                )}

                {/* Spell Drops */}
                {layers.spells &&
                  plan?.spellDrops?.map((sp, idx) => {
                    const active = replayTime === 0 || replayTime >= sp.t - 2;
                    if (!active) return null;
                    const isRage = sp.spell.toLowerCase().includes('rage');
                    const color = isRage ? '#A855F7' : '#38BDF8';
                    return (
                      <circle
                        key={`sp-${idx}`}
                        cx={sp.x * 100}
                        cy={sp.y * 100}
                        r={(sp.radius ?? 0.085) * 100}
                        fill={color}
                        fillOpacity="0.28"
                        stroke={color}
                        strokeWidth="0.65"
                      />
                    );
                  })}

                {/* Alignment Test Crosshairs (4 corners + centre) */}
                {showAlignTest &&
                  alignmentTest.points.map((pt, i) => (
                    <g key={i}>
                      <circle
                        cx={pt.nx * 100}
                        cy={pt.ny * 100}
                        r="2.2"
                        fill="none"
                        stroke="#2BB3A9"
                        strokeWidth="0.7"
                      />
                      <circle cx={pt.nx * 100} cy={pt.ny * 100} r="0.65" fill="#F2B154" />
                    </g>
                  ))}
              </svg>

              {/* Interactive Draggable Defence Markers */}
              {layers.markers &&
                scoutReport.markers.map((marker) => {
                  const isSelected = marker.id === selectedMarkerId;
                  const isHighlighted = marker.id === highlightedMarkerId;
                  const color = getMarkerColor(marker.type);
                  return (
                    <button
                      key={marker.id}
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onSelectMarker(marker.id);
                        if (editable) setDraggingMarkerId(marker.id);
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 group focus:outline-none ${
                        editable ? 'cursor-move' : 'cursor-pointer'
                      }`}
                      style={{
                        left: `${marker.x * 100}%`,
                        top: `${marker.y * 100}%`,
                        zIndex: isSelected || isHighlighted ? 30 : 15,
                      }}
                      title={`${marker.type} (${marker.confidence})`}
                    >
                      <span
                        className={`flex items-center justify-center w-7 h-7 rounded-full text-[11px] font-bold text-white shadow-md transition-transform ${
                          isSelected || isHighlighted ? 'scale-125 ring-4 ring-[#2BB3A9]' : 'hover:scale-110'
                        }`}
                        style={{
                          backgroundColor: color,
                          border: '2px solid #FFFBF4',
                        }}
                      >
                        {marker.type.slice(0, 2).toUpperCase()}
                      </span>
                      <span className="opacity-0 group-hover:opacity-100 pointer-events-none absolute left-1/2 -translate-x-1/2 -top-8 px-2 py-0.5 rounded bg-[#1A1C30] text-[#F6EFE4] text-[11px] font-medium whitespace-nowrap shadow">
                        {marker.type}
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>
        )}

        {/* Sandstorm Rejection Sweep Overlay */}
        {showSandstorm && (
          <div className="absolute inset-0 pointer-events-none z-40 overflow-hidden">
            <div className="animate-sandstorm w-[140%] h-full bg-gradient-to-r from-transparent via-[#D98245]/85 to-transparent" />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="animate-stamp px-6 py-3 rounded-xl border-4 border-[#B93829] bg-[#FFFBF4]/95 text-[#B93829] font-display text-2xl font-extrabold tracking-wide shadow-2xl">
                PLAN REJECTED
              </div>
            </div>
          </div>
        )}

        {/* Approval Seal & Golden Fireworks Overlay */}
        {showApprovalBurst && (
          <div className="absolute top-4 right-4 pointer-events-none z-40">
            <div className="animate-stamp px-4 py-2 rounded-xl border-2 border-[#1A8885] bg-[#FFFBF4]/95 text-[#1A8885] font-display text-sm font-extrabold shadow-lg flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              COUNCIL SEAL APPROVED
            </div>
          </div>
        )}

        {/* Alignment Self-Test Diagnostics Drawer */}
        {showAlignTest && (
          <div className="absolute bottom-3 left-3 z-30 max-w-sm rounded-xl bg-[#1A1C30]/95 text-[#F6EFE4] p-3 text-xs border border-[#2BB3A9]/50 shadow-xl">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="font-bold text-[#2BB3A9]">
                Corners & Centre Alignment Test: {alignmentTest.passed ? 'PASS' : 'FAIL'}
              </span>
              <span className="font-mono text-[11px] opacity-80">
                Max err: {alignmentTest.maxError.toExponential(1)}
              </span>
            </div>
            <div className="space-y-1 font-mono text-[11px]">
              {alignmentTest.points.map((pt) => (
                <div key={pt.label} className="flex justify-between gap-3 opacity-90">
                  <span>{pt.label}</span>
                  <span>
                    3D({pt.wx}, {pt.wz})
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Layer Toggles, Dome Opacity & Selected Marker Inspector */}
      <div className="px-4 py-2.5 bg-[#FFFBF4] border-t border-[#E4D5BE] flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[#6B5A4C] font-semibold flex items-center gap-1">
            <Layers className="w-3.5 h-3.5" />
            Layers:
          </span>
          {(
            [
              ['markers', 'Markers'],
              ['domes', 'Range Domes'],
              ['riskZones', 'Risk Zones'],
              ['paths', 'Paths'],
              ['spells', 'Spells'],
              ['grid', 'Grid'],
            ] as Array<[keyof TableLayerState, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() =>
                onChangeLayers({ ...layers, [key]: !layers[key] })
              }
              className={`px-2.5 py-1 rounded-md font-semibold transition-colors whitespace-nowrap ${
                layers[key]
                  ? 'bg-[#1A1C30] text-[#F6EFE4]'
                  : 'bg-[#EDE2D0] text-[#59473A] hover:bg-[#DFCEB5]'
              }`}
            >
              {key === 'grid' && <Grid className="w-3 h-3 inline mr-1" />}
              {label}
            </button>
          ))}

          <label className="flex items-center gap-1.5 ml-2 text-[#59473A] font-medium">
            <Sliders className="w-3.5 h-3.5" />
            Dome Opacity
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={layers.domeOpacity}
              onChange={(e) =>
                onChangeLayers({
                  ...layers,
                  domeOpacity: parseFloat(e.target.value),
                })
              }
              className="w-20 accent-[#1A8885]"
            />
          </label>
        </div>

        {/* Selected Marker Quick Edit / Details */}
        {selectedMarker && (
          <div className="flex flex-wrap items-center gap-2 bg-[#F2E7D5] px-3 py-1.5 rounded-lg border border-[#D9C7AE]">
            {editable && onUpdateMarkers ? (
              <>
                <select
                  value={selectedMarker.type}
                  onChange={(e) =>
                    onUpdateMarkers(
                      scoutReport.markers.map((m) =>
                        m.id === selectedMarker.id
                          ? { ...m, type: e.target.value, confidence: 'Verified' }
                          : m
                      )
                    )
                  }
                  className="bg-white border border-[#CEB898] rounded px-2 py-0.5 text-xs font-semibold"
                >
                  {MARKER_TYPES.map((mt) => (
                    <option key={mt} value={mt}>
                      {mt}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedMarker.confidence}
                  onChange={(e) =>
                    onUpdateMarkers(
                      scoutReport.markers.map((m) =>
                        m.id === selectedMarker.id
                          ? { ...m, confidence: e.target.value as ConfidenceLevel }
                          : m
                      )
                    )
                  }
                  className="bg-white border border-[#CEB898] rounded px-2 py-0.5 text-xs"
                >
                  <option value="Verified">Verified</option>
                  <option value="Estimated">Estimated</option>
                  <option value="Unsure">Unsure</option>
                </select>
                <span className="font-mono text-[11px] text-[#59473A] tabular-nums">
                  ({selectedMarker.x.toFixed(2)}, {selectedMarker.y.toFixed(2)})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    warAudio.playClick();
                    onUpdateMarkers(
                      scoutReport.markers.filter((m) => m.id !== selectedMarker.id)
                    );
                    onSelectMarker(null);
                  }}
                  className="p-1 rounded bg-[#B93829] text-white hover:bg-[#962B1E]"
                  title="Delete marker"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <span className="text-[#1A1C30] font-semibold">
                {selectedMarker.type} · {selectedMarker.confidence} ·{' '}
                <span className="font-mono text-[#59473A] tabular-nums">
                  ({selectedMarker.x.toFixed(2)}, {selectedMarker.y.toFixed(2)})
                </span>
                {selectedMarker.note ? ` · ${selectedMarker.note}` : ''}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
