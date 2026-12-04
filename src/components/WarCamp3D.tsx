import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import * as THREE from 'three';

function detectWebGLSupport(): { ok: boolean; isSoftwareGl: boolean } {
  if (typeof document === 'undefined') return { ok: false, isSoftwareGl: true };
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return { ok: false, isSoftwareGl: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { ok: true, isSoftwareGl };
  } catch {
    return { ok: false, isSoftwareGl: true };
  }
}

/** Composite multi-part Canyon Kingdom Giant Council Tent */
const CouncilTent: React.FC = () => {
  const bannerRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (bannerRef.current) {
      bannerRef.current.rotation.y = Math.sin(clock.getElapsedTime() * 1.6) * 0.18;
    }
  });

  return (
    <group position={[0, 0, 0]}>
      {/* Raised circular sandstone stone dais */}
      <mesh position={[0, 0.25, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[3.9, 4.3, 0.5, 10]} />
        <meshStandardMaterial color="#B56E4B" roughness={0.88} flatShading />
      </mesh>
      {/* Turquoise glazed ceramic border ring */}
      <mesh position={[0, 0.52, 0]} receiveShadow>
        <cylinderGeometry args={[3.55, 3.65, 0.08, 10]} />
        <meshStandardMaterial color="#1A8885" roughness={0.35} metalness={0.15} flatShading />
      </mesh>
      {/* Main canvas tent walls */}
      <mesh position={[0, 1.55, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[2.9, 3.25, 2.0, 8]} />
        <meshStandardMaterial color="#F4E6D0" roughness={0.85} flatShading />
      </mesh>
      {/* Terracotta stitched scalloped canopy roof */}
      <mesh position={[0, 3.25, 0]} castShadow>
        <coneGeometry args={[3.65, 1.85, 8]} />
        <meshStandardMaterial color="#C8553D" roughness={0.72} flatShading />
      </mesh>
      {/* Sunset gold upper crown */}
      <mesh position={[0, 4.25, 0]} castShadow>
        <coneGeometry args={[1.3, 0.7, 8]} />
        <meshStandardMaterial color="#E87A35" roughness={0.55} flatShading />
      </mesh>
      {/* Brass finial pole */}
      <mesh position={[0, 5.05, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.09, 1.5, 6]} />
        <meshStandardMaterial color="#F2B154" metalness={0.6} roughness={0.3} />
      </mesh>
      {/* Fluttering turquoise war council pennant */}
      <mesh ref={bannerRef} position={[0.55, 5.45, 0]} castShadow>
        <boxGeometry args={[1.1, 0.38, 0.05]} />
        <meshStandardMaterial color="#2BB3A9" roughness={0.6} />
      </mesh>
      {/* Tent entrance indigo arch */}
      <mesh position={[0, 1.25, 3.08]}>
        <boxGeometry args={[1.35, 1.45, 0.25]} />
        <meshStandardMaterial color="#1A1C30" roughness={0.95} />
      </mesh>
      {/* Warm hearth glow inside entrance */}
      <mesh position={[0, 1.1, 2.95]}>
        <sphereGeometry args={[0.38, 8, 8]} />
        <meshStandardMaterial
          color="#F4A259"
          emissive="#E87A35"
          emissiveIntensity={1.6}
          roughness={0.3}
        />
      </mesh>
    </group>
  );
};

/** Composite Cliffside Lantern Tower */
const LanternTower: React.FC<{ position: [number, number, number]; scale?: number }> = ({
  position,
  scale = 1,
}) => {
  const glowRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (glowRef.current) {
      const mat = glowRef.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 1.6 + Math.sin(clock.getElapsedTime() * 2.2 + position[0]) * 0.28;
    }
  });

  return (
    <group position={position} scale={scale}>
      {/* Stone cliff foundation */}
      <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.85, 1.15, 1.2, 6]} />
        <meshStandardMaterial color="#9E4A32" roughness={0.9} flatShading />
      </mesh>
      {/* Timber tower shaft */}
      <mesh position={[0, 2.2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.55, 0.72, 2.2, 6]} />
        <meshStandardMaterial color="#6D3F2C" roughness={0.85} flatShading />
      </mesh>
      {/* Glowing amber lantern chamber */}
      <mesh ref={glowRef} position={[0, 3.55, 0]}>
        <octahedronGeometry args={[0.55, 0]} />
        <meshStandardMaterial
          color="#FFE4A3"
          emissive="#F4A259"
          emissiveIntensity={1.8}
          roughness={0.2}
        />
      </mesh>
      {/* Ceramic turquoise pagoda roof */}
      <mesh position={[0, 4.25, 0]} castShadow>
        <coneGeometry args={[1.05, 0.85, 6]} />
        <meshStandardMaterial color="#1A8885" roughness={0.4} flatShading />
      </mesh>
    </group>
  );
};

