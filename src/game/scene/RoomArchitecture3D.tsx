import {useEffect, useMemo, useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {WALL_HEIGHT, type FloorLayout, type RoomLayout} from '../layout';
import type {FloorTheme} from '../themes';
import {createServerRackTexture, createSkylightPanelTexture} from '../textures';
import {
  CorridorConsoleBank3D,
  FloatingHoloPanel3D,
  FloorHazardStripe3D,
  OverheadPipeTruss3D,
  RoboticArm3D,
} from './FactoryProps3D';

/**
 * Multi-part procedural Compiler Server Rack tucked cleanly in room corners.
 * Uses varied roughness/metalness + glowing telemetry canvas texture.
 */
function ServerRackUnit({
  position,
  rotationY,
  rackTex,
  accentColor,
}: {
  position: [number, number, number];
  rotationY: number;
  rackTex: THREE.CanvasTexture;
  accentColor: string;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Grounded dark steel plinth */}
      <mesh position={[0, 0.08, 0]}>
        <boxGeometry args={[0.92, 0.16, 0.68]} />
        <meshStandardMaterial color="#0b1120" roughness={0.62} metalness={0.5} />
      </mesh>
      {/* Main acoustic chassis */}
      <mesh position={[0, 1.48, 0]}>
        <boxGeometry args={[0.84, 2.64, 0.6]} />
        <meshStandardMaterial color="#131e33" roughness={0.44} metalness={0.76} />
      </mesh>
      {/* Glowing telemetry LED bay front */}
      <mesh position={[0, 1.48, 0.308]}>
        <planeGeometry args={[0.74, 2.42]} />
        <meshStandardMaterial
          map={rackTex}
          emissiveMap={rackTex}
          emissive="#ffffff"
          emissiveIntensity={0.85}
          roughness={0.35}
          metalness={0.2}
        />
      </mesh>
      {/* Brushed brass flanking corner trim rails */}
      <mesh position={[-0.41, 1.48, 0.3]}>
        <boxGeometry args={[0.04, 2.66, 0.04]} />
        <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.9} />
      </mesh>
      <mesh position={[0.41, 1.48, 0.3]}>
        <boxGeometry args={[0.04, 2.66, 0.04]} />
        <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.9} />
      </mesh>
      {/* Top ventilation cap + status crown strip */}
      <mesh position={[0, 2.86, 0]}>
        <boxGeometry args={[0.9, 0.12, 0.66]} />
        <meshStandardMaterial color="#0f172a" roughness={0.48} metalness={0.7} />
      </mesh>
      <mesh position={[0, 2.94, 0.24]}>
        <boxGeometry args={[0.62, 0.04, 0.06]} />
        <meshStandardMaterial
          color={accentColor}
          emissive={accentColor}
          emissiveIntensity={1.05}
          roughness={0.2}
        />
      </mesh>
    </group>
  );
}

/**
 * Suspended holographic Compiler Gimbal Core hanging cleanly from the room skylight!
 * Positioned high (y = 3.65m) so sightlines to the cinema wall, conveyors & riddle pillar stay 100% clear.
 */
