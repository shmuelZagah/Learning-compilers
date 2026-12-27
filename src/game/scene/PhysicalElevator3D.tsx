import {useEffect, useMemo, useRef, useState} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import type {Building} from '../../content/types';
import type {SaveState} from '../../state/saveStore';
import {DOOR_HEIGHT, DOOR_WIDTH, WALL_HEIGHT, type StationSpec} from '../layout';
import {getFloorProgress, isPenthouseUnlocked} from '../locks';
import type {FloorTheme} from '../themes';

export type ElevatorRidePhase = 'idle' | 'closing' | 'riding' | 'opening';

export interface ElevatorRideState {
  phase: ElevatorRidePhase;
  fromFloor: number;
  toFloor: number;
  displayFloor: number;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function createFloorButtonTexture(
  num: number,
  isPenthouse: boolean,
  state: 'locked' | 'unlocked' | 'current' | 'cleared',
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(192, 192);
  if (ctx) {
    ctx.fillStyle =
      state === 'locked'
        ? '#1e293b'
        : state === 'current'
          ? '#451a03'
          : state === 'cleared'
            ? '#052e16'
            : '#082f49';
    ctx.fillRect(0, 0, 192, 192);

    const border =
      state === 'locked'
        ? '#64748b'
        : state === 'current'
          ? '#f59e0b'
          : state === 'cleared'
            ? '#10b981'
            : '#38bdf8';

    ctx.strokeStyle = border;
    ctx.lineWidth = state === 'locked' ? 7 : 12;
    ctx.strokeRect(10, 10, 172, 172);

    ctx.fillStyle =
      state === 'locked'
        ? '#94a3b8'
        : state === 'current'
          ? '#fde68a'
          : state === 'cleared'
            ? '#a7f3d0'
            : '#e0f2fe';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 72px "JetBrains Mono", monospace';
    ctx.fillText(String(num).padStart(2, '0'), 96, isPenthouse ? 82 : 88);

    ctx.font = '700 22px "Heebo", system-ui, sans-serif';
    ctx.fillStyle =
      state === 'locked'
        ? '#64748b'
        : state === 'current'
          ? '#f59e0b'
          : state === 'cleared'
            ? '#34d399'
            : '#7dd3fc';
    ctx.fillText(
      state === 'locked'
        ? 'נעול'
        : isPenthouse
          ? 'פנטהאוז'
          : state === 'current'
            ? 'נוכחית'
            : state === 'cleared'
              ? 'הושלם'
              : 'סע',
      96,
      148,
    );
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createReadoutTexture(
  floorNum: number,
  direction: 'up' | 'down' | 'idle',
  accent: string,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 192);
  if (ctx) {
    ctx.fillStyle = '#030712';
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 176);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = direction === 'idle' ? '#64748b' : '#fbbf24';
    ctx.font = '900 58px system-ui, sans-serif';
    ctx.fillText(direction === 'up' ? '▲' : direction === 'down' ? '▼' : '●', 120, 96);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 96px "JetBrains Mono", monospace';
    ctx.fillText(String(floorNum).padStart(2, '0'), 296, 98);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPanelLabelTexture(title: string, subtitle: string, accent: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  if (ctx) {
    ctx.fillStyle = '#030712';
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 148);
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 54px "Heebo", system-ui, sans-serif';
    ctx.fillText(title, 256, 62);
    ctx.fillStyle = '#93c5fd';
    ctx.font = '600 30px "Heebo", system-ui, sans-serif';
    ctx.fillText(subtitle, 256, 118);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function ElevatorWallButton3D({
  position,
  floorNum,
  isPenthouse,
  unlocked,
  isCurrent,
  cleared,
  onPress,
}: {
  position: [number, number, number];
  floorNum: number;
  isPenthouse: boolean;
  unlocked: boolean;
  isCurrent: boolean;
  cleared: boolean;
  onPress: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const pressAnim = useRef(0);
  const capRef = useRef<THREE.Mesh>(null);

  const btnState = !unlocked
    ? 'locked'
    : isCurrent
      ? 'current'
      : cleared
        ? 'cleared'
        : 'unlocked';

  const tex = useMemo(
    () => createFloorButtonTexture(floorNum, isPenthouse, btnState),
    [btnState, floorNum, isPenthouse],
  );
  useEffect(() => () => tex.dispose(), [tex]);

  useFrame((_, delta) => {
    if (!capRef.current) return;
    pressAnim.current = Math.max(0, pressAnim.current - delta * 6);
    capRef.current.position.z = 0.025 - pressAnim.current * 0.018;
  });

  const glow = !unlocked
    ? '#1e293b'
    : isCurrent
      ? '#f59e0b'
      : cleared
        ? '#10b981'
        : '#38bdf8';

  const trigger = () => {
    if (!unlocked) return;
    pressAnim.current = 1;
    onPress();
  };

  return (
    <group
      position={position}
      userData={{cqPress: trigger}}
      onPointerOver={(e) => {
        e.stopPropagation();
        if (unlocked) {
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
      onClick={(e) => {
        e.stopPropagation();
        trigger();
      }}
    >
      {/* Matte anodized button bezel (no distracting top-edge specular lines) */}
      <mesh>
        <boxGeometry args={[0.25, 0.25, 0.022]} />
        <meshStandardMaterial color="#090f1d" roughness={0.72} metalness={0.28} />
      </mesh>
      {/* Glowing physical push button */}
      <mesh ref={capRef} position={[0, 0, 0.025]}>
        <boxGeometry args={[0.22, 0.22, 0.035]} />
        <meshStandardMaterial
          map={tex}
          color={unlocked ? '#020617' : '#0f172a'}
          emissiveMap={tex}
          emissive={unlocked ? (hovered ? '#ffffff' : glow) : '#cbd5e1'}
          emissiveIntensity={!unlocked ? 0.34 : hovered ? 1.35 : isCurrent ? 1.15 : 0.92}
          roughness={0.68}
          metalness={0.1}
        />
      </mesh>
      {/* Generous invisible hit pad */}
      <mesh position={[0, 0, 0.05]}>
        <boxGeometry args={[0.28, 0.28, 0.1]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

/**
 * REAL Walk-In Physical 3D Elevator Cabin!
 * - Press the call button outside -> twin steel vault doors physically slide open.
 * - Walk right inside the cabin (full 3D obsidian & brass interior with skylight & rear glass shaft window).
 * - Click any unlocked floor button (00..11) mounted right on the interior wall -> doors physically close,
 *   glowing shaft lights rush past the rear glass, floor readout ticks, floor swaps seamlessly behind
 *   closed doors, and doors physically slide open onto the brand-new floor!
 */
export function PhysicalElevator3D({
  station,
  building,
  currentFloor,
  save,
  theme,
  doorsOpen,
  rideState,
  highlighted,
  onToggleDoors,
  onSelectFloor,
  onHoverChange,
}: {
  station: StationSpec;
  building: Building;
  currentFloor: number;
  save: SaveState;
  theme: FloorTheme;
  doorsOpen: boolean;
  rideState: ElevatorRideState;
  highlighted: boolean;
  onToggleDoors: () => void;
  onSelectFloor: (floorNum: number) => void;
  onHoverChange?: (station: StationSpec | null) => void;
}) {
  const leftDoorRef = useRef<THREE.Mesh>(null);
  const rightDoorRef = useRef<THREE.Mesh>(null);
  const shaftGroupRef = useRef<THREE.Group>(null);
  const shaftOffsetRef = useRef(0);
  const [callHovered, setCallHovered] = useState(false);

  const cabinHalfW = 1.85;
  const cabinDepth = 3.2;
  const cabinH = 3.7;
  const halfDoor = DOOR_WIDTH / 2;

  const isRiding = rideState.phase === 'riding';
  const goingUp = rideState.toFloor >= rideState.fromFloor;
  const direction: 'up' | 'down' | 'idle' = isRiding
    ? goingUp
      ? 'up'
      : 'down'
    : 'idle';

  const readoutTex = useMemo(
    () =>
      createReadoutTexture(
        isRiding || rideState.phase === 'opening' ? rideState.displayFloor : currentFloor,
        direction,
        theme.accent,
      ),
    [currentFloor, direction, isRiding, rideState.displayFloor, rideState.phase, theme.accent],
  );
  const keypadHeaderTex = useMemo(
    () => createPanelLabelTexture('בחירת קומה', 'לחץ על כפתור פעיל', theme.accent),
    [theme.accent],
  );
  const callLabelTex = useMemo(
    () =>
      createPanelLabelTexture(
        doorsOpen ? 'סגור' : 'פתח',
        doorsOpen ? 'דלתות פתוחות' : 'קריאה למעלית',
        doorsOpen ? '#10b981' : theme.accent,
      ),
    [doorsOpen, theme.accent],
  );
  useEffect(() => () => readoutTex.dispose(), [readoutTex]);
  useEffect(() => () => keypadHeaderTex.dispose(), [keypadHeaderTex]);
  useEffect(() => () => callLabelTex.dispose(), [callLabelTex]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const openTarget = doorsOpen && rideState.phase !== 'closing' && rideState.phase !== 'riding';
    const closedOffset = halfDoor / 2;
    const openOffset = halfDoor + 0.62;
    const targetX = openTarget ? openOffset : closedOffset;

    if (leftDoorRef.current && rightDoorRef.current) {
      const k = Math.min(1, dt * 6.2);
      leftDoorRef.current.position.x = THREE.MathUtils.lerp(
        leftDoorRef.current.position.x,
        -targetX,
        k,
      );
      rightDoorRef.current.position.x = THREE.MathUtils.lerp(
        rightDoorRef.current.position.x,
        targetX,
        k,
      );
    }

    // Rush glowing horizontal shaft beams past the rear glass window during the ride!
    if (shaftGroupRef.current && isRiding) {
      const speed = goingUp ? -11.5 : 11.5;
      shaftOffsetRef.current = (shaftOffsetRef.current + speed * dt) % 1.2;
      shaftGroupRef.current.position.y = shaftOffsetRef.current;
    } else if (shaftGroupRef.current) {
      shaftGroupRef.current.position.y = THREE.MathUtils.lerp(
        shaftGroupRef.current.position.y,
        0,
        Math.min(1, dt * 4),
      );
    }
  });

  const penthouseOpen = isPenthouseUnlocked(building, save);
  const allFloors = useMemo(
    () => [
      ...building.floors.map((f) => {
        const prog = getFloorProgress(f, building, save);
        return {
          floor: f.floor,
          unlocked: prog.isUnlocked,
          cleared: prog.guardianCleared,
          isPenthouse: false,
        };
      }),
      {
        floor: building.exam_floor.floor,
        unlocked: penthouseOpen,
        cleared: false,
        isPenthouse: true,
      },
    ],
    [building, penthouseOpen, save],
  );

  const callColor = doorsOpen ? '#10b981' : callHovered || highlighted ? '#38bdf8' : theme.accent;

  return (
    <group position={[station.x, 0, station.z]}>
      {/* === EXTERIOR VAULT FRAME (faces -Z into corridor) === */}
      {/* Solid upper header filling split south wall from DOOR_HEIGHT up to WALL_HEIGHT */}
      <mesh position={[0, (DOOR_HEIGHT + WALL_HEIGHT) / 2, 0.14]}>
        <boxGeometry args={[DOOR_WIDTH + 0.65, WALL_HEIGHT - DOOR_HEIGHT + 0.08, 0.44]} />
        <meshStandardMaterial color="#0b1120" roughness={0.4} metalness={0.82} />
      </mesh>
      {/* Left & right monumental vault pilasters */}
      {[-halfDoor - 0.18, halfDoor + 0.18].map((px) => (
        <group key={px} position={[px, 0, -0.02]}>
          <mesh position={[0, WALL_HEIGHT / 2, 0]}>
            <boxGeometry args={[0.36, WALL_HEIGHT, 0.5]} />
            <meshStandardMaterial color="#0b1120" roughness={0.38} metalness={0.82} />
          </mesh>
          <mesh position={[0, DOOR_HEIGHT / 2, -0.26]}>
            <boxGeometry args={[0.07, DOOR_HEIGHT + 0.1, 0.06]} />
            <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
          </mesh>
        </group>
      ))}
      {/* Brass arch crown & exterior digital readout */}
      <mesh position={[0, DOOR_HEIGHT + 0.1, -0.24]}>
        <boxGeometry args={[DOOR_WIDTH + 0.85, 0.1, 0.16]} />
        <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
      </mesh>
      <mesh position={[0, DOOR_HEIGHT + 0.42, -0.26]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.55, 0.52]} />
        <meshStandardMaterial
          map={readoutTex}
          color="#020617"
          emissiveMap={readoutTex}
          emissive="#ffffff"
          emissiveIntensity={0.96}
          roughness={0.92}
          metalness={0}
        />
      </mesh>

      {/* Physical EXTERIOR CALL BUTTON console (right jamb facing -Z corridor) */}
      <group
        position={[halfDoor + 0.58, 1.32, -0.14]}
        userData={{cqPress: onToggleDoors}}
        onPointerOver={(e) => {
          e.stopPropagation();
          setCallHovered(true);
          onHoverChange?.(station);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setCallHovered(false);
          onHoverChange?.(null);
          document.body.style.cursor = 'auto';
        }}
        onClick={(e) => {
          e.stopPropagation();
          onToggleDoors();
        }}
      >
        <mesh>
          <boxGeometry args={[0.38, 0.82, 0.16]} />
          <meshStandardMaterial color="#0b1120" roughness={0.35} metalness={0.85} />
        </mesh>
        <mesh position={[0, 0.43, 0]}>
          <boxGeometry args={[0.42, 0.05, 0.18]} />
          <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
        </mesh>
        {/* Glowing tactile call button */}
        <mesh position={[0, 0.04, -0.1]}>
          <boxGeometry args={[0.2, 0.2, 0.05]} />
          <meshStandardMaterial
            color={callColor}
            emissive={callColor}
            emissiveIntensity={callHovered || highlighted ? 1.7 : 1.1}
          />
        </mesh>
        <mesh position={[0, 0.28, -0.09]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[0.32, 0.1]} />
          <meshStandardMaterial
            map={callLabelTex}
            color="#020617"
            emissiveMap={callLabelTex}
            emissive="#ffffff"
            emissiveIntensity={0.95}
            roughness={0.92}
            metalness={0}
          />
        </mesh>
        <mesh position={[0, -0.22, -0.1]}>
          <boxGeometry args={[0.16, 0.08, 0.04]} />
          <meshStandardMaterial
            color={doorsOpen ? '#10b981' : '#f59e0b'}
            emissive={doorsOpen ? '#10b981' : '#f59e0b'}
            emissiveIntensity={1.1}
          />
        </mesh>
        {/* Padded invisible hitbox */}
        <mesh position={[0, 0, -0.14]}>
          <boxGeometry args={[0.56, 1.0, 0.24]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>

      {/* === TWIN ANIMATED SLIDING BRUSHED-TITANIUM DOORS === */}
      <mesh
        ref={leftDoorRef}
        position={[-halfDoor / 2, DOOR_HEIGHT / 2, 0.04]}
        userData={{cqPress: onToggleDoors}}
        onClick={(e) => {
          e.stopPropagation();
          onToggleDoors();
        }}
      >
        <boxGeometry args={[halfDoor + 0.02, DOOR_HEIGHT - 0.02, 0.12]} />
        <meshStandardMaterial color="#1f2d45" roughness={0.26} metalness={0.88} />
      </mesh>
      <mesh
        ref={rightDoorRef}
        position={[halfDoor / 2, DOOR_HEIGHT / 2, 0.04]}
        userData={{cqPress: onToggleDoors}}
        onClick={(e) => {
          e.stopPropagation();
          onToggleDoors();
        }}
      >
        <boxGeometry args={[halfDoor + 0.02, DOOR_HEIGHT - 0.02, 0.12]} />
        <meshStandardMaterial color="#1f2d45" roughness={0.26} metalness={0.88} />
      </mesh>

      {/* === REAL WALK-IN 3D CABIN INTERIOR (z = 0..cabinDepth behind door!) === */}
      {/* Rich dark terrazzo cabin floor + brass threshold */}
      <mesh position={[0, 0.02, cabinDepth / 2]}>
        <boxGeometry args={[cabinHalfW * 2, 0.04, cabinDepth]} />
        <meshStandardMaterial color="#090f1d" roughness={0.56} metalness={0.28} />
      </mesh>
      <mesh position={[0, 0.042, 0.06]}>
        <boxGeometry args={[DOOR_WIDTH + 0.1, 0.02, 0.18]} />
        <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
      </mesh>

      {/* Side cabin walls (brushed obsidian + brass horizontal handrails kept clear of keypad) */}
      {[-cabinHalfW, cabinHalfW].map((wx) => (
        <group key={wx} position={[wx, 0, cabinDepth / 2]}>
          <mesh position={[0, cabinH / 2, 0]}>
            <boxGeometry args={[0.12, cabinH, cabinDepth + 0.12]} />
            <meshStandardMaterial color="#0d1626" roughness={0.56} metalness={0.58} />
          </mesh>
          {/* Brass horizontal handrail (kept clear behind keypad on East wall!) */}
          <mesh
            position={[
              wx < 0 ? 0.11 : -0.11,
              0.86,
              wx < 0 ? 0 : 0.92,
            ]}
          >
            <boxGeometry args={[0.05, 0.055, wx < 0 ? cabinDepth - 0.5 : 1.05]} />
            <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
          </mesh>
          {/* Glowing vertical accent seam */}
          <mesh position={[wx < 0 ? 0.08 : -0.08, cabinH / 2, -cabinDepth / 2 + 0.45]}>
            <boxGeometry args={[0.03, cabinH - 0.6, 0.05]} />
            <meshStandardMaterial color={theme.accent} emissive={theme.accent} emissiveIntensity={1.1} />
          </mesh>
        </group>
      ))}

      {/* Ceiling & warm recessed skylight panel inside cabin */}
      <mesh position={[0, cabinH, cabinDepth / 2]}>
        <boxGeometry args={[cabinHalfW * 2 + 0.2, 0.14, cabinDepth + 0.2]} />
        <meshStandardMaterial color="#0b1120" roughness={0.45} metalness={0.72} />
      </mesh>
      <mesh position={[0, cabinH - 0.09, cabinDepth / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.5, 2.1]} />
        <meshStandardMaterial
          color="#e2e8f0"
          emissive="#bae6fd"
          emissiveIntensity={0.62}
          roughness={0.38}
        />
      </mesh>
      <pointLight
        position={[0, 3.0, cabinDepth / 2]}
        intensity={5.5}
        distance={7.5}
        decay={1.6}
        color="#e2e8f0"
      />

      {/* Interior digital readout above doorway (visible while standing inside cabin facing -Z!) */}
      <mesh position={[0, DOOR_HEIGHT + 0.36, 0.2]}>
        <planeGeometry args={[1.55, 0.5]} />
        <meshStandardMaterial
          map={readoutTex}
          color="#020617"
          emissiveMap={readoutTex}
          emissive="#ffffff"
          emissiveIntensity={1.0}
          roughness={0.92}
          metalness={0}
        />
      </mesh>

      {/* Rear Panoramic Observation Glass + Vertical Shaft Guide Rails + Moving Beams! */}
      <mesh position={[0, cabinH / 2, cabinDepth - 0.05]}>
        <planeGeometry args={[cabinHalfW * 2 - 0.2, cabinH - 0.2]} />
        <meshStandardMaterial
          color="#020814"
          roughness={0.12}
          metalness={0.4}
          transparent
          opacity={0.32}
          depthWrite={false}
        />
      </mesh>
      {/* Brushed-metal panoramic glass mullions framing the rear view */}
      {[-1.18, 1.18].map((mx) => (
        <mesh key={mx} position={[mx, cabinH / 2, cabinDepth - 0.02]}>
          <boxGeometry args={[0.07, cabinH - 0.1, 0.08]} />
          <meshStandardMaterial color="#1e293b" roughness={0.34} metalness={0.82} />
        </mesh>
      ))}
      <mesh position={[0, 0.86, cabinDepth - 0.06]}>
        <boxGeometry args={[cabinHalfW * 2 - 0.3, 0.055, 0.05]} />
        <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
      </mesh>
      {/* Shaft dark backing slightly beyond the glass */}
      <mesh position={[0, cabinH / 2, cabinDepth + 0.85]}>
        <boxGeometry args={[cabinHalfW * 2 + 1.0, cabinH + 4, 0.1]} />
        <meshStandardMaterial color="#020610" roughness={0.9} />
      </mesh>
      {/* Twin vertical elevator steel guide rails visible behind rear glass */}
      {[-1.42, 1.42].map((rx) => (
        <mesh key={`rail-${rx}`} position={[rx, cabinH / 2, cabinDepth + 0.56]}>
          <boxGeometry args={[0.09, cabinH + 6, 0.09]} />
          <meshStandardMaterial color="#334155" roughness={0.35} metalness={0.88} />
        </mesh>
      ))}
      {/* Animated glowing horizontal shaft beams rushing past during elevator ride! */}
      <group ref={shaftGroupRef} position={[0, 0, cabinDepth + 0.45]}>
        {[-3, -1.8, -0.6, 0.6, 1.8, 3.0, 4.2, 5.4].map((sy, i) => (
          <mesh key={i} position={[0, sy, 0]}>
            <boxGeometry args={[cabinHalfW * 2 + 0.2, 0.09, 0.09]} />
            <meshStandardMaterial
              color={i % 2 === 0 ? theme.accent : '#f59e0b'}
              emissive={i % 2 === 0 ? theme.accent : '#f59e0b'}
              emissiveIntensity={isRiding ? 1.85 : 0.72}
            />
          </mesh>
        ))}
      </group>

      {/* === REAL PHYSICAL 3D WALL KEYPAD INSIDE CABIN (mounted on EAST wall facing -X toward passenger) === */}
      <group position={[cabinHalfW - 0.09, 1.72, 1.25]} rotation={[0, -Math.PI / 2, 0]}>
        {/* Brushed obsidian & brass control panel backplate */}
        <mesh position={[0, 0, -0.02]}>
          <boxGeometry args={[1.18, 1.48, 0.06]} />
          <meshStandardMaterial color="#070d19" roughness={0.58} metalness={0.45} />
        </mesh>
        <mesh position={[0, 0.76, 0]}>
          <boxGeometry args={[1.22, 0.05, 0.08]} />
          <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
        </mesh>
        <mesh position={[0, -0.76, 0]}>
          <boxGeometry args={[1.22, 0.05, 0.08]} />
          <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
        </mesh>
        {/* Crisp Hebrew header plaque mounted above keypad */}
        <mesh position={[0, 0.98, 0.01]}>
          <planeGeometry args={[1.14, 0.34]} />
          <meshStandardMaterial
            map={keypadHeaderTex}
            color="#020617"
            emissiveMap={keypadHeaderTex}
            emissive="#ffffff"
            emissiveIntensity={0.95}
            roughness={0.92}
            metalness={0}
          />
        </mesh>

        {/* 12 real tactile push buttons arranged 3x4 (00..11) */}
        {allFloors.map((item, idx) => {
          const col = idx % 3; // 0..2
          const row = Math.floor(idx / 3); // 0..3
          const bx = (col - 1) * 0.34;
          const by = 0.46 - row * 0.31;
          return (
            <ElevatorWallButton3D
              key={item.floor}
              position={[bx, by, 0.02]}
              floorNum={item.floor}
              isPenthouse={item.isPenthouse}
              unlocked={item.unlocked}
              isCurrent={currentFloor === item.floor}
              cleared={item.cleared}
              onPress={() => {
                if (!item.unlocked) return;
                if (item.floor === currentFloor) {
                  onToggleDoors();
                } else {
                  onSelectFloor(item.floor);
                }
              }}
            />
          );
        })}
      </group>
    </group>
  );
}
