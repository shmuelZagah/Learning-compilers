import {useEffect, useMemo, useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import type {RoomDoorSpec, SignSpec, StationSpec} from '../layout';
import {createInteractiveScreenTexture, createSignTexture} from '../textures';
import type {FloorTheme} from '../themes';

const OK_GREEN = '#10b981';
const LOCK_SLATE = '#64748b';
const WARN_AMBER = '#f59e0b';
const CYAN_ACTIVE = '#38bdf8';

export interface InteractiveHandlers {
  onHover?: (station: StationSpec | null) => void;
  onClick?: (station: StationSpec) => void;
}

function useInteractivePointer(station: StationSpec, handlers?: InteractiveHandlers) {
  return {
    userData: {
      cqPress: () => handlers?.onClick?.(station),
    },
    onPointerOver: (e: {stopPropagation: () => void}) => {
      e.stopPropagation();
      handlers?.onHover?.(station);
    },
    onPointerOut: () => {
      handlers?.onHover?.(null);
    },
    onClick: (e: {stopPropagation: () => void}) => {
      e.stopPropagation();
      handlers?.onClick?.(station);
    },
  };
}

export function FloorSignBoard({
  sign,
  theme,
  anisotropy,
}: {
  sign: SignSpec;
  theme: FloorTheme;
  anisotropy: number;
}) {
  const texture = useMemo(
    () =>
      createSignTexture({
        titleHe: sign.titleHe,
        subtitleHe: sign.subtitleHe,
        badgeEn: sign.badgeEn,
        bgColor: theme.signBg,
        textColor: theme.signText,
        accentColor: theme.accent,
        anisotropy,
      }),
    [sign.titleHe, sign.subtitleHe, sign.badgeEn, theme.signBg, theme.signText, theme.accent, anisotropy],
  );

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  return (
    <group position={[sign.x, sign.y, sign.z]} rotation={[0, sign.rotationY, 0]}>
      <mesh position={[0, 0, -0.04]}>
        <boxGeometry args={[sign.width + 0.18, sign.height + 0.16, 0.08]} />
        <meshStandardMaterial color="#0b1120" roughness={0.42} metalness={0.78} />
      </mesh>
      <mesh position={[0, sign.height / 2 + 0.09, -0.01]}>
        <boxGeometry args={[sign.width + 0.22, 0.045, 0.1]} />
        <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
      </mesh>
      <mesh position={[0, 0, 0.01]}>
        <planeGeometry args={[sign.width, sign.height]} />
        <meshStandardMaterial
          map={texture}
          color="#020617"
          roughness={0.95}
          metalness={0}
          emissiveMap={texture}
          emissive="#ffffff"
          emissiveIntensity={0.95}
        />
      </mesh>
    </group>
  );
}

/**
 * Wall-mounted giant Cinema Video Screen replacing the old blocky terminal desk.
 * Click directly on the screen to launch the narrated lesson video!
 */
export function LectureTerminalModel({
  station,
  theme,
  complete,
  highlighted,
  hovered,
  hasAudio,
  progressText,
  progressPct,
  anisotropy = 4,
  handlers,
}: {
  station: StationSpec;
  theme: FloorTheme;
  complete: boolean;
  highlighted: boolean;
  hovered?: boolean;
  hasAudio?: boolean;
  progressText?: string;
  progressPct?: number;
  anisotropy?: number;
  handlers?: InteractiveHandlers;
}) {
  const statusColor = complete ? OK_GREEN : hovered || highlighted ? CYAN_ACTIVE : theme.emissive;
  const beaconRef = useRef<THREE.Mesh>(null);
  const pointer = useInteractivePointer(station, handlers);

  const screenTex = useMemo(
    () =>
      createInteractiveScreenTexture({
        eyebrowHe: hasAudio ? 'מסך הרצאה · שמע עברי שמור' : 'מסך הרצאה אינטראקטיבי',
        titleHe: complete ? 'השיעור הושלם!' : 'סרטון הסבר + קול',
        subtitleHe: progressText ?? station.subtitleHe,
        badgeText: hasAudio ? 'AUDIO READY · CLICK' : 'CLICK TO LEARN',
        accentColor: theme.accent,
        statusColor,
        progressPct: progressPct ?? (complete ? 1 : 0),
        complete,
        ctaHe: complete ? 'לחץ לצפייה חוזרת בסרטון' : 'לחץ על המסך כדי להתחיל ללמוד ▶',
        variant: 'cinema',
        anisotropy,
      }),
    [anisotropy, complete, hasAudio, progressPct, progressText, station.subtitleHe, statusColor, theme.accent],
  );

  useEffect(() => {
    return () => screenTex.dispose();
  }, [screenTex]);

  useFrame((state) => {
    if (!beaconRef.current) return;
    const mat = beaconRef.current.material as THREE.MeshStandardMaterial;
    const pulse = hovered || highlighted ? 1.15 + Math.sin(state.clock.elapsedTime * 5) * 0.35 : 0.45;
    mat.emissiveIntensity = pulse;
  });

  return (
    <group position={[station.x, 0, station.z]} rotation={[0, station.rotationY, 0]} {...pointer}>
      {/* Floor mounting bracket / subtle deck rail (flush on ground, never a big box) */}
      <mesh position={[0, 0.025, -0.15]}>
        <boxGeometry args={[4.4, 0.05, 0.9]} />
        <meshStandardMaterial
          color={statusColor}
          emissive={statusColor}
          emissiveIntensity={hovered || highlighted ? 0.52 : 0.16}
          roughness={0.4}
          metalness={0.3}
        />
      </mesh>
      {/* Twin wall-anchored sleek vertical struts */}
      <mesh position={[-1.85, 1.55, -0.54]}>
        <boxGeometry args={[0.14, 3.1, 0.16]} />
        <meshStandardMaterial color="#1e293b" roughness={0.38} metalness={0.78} />
      </mesh>
      <mesh position={[1.85, 1.55, -0.54]}>
        <boxGeometry args={[0.14, 3.1, 0.16]} />
        <meshStandardMaterial color="#1e293b" roughness={0.38} metalness={0.78} />
      </mesh>
      {/* Giant wall cinema bezel frame */}
      <mesh position={[0, 1.92, -0.36]}>
        <boxGeometry args={[4.68, 2.46, 0.16]} />
        <meshStandardMaterial color="#0f172a" roughness={0.32} metalness={0.78} />
      </mesh>
      {/* Ambient halo strip around screen bezel */}
      <mesh ref={beaconRef} position={[0, 3.18, -0.32]}>
        <boxGeometry args={[4.3, 0.08, 0.09]} />
        <meshStandardMaterial
          color={statusColor}
          emissive={statusColor}
          emissiveIntensity={0.65}
          roughness={0.2}
        />
      </mesh>
      {/* Interactive wall-mounted giant cinema screen */}
      <mesh position={[0, 1.92, -0.27]}>
        <planeGeometry args={[4.4, 2.2]} />
        <meshStandardMaterial
          color="#020617"
          emissiveMap={screenTex}
          emissive="#ffffff"
          emissiveIntensity={hovered ? 1.06 : highlighted ? 0.96 : 0.88}
          roughness={0.88}
          metalness={0.0}
        />
      </mesh>
      {/* Slim touch control bar under the screen */}
      <mesh position={[0, 0.62, -0.26]}>
        <boxGeometry args={[2.8, 0.1, 0.26]} />
        <meshStandardMaterial color="#1e293b" roughness={0.32} metalness={0.72} />
      </mesh>
      <mesh position={[0, 0.68, -0.2]}>
        <boxGeometry args={[1.8, 0.025, 0.06]} />
        <meshStandardMaterial
          color={statusColor}
          emissive={statusColor}
          emissiveIntensity={hovered || highlighted ? 1.25 : 0.6}
        />
      </mesh>
    </group>
  );
}

/**
 * Wall-mounted interactive Task Console displaying the real mechanic name
 * (e.g. "מסוע מיון", "חותך טוקנים", "מילוי טבלאות") and live completion status.
 */
export function TaskBenchModel({
  station,
  theme,
  complete,
  highlighted,
  hovered,
  mechanicLabel,
  anisotropy = 4,
  handlers,
}: {
  station: StationSpec;
  theme: FloorTheme;
  complete: boolean;
  highlighted: boolean;
  hovered?: boolean;
  mechanicLabel?: string;
  anisotropy?: number;
  handlers?: InteractiveHandlers;
}) {
  const statusColor = complete ? OK_GREEN : hovered || highlighted ? CYAN_ACTIVE : theme.accent;
  const barRef = useRef<THREE.Mesh>(null);
  const pointer = useInteractivePointer(station, handlers);

  const screenTex = useMemo(
    () =>
      createInteractiveScreenTexture({
        eyebrowHe: mechanicLabel ?? 'עמדת משימה פעילה',
        titleHe: station.titleHe,
        subtitleHe: complete ? 'המשימה עברה בהצלחה' : 'תרגול אינטראקטיבי בחדר',
        badgeText: station.subtitleHe.split('.').slice(-2).join('.'),
        accentColor: theme.accent,
        statusColor,
        progressPct: complete ? 1 : 0,
        complete,
        ctaHe: complete ? 'לחץ לשחק שוב ולשפר כוכבים' : 'לחץ להפעלת העמדה ▶',
        variant: 'task',
        anisotropy,
      }),
    [anisotropy, complete, mechanicLabel, station.subtitleHe, station.titleHe, statusColor, theme.accent],
  );

  useEffect(() => {
    return () => screenTex.dispose();
  }, [screenTex]);

  useFrame((state) => {
    if (!barRef.current) return;
    const mat = barRef.current.material as THREE.MeshStandardMaterial;
    mat.emissiveIntensity =
      hovered || highlighted ? 1.15 + Math.sin(state.clock.elapsedTime * 5) * 0.3 : 0.45;
  });

  return (
    <group position={[station.x, 0, station.z]} rotation={[0, station.rotationY, 0]} {...pointer}>
      {/* Obsidian grounded plinth + status power border */}
      <mesh position={[0, 0.02, 0.15]}>
        <boxGeometry args={[3.2, 0.04, 1.5]} />
        <meshStandardMaterial color="#0b1120" roughness={0.48} metalness={0.68} />
      </mesh>
      <mesh position={[0, 0.044, 0.15]}>
        <boxGeometry args={[3.0, 0.015, 1.32]} />
        <meshStandardMaterial
          color={statusColor}
          emissive={statusColor}
          emissiveIntensity={hovered || highlighted ? 0.72 : 0.34}
          roughness={0.38}
        />
      </mesh>
      {/* Twin industrial steel support pillars */}
      {[-1.12, 1.12].map((lx) => (
        <mesh key={lx} position={[lx, 1.15, -0.42]}>
          <boxGeometry args={[0.18, 2.3, 0.2]} />
          <meshStandardMaterial color="#131e33" roughness={0.42} metalness={0.8} />
        </mesh>
      ))}
      {/* Expanded Smart-Manufacturing obsidian monitor bezel */}
      <mesh position={[0, 1.88, -0.34]}>
        <boxGeometry args={[2.86, 1.92, 0.16]} />
        <meshStandardMaterial color="#0b1120" roughness={0.34} metalness={0.82} />
      </mesh>
      {/* Brushed brass upper & lower frame rails */}
      <mesh position={[0, 2.86, -0.26]}>
        <boxGeometry args={[2.9, 0.06, 0.08]} />
        <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
      </mesh>
      <mesh position={[0, 0.9, -0.26]}>
        <boxGeometry args={[2.9, 0.06, 0.08]} />
        <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
      </mesh>
      {/* Flanking vertical glowing LED slits */}
      {[-1.36, 1.36].map((sx) => (
        <mesh key={sx} position={[sx, 1.88, -0.25]}>
          <boxGeometry args={[0.04, 1.62, 0.03]} />
          <meshStandardMaterial
            color={statusColor}
            emissive={statusColor}
            emissiveIntensity={hovered || highlighted ? 1.35 : 0.8}
          />
        </mesh>
      ))}
      {/* Overhead status light bar */}
      <mesh ref={barRef} position={[0, 2.95, -0.28]}>
        <boxGeometry args={[2.24, 0.07, 0.09]} />
        <meshStandardMaterial
          color={statusColor}
          emissive={statusColor}
          emissiveIntensity={0.82}
          roughness={0.2}
        />
      </mesh>
      {/* Live interactive OLED task screen (zero washout) */}
      <mesh position={[0, 1.88, -0.25]}>
        <planeGeometry args={[2.56, 1.68]} />
        <meshStandardMaterial
          color="#020617"
          emissiveMap={screenTex}
          emissive="#ffffff"
          emissiveIntensity={hovered ? 1.08 : highlighted ? 0.98 : 0.94}
          roughness={0.92}
          metalness={0.0}
        />
      </mesh>
      {/* Angled robotic control desk & glowing key deck */}
      <group position={[0, 0.72, 0.42]}>
        <mesh position={[-0.95, -0.36, 0]}>
          <boxGeometry args={[0.16, 0.72, 0.46]} />
          <meshStandardMaterial color="#0b1120" roughness={0.44} metalness={0.78} />
        </mesh>
        <mesh position={[0.95, -0.36, 0]}>
          <boxGeometry args={[0.16, 0.72, 0.46]} />
          <meshStandardMaterial color="#0b1120" roughness={0.44} metalness={0.78} />
        </mesh>
        <mesh position={[0, 0.06, 0.1]} rotation={[0.45, 0, 0]}>
          <boxGeometry args={[2.46, 0.1, 0.56]} />
          <meshStandardMaterial color="#131e33" roughness={0.38} metalness={0.8} />
        </mesh>
        {[-0.78, -0.26, 0.26, 0.78].map((kx, i) => (
          <mesh key={kx} position={[kx, 0.15, 0.14]} rotation={[0.45, 0, 0]}>
            <boxGeometry args={[0.38, 0.04, 0.22]} />
            <meshStandardMaterial
              color={i === 1 ? '#f59e0b' : statusColor}
              emissive={i === 1 ? '#f59e0b' : statusColor}
              emissiveIntensity={hovered || highlighted ? 1.15 : 0.65}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/**
 * Wall-mounted Door Security Panel right next to the sliding door.
 */
export function DoorRiddlePanelModel({
  station,
  theme,
  complete,
  highlighted,
  hovered,
  tasksReady,
  riddleText,
  anisotropy = 4,
  handlers,
}: {
  station: StationSpec;
  theme: FloorTheme;
  complete: boolean;
  highlighted: boolean;
  hovered?: boolean;
  tasksReady?: boolean;
  riddleText?: string;
  anisotropy?: number;
  handlers?: InteractiveHandlers;
}) {
  const statusColor = complete ? OK_GREEN : hovered || highlighted ? CYAN_ACTIVE : tasksReady ? WARN_AMBER : '#94a3b8';
  const pointer = useInteractivePointer(station, handlers);

  const screenTex = useMemo(
    () =>
      createInteractiveScreenTexture({
        eyebrowHe: 'מנעול חידת הדלת',
        titleHe: complete ? 'השער נפתח!' : 'לוח חידת הדלת',
        subtitleHe: riddleText ?? station.subtitleHe,
        badgeText: complete ? 'ACCESS GRANTED' : tasksReady ? 'READY TO UNLOCK' : 'TASKS FIRST',
        accentColor: theme.accent,
        statusColor,
        progressPct: complete ? 1 : tasksReady ? 0.55 : 0.15,
        complete,
        locked: !tasksReady && !complete,
        ctaHe: complete ? 'החדר נוקה ✓' : 'לחץ לפתרון חידת הדלת',
        variant: 'door',
        anisotropy,
      }),
    [anisotropy, complete, riddleText, station.subtitleHe, statusColor, tasksReady, theme.accent],
  );

  useEffect(() => {
    return () => screenTex.dispose();
  }, [screenTex]);

  return (
    <group position={[station.x, 0, station.z]} rotation={[0, station.rotationY, 0]} {...pointer}>
      {/* Slim wall rail */}
      <mesh position={[0, 1.0, -0.45]}>
        <boxGeometry args={[0.18, 2.0, 0.12]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.75} />
      </mesh>
      {/* Wall-mounted security screen bezel */}
      <mesh position={[0, 1.56, -0.32]}>
        <boxGeometry args={[1.48, 1.14, 0.1]} />
        <meshStandardMaterial color="#0f172a" roughness={0.34} metalness={0.75} />
      </mesh>
      <mesh position={[0, 1.56, -0.26]}>
        <planeGeometry args={[1.34, 1.0]} />
        <meshStandardMaterial
          color="#020617"
          emissiveMap={screenTex}
          emissive="#ffffff"
          emissiveIntensity={hovered ? 1.05 : highlighted ? 0.94 : 0.86}
          roughness={0.88}
          metalness={0.0}
        />
      </mesh>
      {/* Indicator beacon */}
      <mesh position={[0, 2.22, -0.3]}>
        <boxGeometry args={[1.05, 0.06, 0.08]} />
        <meshStandardMaterial
          color={statusColor}
          emissive={statusColor}
          emissiveIntensity={hovered || highlighted ? 1.25 : 0.6}
        />
      </mesh>
    </group>
  );
}

/**
 * Interactive Workshop Bookshelf & Data Library (fixes the invisible workshop bug in 3D!).
 */
export function WorkshopLibraryModel({
  station,
  theme,
  doneCount,
  totalCount,
  highlighted,
  hovered,
  anisotropy = 4,
  handlers,
}: {
  station: StationSpec;
  theme: FloorTheme;
  doneCount: number;
  totalCount: number;
  highlighted: boolean;
  hovered?: boolean;
  anisotropy?: number;
  handlers?: InteractiveHandlers;
}) {
  const complete = totalCount > 0 && doneCount >= totalCount;
  const statusColor = complete ? OK_GREEN : hovered || highlighted ? CYAN_ACTIVE : '#a78bfa';
  const pointer = useInteractivePointer(station, handlers);

  const screenTex = useMemo(
    () =>
      createInteractiveScreenTexture({
        eyebrowHe: 'תרגול רשות · סדנה',
        titleHe: 'מדף הסדנה',
        subtitleHe: `${doneCount}/${totalCount} אתגרים הושלמו`,
        badgeText: 'WORKSHOP LAB',
        accentColor: '#a78bfa',
        statusColor,
        progressPct: totalCount > 0 ? doneCount / totalCount : 0,
        complete,
        ctaHe: 'לחץ לתרגול נוסף בכל אתגרי החדר',
        variant: 'workshop',
        anisotropy,
      }),
    [anisotropy, complete, doneCount, statusColor, totalCount],
  );

  useEffect(() => {
    return () => screenTex.dispose();
  }, [screenTex]);

  return (
    <group position={[station.x, 0, station.z]} rotation={[0, station.rotationY, 0]} {...pointer}>
      {/* Obsidian archive bay base & brass trim */}
      <mesh position={[0, 0.04, -0.32]}>
        <boxGeometry args={[2.4, 0.08, 0.62]} />
        <meshStandardMaterial color="#0b1120" roughness={0.48} metalness={0.72} />
      </mesh>
      <mesh position={[0, 1.18, -0.36]}>
        <boxGeometry args={[2.22, 2.34, 0.34]} />
        <meshStandardMaterial color="#101a2e" roughness={0.44} metalness={0.78} />
      </mesh>
      <mesh position={[0, 2.37, -0.24]}>
        <boxGeometry args={[2.32, 0.06, 0.42]} />
        <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
      </mesh>
      {/* Side vertical light slits */}
      {[-1.06, 1.06].map((sx) => (
        <mesh key={sx} position={[sx, 1.18, -0.18]}>
          <boxGeometry args={[0.04, 2.1, 0.04]} />
          <meshStandardMaterial
            color={statusColor}
            emissive={statusColor}
            emissiveIntensity={hovered || highlighted ? 1.25 : 0.72}
          />
        </mesh>
      ))}
      {/* Glowing data cartridge books on side bays */}
      {[-0.82, -0.62, 0.62, 0.82].map((bx, i) => (
        <mesh key={bx} position={[bx, 0.64, -0.17]}>
          <boxGeometry args={[0.14, 0.68, 0.22]} />
          <meshStandardMaterial
            color={i % 2 === 0 ? theme.accent : '#a78bfa'}
            emissive={i % 2 === 0 ? theme.accent : '#a78bfa'}
            emissiveIntensity={hovered ? 0.82 : 0.36}
            roughness={0.3}
          />
        </mesh>
      ))}
      {/* Center embedded OLED interactive display */}
      <mesh position={[0, 1.56, -0.16]}>
        <planeGeometry args={[1.64, 1.18]} />
        <meshStandardMaterial
          color="#020617"
          emissiveMap={screenTex}
          emissive="#ffffff"
          emissiveIntensity={hovered ? 1.08 : highlighted ? 0.96 : 0.92}
          roughness={0.92}
          metalness={0.0}
        />
      </mesh>
    </group>
  );
}

/**
 * Reactive Glowing Energy Conduit linking completed stations -> next active target -> door.
 * When `active` is true, pulses smoothly with bright emerald energy!
 */
export function ReactiveConduitPath({
  points,
  active,
  reducedMotion,
}: {
  points: [number, number, number][];
  active: boolean;
  reducedMotion: boolean;
}) {
  const matRef = useRef<THREE.MeshStandardMaterial>(null);

  const pointsKey = points.map(([x, y, z]) => `${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`).join('|');

  const geometry = useMemo(() => {
    const vectors = points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const curve = new THREE.CatmullRomCurve3(vectors, false, 'catmullrom', 0.12);
    return new THREE.TubeGeometry(curve, Math.max(12, points.length * 8), active ? 0.045 : 0.032, 8, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pointsKey, active]);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  useFrame((state) => {
    if (!matRef.current) return;
    if (!active) {
      matRef.current.emissiveIntensity = 0.08;
      return;
    }
    matRef.current.emissiveIntensity = reducedMotion
      ? 0.9
      : 0.78 + Math.sin(state.clock.elapsedTime * 4.5) * 0.35;
  });

  const color = active ? OK_GREEN : '#334155';
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial
        ref={matRef}
        color={color}
        emissive={color}
        emissiveIntensity={active ? 0.9 : 0.08}
        roughness={0.28}
        metalness={0.5}
      />
    </mesh>
  );
}

export function FramedRoomDoor({
  door,
  theme,
  unlocked,
  cleared,
  reducedMotion,
}: {
  door: RoomDoorSpec;
  theme: FloorTheme;
  unlocked: boolean;
  cleared: boolean;
  reducedMotion: boolean;
}) {
  const leafRef = useRef<THREE.Mesh>(null);
  const openProgress = useRef(unlocked ? 1 : 0);
  const statusColor = cleared ? theme.doorCleared : unlocked ? theme.doorUnlocked : theme.doorLocked;

  useFrame((_, delta) => {
    const target = unlocked ? 1 : 0;
    if (reducedMotion) {
      openProgress.current = target;
    } else {
      openProgress.current += (target - openProgress.current) * Math.min(1, delta * 3.8);
    }
    if (leafRef.current) {
      leafRef.current.position.y = door.height / 2 + openProgress.current * (door.height - 0.18);
    }
  });

  return (
    <group position={[door.centerX, 0, door.centerZ]}>
      <mesh position={[0, door.height / 2, -door.width / 2 - 0.1]}>
        <boxGeometry args={[0.48, door.height + 0.16, 0.24]} />
        <meshStandardMaterial color="#0b1120" roughness={0.36} metalness={0.82} />
      </mesh>
      <mesh position={[0, door.height / 2, door.width / 2 + 0.1]}>
        <boxGeometry args={[0.48, door.height + 0.16, 0.24]} />
        <meshStandardMaterial color="#0b1120" roughness={0.36} metalness={0.82} />
      </mesh>
      <mesh position={[0, door.height + 0.1, 0]}>
        <boxGeometry args={[0.52, 0.24, door.width + 0.48]} />
        <meshStandardMaterial color="#0b1120" roughness={0.36} metalness={0.82} />
      </mesh>
      {/* Brushed brass arch crown & inner sill accent */}
      <mesh position={[0, door.height + 0.24, 0]}>
        <boxGeometry args={[0.54, 0.06, door.width + 0.54]} />
        <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
      </mesh>
      {/* Vertical glowing status strips facing into both room & corridor */}
      {[-door.width / 2 - 0.02, door.width / 2 + 0.02].map((jz) => (
        <mesh key={jz} position={[door.side === 1 ? -0.25 : 0.25, door.height * 0.5, jz]}>
          <boxGeometry args={[0.04, door.height - 0.3, 0.045]} />
          <meshStandardMaterial
            color={statusColor}
            emissive={statusColor}
            emissiveIntensity={unlocked ? 1.25 : 0.55}
          />
        </mesh>
      ))}
      <mesh position={[door.side === 1 ? -0.27 : 0.27, door.height + 0.1, 0]}>
        <boxGeometry args={[0.04, 0.08, door.width - 0.1]} />
        <meshStandardMaterial
          color={statusColor}
          emissive={statusColor}
          emissiveIntensity={unlocked ? 1.35 : 0.65}
        />
      </mesh>
      <mesh position={[door.side === 1 ? 0.27 : -0.27, door.height + 0.1, 0]}>
        <boxGeometry args={[0.04, 0.08, door.width - 0.1]} />
        <meshStandardMaterial
          color={statusColor}
          emissive={statusColor}
          emissiveIntensity={unlocked ? 1.35 : 0.65}
        />
      </mesh>
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[0.5, 0.04, door.width]} />
        <meshStandardMaterial color="#c9963e" roughness={0.34} metalness={0.82} />
      </mesh>
      <mesh ref={leafRef} position={[0, door.height / 2, 0]}>
        <boxGeometry args={[0.14, door.height - 0.04, door.width - 0.04]} />
        <meshStandardMaterial
          color={cleared ? '#065f46' : unlocked ? theme.wallTrim : '#334155'}
          roughness={0.38}
          metalness={0.62}
        />
      </mesh>
    </group>
  );
}

export function ElevatorBayModel({
  station,
  theme,
  highlighted,
  hovered,
  handlers,
}: {
  station: StationSpec;
  theme: FloorTheme;
  highlighted: boolean;
  hovered?: boolean;
  handlers?: InteractiveHandlers;
}) {
  const pointer = useInteractivePointer(station, handlers);
  const accent = hovered || highlighted ? CYAN_ACTIVE : theme.accent;
  return (
    <group position={[station.x, 0, station.z + 0.68]} rotation={[0, station.rotationY, 0]} {...pointer}>
      {/* Heavy obsidian vault pilasters */}
      <mesh position={[-1.48, 1.68, 0]}>
        <boxGeometry args={[0.42, 3.36, 0.54]} />
        <meshStandardMaterial color="#0b1120" roughness={0.38} metalness={0.82} />
      </mesh>
      <mesh position={[1.48, 1.68, 0]}>
        <boxGeometry args={[0.42, 3.36, 0.54]} />
        <meshStandardMaterial color="#0b1120" roughness={0.38} metalness={0.82} />
      </mesh>
      {/* Brushed brass flanking vertical rails */}
      {[-1.26, 1.26].map((rx) => (
        <mesh key={rx} position={[rx, 1.62, 0.25]}>
          <boxGeometry args={[0.06, 3.2, 0.08]} />
          <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
        </mesh>
      ))}
      {/* Top vault lintel & glowing floor-indicator crown */}
      <mesh position={[0, 3.16, 0]}>
        <boxGeometry args={[3.44, 0.38, 0.58]} />
        <meshStandardMaterial color="#0b1120" roughness={0.38} metalness={0.82} />
      </mesh>
      <mesh position={[0, 3.38, 0.08]}>
        <boxGeometry args={[3.5, 0.07, 0.62]} />
        <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
      </mesh>
      <mesh position={[0, 3.16, 0.3]}>
        <boxGeometry args={[1.42, 0.12, 0.04]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={hovered || highlighted ? 1.5 : 0.9}
        />
      </mesh>
      {/* Brushed dark titanium sliding elevator doors */}
      <mesh position={[-0.64, 1.48, -0.05]}>
        <boxGeometry args={[1.22, 2.94, 0.14]} />
        <meshStandardMaterial color="#1e293b" roughness={0.28} metalness={0.88} />
      </mesh>
      <mesh position={[0.64, 1.48, -0.05]}>
        <boxGeometry args={[1.22, 2.94, 0.14]} />
        <meshStandardMaterial color="#1e293b" roughness={0.28} metalness={0.88} />
      </mesh>
      {/* Center illuminated vertical seam */}
      <mesh position={[0, 1.48, 0.03]}>
        <boxGeometry args={[0.045, 2.86, 0.03]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={hovered || highlighted ? 1.45 : 0.78}
        />
      </mesh>
      {/* Illuminated side keypad console with brass bezel */}
      <mesh position={[1.92, 1.32, 0.14]}>
        <boxGeometry args={[0.32, 0.76, 0.14]} />
        <meshStandardMaterial color="#0b1120" roughness={0.36} metalness={0.82} />
      </mesh>
      <mesh position={[1.92, 1.71, 0.14]}>
        <boxGeometry args={[0.34, 0.04, 0.16]} />
        <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
      </mesh>
      <mesh position={[1.92, 1.46, 0.22]}>
        <boxGeometry args={[0.14, 0.14, 0.02]} />
        <meshStandardMaterial
          color={theme.emissive}
          emissive={theme.emissive}
          emissiveIntensity={hovered || highlighted ? 1.6 : 0.95}
        />
      </mesh>
      <mesh position={[1.92, 1.24, 0.22]}>
        <boxGeometry args={[0.14, 0.14, 0.02]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#38bdf8"
          emissiveIntensity={hovered || highlighted ? 1.3 : 0.55}
        />
      </mesh>
      {/* Brass threshold apron plate */}
      <mesh position={[0, 0.025, 0.58]}>
        <boxGeometry args={[3.12, 0.05, 0.96]} />
        <meshStandardMaterial
          color="#0f172a"
          roughness={0.44}
          metalness={0.78}
        />
      </mesh>
      <mesh position={[0, 0.052, 0.58]}>
        <boxGeometry args={[2.8, 0.015, 0.78]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={hovered || highlighted ? 0.85 : 0.3}
          roughness={0.35}
        />
      </mesh>
    </group>
  );
}

export function GuardianPortalModel({
  station,
  theme,
  unlocked,
  cleared,
  highlighted,
  hovered,
  handlers,
}: {
  station: StationSpec;
  theme: FloorTheme;
  unlocked: boolean;
  cleared: boolean;
  highlighted: boolean;
  hovered?: boolean;
  handlers?: InteractiveHandlers;
}) {
  const glow = cleared ? OK_GREEN : unlocked ? (hovered ? CYAN_ACTIVE : theme.emissive) : LOCK_SLATE;
  const ringRef = useRef<THREE.Mesh>(null);
  const pointer = useInteractivePointer(station, handlers);

  useFrame((_, delta) => {
    if (!ringRef.current) return;
    ringRef.current.rotation.z += delta * (unlocked ? 0.9 : 0.25);
  });

  return (
    <group position={[station.x, 0, station.z - 0.62]} {...pointer}>
      <mesh position={[-1.48, 1.7, 0]}>
        <boxGeometry args={[0.52, 3.4, 0.62]} />
        <meshStandardMaterial color="#1f2937" roughness={0.36} metalness={0.75} />
      </mesh>
      <mesh position={[1.48, 1.7, 0]}>
        <boxGeometry args={[0.52, 3.4, 0.62]} />
        <meshStandardMaterial color="#1f2937" roughness={0.36} metalness={0.75} />
      </mesh>
      <mesh position={[0, 3.16, 0]}>
        <boxGeometry args={[3.48, 0.48, 0.68]} />
        <meshStandardMaterial color="#1f2937" roughness={0.36} metalness={0.75} />
      </mesh>
      <mesh position={[0, 1.46, 0.08]}>
        <boxGeometry args={[2.46, 2.9, 0.12]} />
        <meshStandardMaterial
          color={cleared ? '#064e3b' : unlocked ? '#0f2744' : '#1e293b'}
          emissive={glow}
          emissiveIntensity={hovered || highlighted ? 0.65 : cleared ? 0.35 : 0.22}
          roughness={0.28}
          metalness={0.65}
          transparent
          opacity={cleared ? 0.35 : 0.9}
        />
      </mesh>
      <mesh ref={ringRef} position={[0, 1.62, 0.22]}>
        <torusGeometry args={[0.62, 0.07, 10, 24]} />
        <meshStandardMaterial
          color={glow}
          emissive={glow}
          emissiveIntensity={hovered || highlighted ? 1.35 : 0.75}
          roughness={0.25}
          metalness={0.6}
        />
      </mesh>
      <mesh position={[0, 0.03, 0.6]}>
        <boxGeometry args={[3.1, 0.06, 0.9]} />
        <meshStandardMaterial
          color={glow}
          emissive={glow}
          emissiveIntensity={hovered || highlighted ? 0.7 : 0.22}
          roughness={0.4}
        />
      </mesh>
    </group>
  );
}

export function ExamWingPedestal({
  station,
  theme,
  unlocked,
  highlighted,
  hovered,
  handlers,
}: {
  station: StationSpec;
  theme: FloorTheme;
  unlocked: boolean;
  highlighted: boolean;
  hovered?: boolean;
  handlers?: InteractiveHandlers;
}) {
  const glow = unlocked ? (hovered ? CYAN_ACTIVE : theme.accent) : LOCK_SLATE;
  const pointer = useInteractivePointer(station, handlers);
  return (
    <group position={[station.x, 0, station.z]} rotation={[0, station.rotationY, 0]} {...pointer}>
      <mesh position={[0, 0.12, 0]}>
        <cylinderGeometry args={[1.05, 1.22, 0.24, 6]} />
        <meshStandardMaterial color="#1f2937" roughness={0.4} metalness={0.72} />
      </mesh>
      <mesh position={[0, 0.72, 0]}>
        <cylinderGeometry args={[0.42, 0.56, 1.0, 6]} />
        <meshStandardMaterial color="#334155" roughness={0.38} metalness={0.78} />
      </mesh>
      <mesh position={[0, 1.32, 0]}>
        <cylinderGeometry args={[0.68, 0.68, 0.12, 6]} />
        <meshStandardMaterial color="#b45309" roughness={0.28} metalness={0.85} />
      </mesh>
      <mesh position={[0, 1.78, 0]}>
        <octahedronGeometry args={[0.3, 0]} />
        <meshStandardMaterial
          color={glow}
          emissive={glow}
          emissiveIntensity={hovered || highlighted ? 1.35 : unlocked ? 0.8 : 0.25}
          roughness={0.18}
          metalness={0.6}
        />
      </mesh>
    </group>
  );
}

export function PenthouseGateModel({
  gate,
  unlocked,
}: {
  gate: {x: number; z: number; width: number; height: number};
  unlocked: boolean;
}) {
  const glow = unlocked ? OK_GREEN : '#b91c1c';
  return (
    <group position={[gate.x, 0, gate.z]}>
      <mesh position={[-gate.width / 2, gate.height / 2, 0]}>
        <boxGeometry args={[0.26, gate.height, 0.45]} />
        <meshStandardMaterial color="#1c1917" roughness={0.35} metalness={0.8} />
      </mesh>
      <mesh position={[gate.width / 2, gate.height / 2, 0]}>
        <boxGeometry args={[0.26, gate.height, 0.45]} />
        <meshStandardMaterial color="#1c1917" roughness={0.35} metalness={0.8} />
      </mesh>
      <mesh position={[0, gate.height + 0.12, 0]}>
        <boxGeometry args={[gate.width + 0.52, 0.24, 0.48]} />
        <meshStandardMaterial color="#1c1917" roughness={0.35} metalness={0.8} />
      </mesh>
      {!unlocked && (
        <>
          <mesh position={[0, gate.height / 2, 0]}>
            <boxGeometry args={[gate.width - 0.12, gate.height - 0.08, 0.08]} />
            <meshStandardMaterial
              color="#7f1d1d"
              emissive="#ef4444"
              emissiveIntensity={0.35}
              transparent
              opacity={0.42}
              roughness={0.2}
              metalness={0.4}
            />
          </mesh>
          <mesh position={[0, gate.height * 0.5, 0.06]}>
            <boxGeometry args={[gate.width - 0.2, 0.12, 0.06]} />
            <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={0.95} />
          </mesh>
        </>
      )}
    </group>
  );
}