/** Rope Bridge spanning two desert canyon cliffs */
const RopeBridge: React.FC<{ start: [number, number, number]; end: [number, number, number] }> = ({
  start,
  end,
}) => {
  const planks = useMemo(() => {
    const count = 11;
    const arr: Array<{ pos: [number, number, number]; rotY: number }> = [];
    const dx = end[0] - start[0];
    const dz = end[2] - start[2];
    const rotY = Math.atan2(dx, dz);
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const sag = Math.sin(t * Math.PI) * 0.65;
      arr.push({
        pos: [
          start[0] + dx * t,
          start[1] + (end[1] - start[1]) * t - sag,
          start[2] + dz * t,
        ],
        rotY,
      });
    }
    return arr;
  }, [start, end]);

  return (
    <group>
      {planks.map((p, idx) => (
        <mesh key={idx} position={p.pos} rotation={[0, p.rotY, 0]} castShadow>
          <boxGeometry args={[1.05, 0.1, 0.36]} />
          <meshStandardMaterial color="#7C4D34" roughness={0.9} flatShading />
        </mesh>
      ))}
    </group>
  );
};

/** Swaying Canyon Banner */
const CanyonBanner: React.FC<{
  position: [number, number, number];
  color: string;
}> = ({ position, color }) => {
  const clothRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (clothRef.current) {
      clothRef.current.rotation.z = Math.sin(clock.getElapsedTime() * 1.9 + position[0]) * 0.08;
    }
  });
  return (
    <group position={position}>
      <mesh position={[0, 1.4, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.08, 2.8, 5]} />
        <meshStandardMaterial color="#593524" roughness={0.85} />
      </mesh>
      <mesh ref={clothRef} position={[0.42, 2.1, 0]} castShadow>
        <boxGeometry args={[0.8, 1.05, 0.06]} />
        <meshStandardMaterial color={color} roughness={0.7} />
      </mesh>
    </group>
  );
};

/** Canyon Kingdom Terrain, Mesas, Lantern Towers & Gentle Idle Camera */
const CanyonSceneContent: React.FC<{ reducedMotion: boolean }> = ({ reducedMotion }) => {
  useFrame(({ camera, clock }) => {
    if (reducedMotion) {
      camera.position.set(0, 6.2, 14.5);
      camera.lookAt(0, 1.8, 0);
      return;
    }
    const t = clock.getElapsedTime();
    camera.position.x = Math.sin(t * 0.16) * 2.8;
    camera.position.y = 6.0 + Math.sin(t * 0.22) * 0.35;
    camera.position.z = 14.2 + Math.cos(t * 0.14) * 0.9;
    camera.lookAt(0, 1.8, 0);
  });

  return (
    <>
      <color attach="background" args={['#65BDE8']} />
      <fog attach="fog" args={['#76B82A', 18, 52]} />

      {/* Warm sunset key light + cool canyon shadow hemisphere fill */}
      <hemisphereLight args={['#FFD6A5', '#3B2F52', 0.85]} />
      <directionalLight
        position={[14, 18, 10]}
        intensity={1.7}
        color="#FFE0B5"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-12, 8, -10]} intensity={0.6} color="#2BB3A9" />

      {/* Extended natural canyon floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <circleGeometry args={[60, 24]} />
        <meshStandardMaterial color="#C97349" roughness={0.94} flatShading />
      </mesh>

      {/* Terraced sandstone mesas framing the horizon naturally */}
      <mesh position={[-10.5, 1.8, -5.5]} castShadow receiveShadow>
        <cylinderGeometry args={[4.4, 6.2, 3.8, 7]} />
        <meshStandardMaterial color="#AE4E36" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[10.8, 2.2, -5.0]} castShadow receiveShadow>
        <cylinderGeometry args={[4.2, 6.0, 4.4, 7]} />
        <meshStandardMaterial color="#A84A33" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0, 3.5, -18]} receiveShadow>
        <cylinderGeometry args={[9.5, 14, 7.2, 8]} />
        <meshStandardMaterial color="#8E3F35" roughness={0.92} flatShading />
      </mesh>
      <mesh position={[-17, 4.5, -16]}>
        <cylinderGeometry args={[5.5, 8.8, 9.2, 7]} />
        <meshStandardMaterial color="#7C3A39" roughness={0.94} flatShading />
      </mesh>
      <mesh position={[17, 5.0, -15]}>
        <cylinderGeometry args={[6.2, 9.6, 10.2, 7]} />
        <meshStandardMaterial color="#763638" roughness={0.94} flatShading />
      </mesh>

      {/* Sunset sun disc on horizon */}
      <mesh position={[0, 8.5, -34]}>
        <circleGeometry args={[5.5, 24]} />
        <meshBasicMaterial color="#FFE5A8" />
      </mesh>

      {/* Center Council Tent */}
      <CouncilTent />

      {/* Cliffside Lantern Towers */}
      <LanternTower position={[-7.6, 3.5, -4.4]} scale={0.95} />
      <LanternTower position={[8.0, 4.1, -4.2]} scale={1.0} />
      <LanternTower position={[-4.6, 0, 3.4]} scale={0.68} />
      <LanternTower position={[4.6, 0, 3.4]} scale={0.68} />

      {/* Rope Bridges */}
      <RopeBridge start={[-6.8, 3.6, -4.0]} end={[-2.8, 1.4, -1.6]} />
      <RopeBridge start={[7.0, 4.2, -3.8]} end={[2.8, 1.4, -1.6]} />

      {/* Clan Banners */}
      <CanyonBanner position={[-3.4, 0, 2.8]} color="#1A8885" />
      <CanyonBanner position={[3.4, 0, 2.8]} color="#E87A35" />
      <CanyonBanner position={[-5.4, 0, -0.5]} color="#C8553D" />
      <CanyonBanner position={[5.4, 0, -0.5]} color="#1A8885" />
    </>
  );
};