function SuspendedCompilerCore({
  centerX,
  centerZ,
  color,
  secondaryColor,
  reducedMotion,
}: {
  centerX: number;
  centerZ: number;
  color: string;
  secondaryColor: string;
  reducedMotion: boolean;
}) {
  const outerRingRef = useRef<THREE.Mesh>(null);
  const innerRingRef = useRef<THREE.Mesh>(null);
  const coreRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    if (reducedMotion) return;
    const dt = Math.min(delta, 0.05);
    if (outerRingRef.current) {
      outerRingRef.current.rotation.y += dt * 0.38;
      outerRingRef.current.rotation.z += dt * 0.12;
    }
    if (innerRingRef.current) {
      innerRingRef.current.rotation.x -= dt * 0.55;
      innerRingRef.current.rotation.y -= dt * 0.26;
    }
    if (coreRef.current) {
      coreRef.current.rotation.y += dt * 0.7;
      coreRef.current.position.y = Math.sin(state.clock.elapsedTime * 2.1) * 0.06;
    }
  });

  return (
    <group position={[centerX, WALL_HEIGHT - 0.05, centerZ]}>
      {/* Ceiling suspension ring collar */}
      <mesh position={[0, -0.06, 0]}>
        <cylinderGeometry args={[0.92, 1.02, 0.12, 24]} />
        <meshStandardMaterial color="#0f172a" roughness={0.42} metalness={0.78} />
      </mesh>
      <mesh position={[0, -0.14, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.92, 0.032, 10, 36]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={1.1}
          roughness={0.22}
        />
      </mesh>
      {/* Thin suspension cable */}
      <mesh position={[0, -0.58, 0]}>
        <cylinderGeometry args={[0.015, 0.015, 0.9, 8]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.3} metalness={0.9} />
      </mesh>

      {/* Gimbal sculpture suspended at y ≈ 3.72m */}
      <group position={[0, -1.08, 0]}>
        <mesh ref={outerRingRef} rotation={[Math.PI / 3, 0, 0]}>
          <torusGeometry args={[0.72, 0.025, 10, 40]} />
          <meshStandardMaterial
            color="#c9963e"
            emissive="#f59e0b"
            emissiveIntensity={0.35}
            roughness={0.22}
            metalness={0.92}
          />
        </mesh>
        <mesh ref={innerRingRef} rotation={[0, Math.PI / 4, Math.PI / 5]}>
          <torusGeometry args={[0.5, 0.022, 10, 32]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={1.05}
            roughness={0.2}
            metalness={0.5}
          />
        </mesh>
        <mesh ref={coreRef}>
          <octahedronGeometry args={[0.2, 0]} />
          <meshStandardMaterial
            color="#ffffff"
            emissive={secondaryColor}
            emissiveIntensity={1.3}
            roughness={0.14}
            metalness={0.3}
          />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Architectural ribs, wainscoting trim, skylight atrium, corner server racks,
 * and glowing floor inlay framing every room inside the tower.
 */
export function RoomCathedralDetails3D({
  roomLayout,
  theme,
  cleared,
  reducedMotion,
  anisotropy,
}: {
  roomLayout: RoomLayout;
  theme: FloorTheme;
  cleared: boolean;
  reducedMotion: boolean;
  anisotropy: number;
}) {
  const {xMin, xMax, zMin, zMax, centerX, centerZ} = roomLayout;
  const w = xMax - xMin;
  const d = zMax - zMin;
  const statusColor = cleared ? '#10b981' : theme.accent;

  const rackTex = useMemo(
    () => createServerRackTexture(statusColor, anisotropy),
    [statusColor, anisotropy],
  );
  const skylightTex = useMemo(
    () => createSkylightPanelTexture(statusColor, anisotropy),
    [statusColor, anisotropy],
  );
  useEffect(
    () => () => {
      rackTex.dispose();
      skylightTex.dispose();
    },
    [rackTex, skylightTex],
  );

  // Corner pilasters cleanly hugging walls (never blocking stations or doors)
  const corners: [number, number][] = [
    [xMin + 0.28, zMin + 0.28],
    [xMax - 0.28, zMin + 0.28],
    [xMin + 0.28, zMax - 0.28],
    [xMax - 0.28, zMax - 0.28],
  ];

  // Safe south-wall placement for two server racks (never clipping WallCinema3D wing screens)
  const southRackZ = zMax - 0.56;

  return (
    <group>
      {/* Subtle architectural floor perimeter brass inlay */}
      <mesh position={[centerX, 0.008, zMin + 0.48]}>
        <boxGeometry args={[w - 0.6, 0.016, 0.06]} />
        <meshStandardMaterial color="#b88635" roughness={0.28} metalness={0.88} />
      </mesh>
      <mesh position={[centerX, 0.008, zMax - 0.48]}>
        <boxGeometry args={[w - 0.6, 0.016, 0.06]} />
        <meshStandardMaterial color="#b88635" roughness={0.28} metalness={0.88} />
      </mesh>

      {/* Recessed glowing skylight atrium panel in the ceiling */}
      <mesh position={[centerX, WALL_HEIGHT - 0.02, centerZ]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w * 0.56, d * 0.52]} />
        <meshStandardMaterial
          map={skylightTex}
          emissiveMap={skylightTex}
          emissive="#ffffff"
          emissiveIntensity={0.42}
          roughness={0.25}
          metalness={0.1}
        />
      </mesh>
      {/* Coffered ceiling steel cross-beams framing the skylight */}
      <mesh position={[centerX, WALL_HEIGHT - 0.14, centerZ - d * 0.27]}>
        <boxGeometry args={[w - 0.2, 0.24, 0.24]} />
        <meshStandardMaterial color="#0f172a" roughness={0.44} metalness={0.74} />
      </mesh>
      <mesh position={[centerX, WALL_HEIGHT - 0.14, centerZ + d * 0.27]}>
        <boxGeometry args={[w - 0.2, 0.24, 0.24]} />
        <meshStandardMaterial color="#0f172a" roughness={0.44} metalness={0.74} />
      </mesh>
      <mesh position={[centerX - w * 0.29, WALL_HEIGHT - 0.14, centerZ]}>
        <boxGeometry args={[0.24, 0.24, d - 0.2]} />
        <meshStandardMaterial color="#0f172a" roughness={0.44} metalness={0.74} />
      </mesh>
      <mesh position={[centerX + w * 0.29, WALL_HEIGHT - 0.14, centerZ]}>
        <boxGeometry args={[0.24, 0.24, d - 0.2]} />
        <meshStandardMaterial color="#0f172a" roughness={0.44} metalness={0.74} />
      </mesh>

      {/* Four corner structural pilasters with glowing vertical light slits */}
      {corners.map(([cx, cz], i) => {
        const inwardX = cx < centerX ? 0.13 : -0.13;
        const inwardZ = cz < centerZ ? 0.13 : -0.13;
        return (
          <group key={i} position={[cx, 0, cz]}>
            <mesh position={[0, WALL_HEIGHT / 2, 0]}>
              <boxGeometry args={[0.32, WALL_HEIGHT, 0.32]} />
              <meshStandardMaterial color="#0e1726" roughness={0.42} metalness={0.78} />
            </mesh>
            {/* Vertical glowing energy slit facing into room */}
            <mesh position={[inwardX, WALL_HEIGHT * 0.52, inwardZ]}>
              <boxGeometry args={[0.04, WALL_HEIGHT * 0.72, 0.04]} />
              <meshStandardMaterial
                color={statusColor}
                emissive={statusColor}
                emissiveIntensity={cleared ? 1.25 : 0.75}
                roughness={0.2}
              />
            </mesh>
            {/* Brass pilaster collar at chair-rail height */}
            <mesh position={[0, 1.18, 0]}>
              <boxGeometry args={[0.38, 0.1, 0.38]} />
              <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.9} />
            </mesh>
            {/* Grounded dark base plinth */}
            <mesh position={[0, 0.14, 0]}>
              <boxGeometry args={[0.42, 0.28, 0.42]} />
              <meshStandardMaterial color="#070c17" roughness={0.6} metalness={0.45} />
            </mesh>
          </group>
        );
      })}

      {/* Flanking south-wall Compiler Server Racks + center blueprint monitor (finishes back wall cleanly) */}
      <ServerRackUnit
        position={[centerX - 3.6, 0, southRackZ]}
        rotationY={Math.PI}
        rackTex={rackTex}
        accentColor={statusColor}
      />
      <ServerRackUnit
        position={[centerX + 3.6, 0, southRackZ]}
        rotationY={Math.PI}
        rackTex={rackTex}
        accentColor={statusColor}
      />
      <FloatingHoloPanel3D
        position={[centerX, 3.62, zMax - 0.24]}
        rotationY={Math.PI}
        width={4.6}
        height={1.68}
        variant="blueprint"
        accentColor={statusColor}
        anisotropy={anisotropy}
      />

      {/* Overhead suspended holographic compiler core */}
      <SuspendedCompilerCore
        centerX={centerX}
        centerZ={centerZ}
        color={statusColor}
        secondaryColor={cleared ? '#34d399' : theme.accentSecondary}
        reducedMotion={reducedMotion}
      />

      {/* Overhead industrial steel pipe trusses & cable trays spanning the soaring 5.6m ceiling */}
      <OverheadPipeTruss3D
        x={centerX}
        y={WALL_HEIGHT - 0.52}
        z={zMin + 2.35}
        length={w - 0.6}
        axis="x"
        accentColor={statusColor}
      />
      <OverheadPipeTruss3D
        x={centerX}
        y={WALL_HEIGHT - 0.52}
        z={zMax - 2.35}
        length={w - 0.6}
        axis="x"
        accentColor={statusColor}
      />

      {/* Safety hazard stripe tape framing the automated conveyor assembly line (Images 2 & 4) */}
      <FloorHazardStripe3D
        x={centerX}
        z={zMin + 3.05}
        length={w - 2.8}
        width={0.22}
        axis="x"
        anisotropy={anisotropy}
      />

      {/* Articulated 3D Industrial Robotic Arms flanking the conveyor assembly bay with clean sightlines */}
      <RoboticArm3D
        position={[centerX - 5.55, 0, zMin + 1.6]}
        rotationY={-Math.PI / 5}
        accentColor={statusColor}
        phaseOffset={0}
        reducedMotion={reducedMotion}
        scale={1.04}
      />
      <RoboticArm3D
        position={[centerX, 0, zMin + 1.15]}
        rotationY={Math.PI / 2}
        accentColor={statusColor}
        phaseOffset={2.1}
        reducedMotion={reducedMotion}
        scale={0.96}
      />
      <RoboticArm3D
        position={[centerX + 5.15, 0, zMin + 1.45]}
        rotationY={(-3 * Math.PI) / 4}
        accentColor={statusColor}
        phaseOffset={4.2}
        reducedMotion={reducedMotion}
        scale={0.96}
      />

      {/* Floating translucent cyan CAD Holographic Blueprint HUDs over the conveyor line (Image 4) */}
      <FloatingHoloPanel3D
        position={[centerX - 2.8, 4.1, zMin + 1.85]}
        rotationY={0}
        width={3.1}
        height={1.65}
        variant="blueprint"
        accentColor={statusColor}
        anisotropy={anisotropy}
      />
      <FloatingHoloPanel3D
        position={[centerX + 2.8, 4.1, zMin + 1.85]}
        rotationY={0}
        width={3.1}
        height={1.65}
        variant="metrics"
        accentColor={statusColor}
        anisotropy={anisotropy}
      />

      {/* Soft localized ambient bounce light inside room (no shadows = fast on SwiftShader) */}
      <pointLight
        position={[centerX, 3.8, centerZ]}
        intensity={cleared ? 16 : 12}
        distance={18}
        decay={1.7}
        color={cleared ? '#a7f3d0' : '#bae6fd'}
      />
    </group>
  );
}

/**
 * Architectural colonnade ribs, overhead pipe trusses, and mainframe desk banks
 * lining the wide 8.0m central atrium (Image 6).
 */
export function CorridorColonnade3D({
  layout,
  theme,
}: {
  layout: FloorLayout;
  theme: FloorTheme;
}) {
  const ribZPositions = useMemo(() => {
    const zs: number[] = [];
    for (let z = layout.corridorZMax - 1.6; z >= layout.corridorZMin + 1.6; z -= 4.8) {
      zs.push(z);
    }
    return zs;
  }, [layout.corridorZMax, layout.corridorZMin]);

  const halfW = (layout.corridorXMax - layout.corridorXMin) / 2;
  const midZ = (layout.corridorZMin + layout.corridorZMax) / 2;
  const corrLen = Math.max(4, layout.corridorZMax - layout.corridorZMin - 1.0);

  return (
    <group>
      {/* Twin industrial overhead pipe trusses running the full length of the corridor (Image 6) */}
      <OverheadPipeTruss3D
        x={-halfW + 1.2}
        y={WALL_HEIGHT - 0.56}
        z={midZ}
        length={corrLen}
        axis="z"
        accentColor={theme.accent}
      />
      <OverheadPipeTruss3D
        x={halfW - 1.2}
        y={WALL_HEIGHT - 0.56}
        z={midZ}
        length={corrLen}
        axis="z"
        accentColor={theme.accent}
      />

      {/* Flanking mainframe operator console desks in the forward corridor sightline (never blocking doors) */}
      <CorridorConsoleBank3D
        x={-halfW + 0.68}
        zStart={layout.corridorZMin + 1.2}
        zEnd={layout.corridorZMin + 6.4}
        side={-1}
        accentColor={theme.accent}
      />
      <CorridorConsoleBank3D
        x={halfW - 0.68}
        zStart={layout.corridorZMin + 1.2}
        zEnd={layout.corridorZMin + 6.4}
        side={1}
        accentColor={theme.accent}
      />

      {/* Subtle safety runner flanking stripes down the main corridor */}
      <FloorHazardStripe3D x={-1.1} z={midZ} length={corrLen} width={0.14} axis="z" />
      <FloorHazardStripe3D x={1.1} z={midZ} length={corrLen} width={0.14} axis="z" />

      {ribZPositions.map((z) => (
        <group key={z} position={[0, 0, z]}>
          {/* Overhead steel arch beam */}
          <mesh position={[0, WALL_HEIGHT - 0.16, 0]}>
            <boxGeometry args={[halfW * 2, 0.3, 0.36]} />
            <meshStandardMaterial color="#0b1220" roughness={0.44} metalness={0.78} />
          </mesh>
          {/* Brass hairline underside trim */}
          <mesh position={[0, WALL_HEIGHT - 0.32, 0]}>
            <boxGeometry args={[halfW * 1.85, 0.04, 0.12]} />
            <meshStandardMaterial color="#c9963e" roughness={0.25} metalness={0.9} />
          </mesh>
          {/* Left & right vertical corridor pilasters */}
          <mesh position={[-halfW + 0.14, WALL_HEIGHT / 2, 0]}>
            <boxGeometry args={[0.26, WALL_HEIGHT, 0.34]} />
            <meshStandardMaterial color="#0f172a" roughness={0.46} metalness={0.75} />
          </mesh>
          <mesh position={[halfW - 0.14, WALL_HEIGHT / 2, 0]}>
            <boxGeometry args={[0.26, WALL_HEIGHT, 0.34]} />
            <meshStandardMaterial color="#0f172a" roughness={0.46} metalness={0.75} />
          </mesh>
          {/* Warm vertical sconce light strips */}
          <mesh position={[-halfW + 0.28, 2.35, 0]}>
            <boxGeometry args={[0.04, 1.5, 0.08]} />
            <meshStandardMaterial
              color={theme.accentSecondary}
              emissive={theme.accentSecondary}
              emissiveIntensity={1.1}
            />
          </mesh>
          <mesh position={[halfW - 0.28, 2.35, 0]}>
            <boxGeometry args={[0.04, 1.5, 0.08]} />
            <meshStandardMaterial
              color={theme.accentSecondary}
              emissive={theme.accentSecondary}
              emissiveIntensity={1.1}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