/** 2D SVG Fallback for Low Graphics or WebGL-unavailable devices */
const WarCamp2DFallback: React.FC = () => (
  <div className="w-full h-full relative overflow-hidden bg-gradient-to-b from-[#65BDE8] via-[#76B82A] to-[#315D24]">
    <svg viewBox="0 0 1440 800" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
      <circle cx="720" cy="240" r="120" fill="#FFE6A8" opacity="0.9" />
      {/* Distant mesas */}
      <polygon points="0,480 180,310 380,310 520,480" fill="#8D3F35" />
      <polygon points="940,480 1080,290 1300,290 1440,480" fill="#7D3734" />
      {/* Foreground plateau */}
      <polygon points="0,470 1440,470 1440,800 0,800" fill="#C46B43" />
      {/* Council Tent */}
      <polygon points="560,540 720,380 880,540" fill="#C8553D" stroke="#1A1C30" strokeWidth="4" />
      <rect x="595" y="540" width="250" height="115" fill="#F4E6D0" stroke="#1A1C30" strokeWidth="4" />
      <rect x="685" y="575" width="70" height="80" fill="#1A1C30" />
      <circle cx="720" cy="618" r="18" fill="#F4A259" />
      <line x1="720" y1="380" x2="720" y2="315" stroke="#F2B154" strokeWidth="5" />
      <polygon points="720,320 778,334 720,348" fill="#2BB3A9" />
      {/* Lantern towers */}
      <rect x="300" y="340" width="44" height="145" fill="#6D3F2C" stroke="#1A1C30" strokeWidth="3" />
      <circle cx="322" cy="326" r="18" fill="#FFE4A3" />
      <polygon points="288,312 322,278 356,312" fill="#1A8885" />
      <rect x="1096" y="340" width="44" height="145" fill="#6D3F2C" stroke="#1A1C30" strokeWidth="3" />
      <circle cx="1118" cy="326" r="18" fill="#FFE4A3" />
      <polygon points="1084,312 1118,278 1152,312" fill="#1A8885" />
    </svg>
  </div>
);

interface WarCamp3DProps {
  lowGraphics: boolean;
  reducedMotion: boolean;
}

export const WarCamp3D: React.FC<WarCamp3DProps> = ({ lowGraphics, reducedMotion }) => {
  const glInfo = useMemo(() => detectWebGLSupport(), []);
  const [contextLost, setContextLost] = useState(false);

  if (!glInfo.ok || lowGraphics || contextLost) {
    return <WarCamp2DFallback />;
  }

  return (
    <div className="w-full h-full">
      <Canvas
        shadows={!glInfo.isSoftwareGl}
        dpr={glInfo.isSoftwareGl ? 1 : [1, 1.75]}
        camera={{ position: [0, 6.2, 14.5], fov: 44 }}
        gl={{
          antialias: !glInfo.isSoftwareGl,
          powerPreference: 'high-performance',
        }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setContextLost(true);
          });
        }}
      >
        <CanyonSceneContent reducedMotion={reducedMotion} />
        {!glInfo.isSoftwareGl && (
          <EffectComposer>
            <Bloom luminanceThreshold={1.05} intensity={0.45} mipmapBlur />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
};
