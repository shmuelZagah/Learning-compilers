import {useEffect, useMemo, useRef, useState} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import type {RouterLevel} from '../../content/types';
import type {StationSpec} from '../layout';
import type {FloorTheme} from '../themes';
import {playCorrectPing, playErrorThud, playPowerUpSurge, playUiTick} from '../soundEffects';
import {
  createRouterMachineState,
  getRouterRulesLinesHe,
  submitRouterChoice,
} from './inWorldEngine';

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
      if (lines.length >= maxLines - 1) break;
    } else {
      line = test;
    }
  }
  const used = lines.join(' ').split(/\s+/).filter(Boolean).length;
  const rest = words.slice(used).join(' ');
  if (rest) {
    let tail = rest;
    while (tail.length > 5 && ctx.measureText(`${tail}…`).width > maxWidth) {
      tail = tail.slice(0, -1);
    }
    lines.push(tail === rest ? tail : `${tail}…`);
  }
  return lines.slice(0, maxLines);
}

function makeCrateTexture(label: string, status: 'idle' | 'ok' | 'err'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = status === 'ok' ? '#064e3b' : status === 'err' ? '#4c0519' : '#0f172a';
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = status === 'ok' ? '#10b981' : status === 'err' ? '#f43f5e' : '#f59e0b';
    ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, 500, 180);

    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = status === 'idle' ? '#fde047' : status === 'ok' ? '#6ee7b7' : '#fda4af';
    ctx.font = '800 22px "Heebo", system-ui, sans-serif';
    ctx.fillText(status === 'ok' ? 'הועבר בהצלחה!' : status === 'err' ? 'נסו תעלה אחרת' : 'ארגז על המסוע', 256, 40);

    ctx.direction = 'ltr';
    ctx.fillStyle = '#ffffff';
    const fontSize = label.length > 26 ? 26 : label.length > 16 ? 34 : 44;
    ctx.font = `800 ${fontSize}px "JetBrains Mono", "Heebo", monospace`;
    const lines = wrapCanvasText(ctx, label, 456, 2);
    if (lines.length === 1) {
      ctx.fillText(lines[0]!, 256, 118);
    } else {
      ctx.fillText(lines[0]!, 256, 98);
      ctx.fillText(lines[1]!, 256, 142);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeChuteTexture(bin: string, idx: number, flash: 'none' | 'ok' | 'err'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 144;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = flash === 'ok' ? '#10b981' : flash === 'err' ? '#e11d48' : '#0f172a';
    ctx.fillRect(0, 0, 256, 144);
    ctx.strokeStyle = flash === 'ok' ? '#6ee7b7' : flash === 'err' ? '#fda4af' : '#38bdf8';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 248, 136);

    ctx.direction = 'ltr';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = flash === 'none' ? '#38bdf8' : '#020617';
    ctx.font = '800 22px "JetBrains Mono", monospace';
    ctx.fillText(`[${idx + 1}]`, 14, 12);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = flash === 'none' ? '#f8fafc' : '#ffffff';
    const fs = bin.length > 10 ? 28 : 34;
    ctx.font = `800 ${fs}px "Heebo", "JetBrains Mono", system-ui, sans-serif`;
    ctx.fillText(bin, 128, 86);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeBoardTexture(options: {
  titleHe: string;
  goalHe: string;
  rules: string[];
  progressText: string;
  mistakes: number;
  feedback: {ok: boolean; textHe: string} | null;
  complete: boolean;
  powered: boolean;
  accentColor: string;
}): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 416;
  const ctx = c.getContext('2d');
  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, 416);
    bg.addColorStop(0, '#050c1a');
    bg.addColorStop(1, options.complete ? '#063326' : '#0c1a30');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 768, 416);

    const border = options.complete ? '#10b981' : options.powered ? '#38bdf8' : '#f59e0b';
    ctx.strokeStyle = border;
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 760, 408);

    // Header bar
    ctx.fillStyle = 'rgba(15,23,42,0.92)';
    ctx.fillRect(8, 8, 752, 62);
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = options.complete ? '#6ee7b7' : '#f8fafc';
    ctx.font = '800 30px "Heebo", system-ui, sans-serif';
    ctx.fillText(options.titleHe, 738, 40);

    ctx.direction = 'rtl';
    ctx.textAlign = 'left';
    ctx.fillStyle = options.complete ? '#6ee7b7' : '#7dd3fc';
    ctx.font = '700 22px "Heebo", system-ui, sans-serif';
    ctx.fillText(
      options.complete
        ? `הושלם ✓ · טעויות: ${options.mistakes}`
        : `${options.progressText} · טעויות: ${options.mistakes}`,
      26,
      40,
    );

    // Goal strip
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#bae6fd';
    ctx.font = '600 20px "IBM Plex Sans Hebrew", "Heebo", system-ui, sans-serif';
    const goalLines = wrapCanvasText(ctx, options.goalHe, 712, 1);
    ctx.fillText(goalLines[0] ?? '', 738, 96);

    // Explicit rules box (no guessing!)
    ctx.fillStyle = 'rgba(245,158,11,0.12)';
    ctx.fillRect(24, 122, 720, 152);
    ctx.strokeStyle = 'rgba(251,191,36,0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 122, 720, 152);

    ctx.fillStyle = '#fde68a';
    ctx.font = '800 18px "Heebo", system-ui, sans-serif';
    ctx.fillText('חוקי סיווג (בלי לנחש):', 722, 146);

    ctx.fillStyle = '#fef3c7';
    ctx.font = '500 16px "IBM Plex Sans Hebrew", "Heebo", system-ui, sans-serif';
    options.rules.slice(0, 4).forEach((line, idx) => {
      const wrapped = wrapCanvasText(ctx, line, 668, 1);
      ctx.fillText(wrapped[0] ?? line, 722, 178 + idx * 24);
    });

    // Live feedback area
    const fb = options.feedback;
    if (fb) {
      ctx.fillStyle = fb.ok ? 'rgba(16,185,129,0.2)' : 'rgba(225,29,72,0.22)';
      ctx.fillRect(24, 290, 720, 100);
      ctx.strokeStyle = fb.ok ? '#10b981' : '#f43f5e';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(24, 290, 720, 100);
      ctx.fillStyle = fb.ok ? '#a7f3d0' : '#fecdd3';
      ctx.font = '700 20px "IBM Plex Sans Hebrew", "Heebo", system-ui, sans-serif';
      const lines = wrapCanvasText(ctx, fb.textHe, 688, 3);
      lines.forEach((ln, i) => ctx.fillText(ln, 724, 314 + i * 26));
    } else {
      ctx.fillStyle = 'rgba(56,189,248,0.12)';
      ctx.fillRect(24, 290, 720, 100);
      ctx.strokeStyle = options.powered ? 'rgba(56,189,248,0.45)' : 'rgba(245,158,11,0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(24, 290, 720, 100);
      ctx.textAlign = 'center';
      ctx.fillStyle = options.powered ? '#e0f2fe' : '#fde68a';
      ctx.font = '700 21px "Heebo", system-ui, sans-serif';
      ctx.fillText(
        options.complete
          ? 'כל הכבוד! הכבל לעמדה הבאה דולק — המשיכו הלאה!'
          : 'לחצו על תעלת המיון הנכונה למטה (או מקשי המספרים 1–5)',
        384,
        340,
      );
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Skyrim-style Playable In-World 3D Conveyor Sorting Machine!
 * Players literally read crates on the belt and press physical 3D chutes right inside the room!
 */
export function InWorldRouter3D({
  station,
  level,
  theme,
  alreadyCleared,
  powered,
  soundEnabled,
  onCompleteLevel,
  onHoverChange,
  anisotropy = 4,
}: {
  station: StationSpec;
  level: RouterLevel;
  theme: FloorTheme;
  alreadyCleared: boolean;
  powered: boolean;
  soundEnabled: boolean;
  onCompleteLevel: (
    levelId: string,
    payload: {stars: 1 | 2 | 3; mistakes: number; timeMs: number; xpReward: number},
  ) => void;
  onHoverChange?: (station: StationSpec | null) => void;
  anisotropy?: number;
}) {
  const [machine, setMachine] = useState(() => createRouterMachineState(level));
  const [flashBin, setFlashBin] = useState<{bin: string; kind: 'ok' | 'err'} | null>(null);
  const [crateStatus, setCrateStatus] = useState<'idle' | 'ok' | 'err'>('idle');
  const [hoveredBin, setHoveredBin] = useState<string | null>(null);

  const crateGroupRef = useRef<THREE.Group>(null);
  const slatRefs = useRef<(THREE.Mesh | null)[]>([]);
  const beltPhaseRef = useRef(0);
  const crateAnimRef = useRef<{shake: number; pop: number}>({shake: 0, pop: 0});
  const rules = useMemo(() => getRouterRulesLinesHe(level.id), [level.id]);

  // Reset if level id changes
  useEffect(() => {
    setMachine(createRouterMachineState(level));
    setFlashBin(null);
    setCrateStatus('idle');
  }, [level]);

  // Clear flash briefly after button press
  useEffect(() => {
    if (!flashBin) return;
    const t = window.setTimeout(() => {
      setFlashBin(null);
      setCrateStatus('idle');
    }, 520);
    return () => window.clearTimeout(t);
  }, [flashBin]);

  const activeItem = machine.items[machine.itemIdx] ?? null;
  const isComplete = machine.complete || (alreadyCleared && machine.routedCount === 0);

  const boardTex = useMemo(
    () =>
      makeBoardTexture({
        titleHe: level.title_he,
        goalHe: level.goal_he,
        rules,
        progressText: `ארגז ${Math.min(machine.itemIdx + 1, machine.items.length)}/${machine.items.length}`,
        mistakes: machine.mistakes,
        feedback: machine.lastFeedback,
        complete: isComplete,
        powered,
        accentColor: theme.accent,
      }),
    [
      isComplete,
      level.goal_he,
      level.title_he,
      machine.itemIdx,
      machine.items.length,
      machine.lastFeedback,
      machine.mistakes,
      powered,
      rules,
      theme.accent,
    ],
  );
  useEffect(() => {
    boardTex.anisotropy = anisotropy;
    return () => boardTex.dispose();
  }, [anisotropy, boardTex]);

  const crateTex = useMemo(
    () =>
      makeCrateTexture(
        activeItem ? activeItem.label : '✓ המכונה הושלמה!',
        isComplete ? 'ok' : crateStatus,
      ),
    [activeItem, crateStatus, isComplete],
  );
  useEffect(() => {
    crateTex.anisotropy = anisotropy;
    return () => crateTex.dispose();
  }, [anisotropy, crateTex]);

  const chuteTextures = useMemo(
    () =>
      level.bins.map((bin, idx) =>
        makeChuteTexture(bin, idx, flashBin?.bin === bin ? flashBin.kind : 'none'),
      ),
    [flashBin, level.bins],
  );
  useEffect(
    () => () => {
      chuteTextures.forEach((t) => t.dispose());
    },
    [chuteTextures],
  );

  const binCount = level.bins.length;
  const deckW = Math.max(2.9, binCount * 0.68 + 0.36);

  // Subtle physical belt slats & crate bob/shake animation (direct ref mutation, zero re-renders)
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    beltPhaseRef.current = (beltPhaseRef.current + dt * 0.45) % 0.48;
    const halfSpan = Math.max(0.8, deckW / 2 - 0.2);
    slatRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const base = -1.2 + idx * 0.48;
      const px = base + beltPhaseRef.current;
      mesh.position.x = px > halfSpan ? px - 2.88 : px;
      mesh.visible = Math.abs(mesh.position.x) <= halfSpan;
    });
    if (crateGroupRef.current) {
      const anim = crateAnimRef.current;
      anim.shake = Math.max(0, anim.shake - dt * 4);
      anim.pop = Math.max(0, anim.pop - dt * 3.5);
      const sx = anim.shake > 0 ? Math.sin(state.clock.elapsedTime * 48) * 0.09 * anim.shake : 0;
      const by = 0.02 * Math.sin(state.clock.elapsedTime * 2.6) + anim.pop * 0.14;
      crateGroupRef.current.position.set(sx, 1.07 + by, 0.56);
    }
  });

  const handlePressChute = (bin: string) => {
    if (machine.complete) return;
    playUiTick(soundEnabled);
    const outcome = submitRouterChoice(machine, level.difficulty, bin);
    setMachine(outcome.nextState);
    if (outcome.ok) {
      setFlashBin({bin, kind: 'ok'});
      setCrateStatus('ok');
      crateAnimRef.current.pop = 1;
      if (outcome.justCompleted && outcome.stars && outcome.xpReward !== undefined) {
        playPowerUpSurge(soundEnabled);
        onCompleteLevel(level.id, {
          stars: outcome.stars,
          mistakes: outcome.nextState.mistakes,
          timeMs: outcome.timeMs ?? 0,
          xpReward: outcome.xpReward,
        });
      } else {
        playCorrectPing(soundEnabled);
      }
    } else {
      setFlashBin({bin, kind: 'err'});
      setCrateStatus('err');
      crateAnimRef.current.shake = 1;
      playErrorThud(soundEnabled);
    }
  };

  const handleReplay = () => {
    playUiTick(soundEnabled);
    setMachine(createRouterMachineState(level));
    setFlashBin(null);
    setCrateStatus('idle');
  };

  const btnW = Math.min(0.66, (deckW - 0.32 - (binCount - 1) * 0.08) / binCount);
  const totalBtnsW = binCount * btnW + (binCount - 1) * 0.08;
  const statusColor = isComplete ? '#10b981' : powered ? '#38bdf8' : '#f59e0b';

  return (
    <group
      position={[station.x, 0, station.z]}
      rotation={[0, station.rotationY, 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHoverChange?.(station);
      }}
      onPointerOut={() => onHoverChange?.(null)}
    >
      {/* Floor power base plinth */}
      <mesh position={[0, 0.02, 0.3]}>
        <boxGeometry args={[deckW + 0.45, 0.04, 2.02]} />
        <meshStandardMaterial color="#0b1120" roughness={0.5} metalness={0.62} />
      </mesh>
      <mesh position={[0, 0.042, 0.3]}>
        <boxGeometry args={[deckW + 0.25, 0.015, 1.85]} />
        <meshStandardMaterial
          color={statusColor}
          emissive={statusColor}
          emissiveIntensity={isComplete ? 0.72 : powered ? 0.42 : 0.18}
          roughness={0.4}
        />
      </mesh>

      {/* Wall support legs */}
      <mesh position={[-deckW / 2 + 0.28, 1.18, -0.45]}>
        <boxGeometry args={[0.16, 2.36, 0.18]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.78} />
      </mesh>
      <mesh position={[deckW / 2 - 0.28, 1.18, -0.45]}>
        <boxGeometry args={[0.16, 2.36, 0.18]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.78} />
      </mesh>

      {/* Large Wall Display Frame + brass rim trim */}
      <mesh position={[0, 2.15, -0.34]}>
        <boxGeometry args={[deckW + 0.22, 1.9, 0.16]} />
        <meshStandardMaterial color="#0b1120" roughness={0.34} metalness={0.8} />
      </mesh>
      <mesh position={[0, 3.12, -0.26]}>
        <boxGeometry args={[deckW + 0.24, 0.06, 0.08]} />
        <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
      </mesh>
      <mesh position={[0, 1.2, -0.26]}>
        <boxGeometry args={[deckW + 0.24, 0.06, 0.08]} />
        <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
      </mesh>
      <mesh position={[0, 3.21, -0.28]}>
        <boxGeometry args={[deckW - 0.2, 0.07, 0.09]} />
        <meshStandardMaterial color={statusColor} emissive={statusColor} emissiveIntensity={1.1} />
      </mesh>
      <mesh position={[0, 2.15, -0.25]}>
        <planeGeometry args={[deckW, 1.66]} />
        <meshStandardMaterial
          color="#020617"
          emissiveMap={boardTex}
          emissive="#ffffff"
          emissiveIntensity={0.98}
          roughness={0.88}
        />
      </mesh>

      {/* Industrial Conveyor Deck + side glowing guardrails & brass intake/output hoppers */}
      <mesh position={[0, 0.72, 0.56]}>
        <boxGeometry args={[deckW, 0.22, 0.72]} />
        <meshStandardMaterial color="#131e33" roughness={0.42} metalness={0.78} />
      </mesh>
      <mesh position={[0, 0.85, 0.23]}>
        <boxGeometry args={[deckW, 0.05, 0.04]} />
        <meshStandardMaterial color={statusColor} emissive={statusColor} emissiveIntensity={0.85} />
      </mesh>
      <mesh position={[0, 0.85, 0.89]}>
        <boxGeometry args={[deckW, 0.05, 0.04]} />
        <meshStandardMaterial color="#c9963e" roughness={0.25} metalness={0.9} />
      </mesh>
      {/* Left & right mini intake/output gantry pylons */}
      {[-deckW / 2 + 0.14, deckW / 2 - 0.14].map((hx) => (
        <group key={hx} position={[hx, 0, 0.56]}>
          <mesh position={[0, 0.96, 0]}>
            <boxGeometry args={[0.2, 0.42, 0.74]} />
            <meshStandardMaterial color="#0f172a" roughness={0.38} metalness={0.82} />
          </mesh>
          <mesh position={[0, 1.18, 0]}>
            <boxGeometry args={[0.24, 0.05, 0.78]} />
            <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.9} />
          </mesh>
        </group>
      ))}
      {/* Overhead crate scanner laser bar */}
      <mesh position={[0, 1.46, 0.56]}>
        <boxGeometry args={[1.64, 0.04, 0.08]} />
        <meshStandardMaterial
          color={statusColor}
          emissive={statusColor}
          emissiveIntensity={1.2}
          roughness={0.2}
        />
      </mesh>
      <mesh position={[-0.82, 1.16, 0.26]}>
        <boxGeometry args={[0.05, 0.64, 0.05]} />
        <meshStandardMaterial color="#c9963e" roughness={0.25} metalness={0.9} />
      </mesh>
      <mesh position={[0.82, 1.16, 0.26]}>
        <boxGeometry args={[0.05, 0.64, 0.05]} />
        <meshStandardMaterial color="#c9963e" roughness={0.25} metalness={0.9} />
      </mesh>
      {/* Moving conveyor slats */}
      {[0, 1, 2, 3, 4, 5].map((idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            slatRefs.current[idx] = el;
          }}
          position={[-1.2 + idx * 0.48, 0.84, 0.56]}
        >
          <boxGeometry args={[0.1, 0.025, 0.62]} />
          <meshStandardMaterial color="#475569" roughness={0.55} metalness={0.5} />
        </mesh>
      ))}
      {/* Deck support legs */}
      <mesh position={[-deckW / 2 + 0.22, 0.34, 0.56]}>
        <boxGeometry args={[0.16, 0.68, 0.54]} />
        <meshStandardMaterial color="#0b1120" roughness={0.42} metalness={0.78} />
      </mesh>
      <mesh position={[deckW / 2 - 0.22, 0.34, 0.56]}>
        <boxGeometry args={[0.16, 0.68, 0.54]} />
        <meshStandardMaterial color="#0b1120" roughness={0.42} metalness={0.78} />
      </mesh>

      {/* Active Data Crate sitting physically on the Conveyor Belt */}
      <group ref={crateGroupRef} position={[0, 1.07, 0.56]}>
        <mesh>
          <boxGeometry args={[1.42, 0.44, 0.42]} />
          <meshStandardMaterial
            color={isComplete ? '#065f46' : crateStatus === 'err' ? '#881337' : '#1e293b'}
            roughness={0.34}
            metalness={0.45}
          />
        </mesh>
        {/* Front crate screen face */}
        <mesh position={[0, 0, 0.215]}>
          <planeGeometry args={[1.36, 0.4]} />
          <meshStandardMaterial
            map={crateTex}
            emissiveMap={crateTex}
            emissive="#ffffff"
            emissiveIntensity={0.78}
            roughness={0.5}
          />
        </mesh>
      </group>

      {/* Physical 3D Chute Buttons tilted toward the player */}
      <group position={[0, 0.72, 1.08]} rotation={[0.72, 0, 0]}>
        <mesh position={[0, -0.05, 0]}>
          <boxGeometry args={[deckW, 0.08, 0.46]} />
          <meshStandardMaterial color="#0f172a" roughness={0.38} metalness={0.78} />
        </mesh>
        {level.bins.map((bin, idx) => {
          const bx = -totalBtnsW / 2 + btnW / 2 + idx * (btnW + 0.08);
          const isHov = hoveredBin === bin;
          const isFlash = flashBin?.bin === bin;
          return (
            <group
              key={bin}
              position={[bx, isFlash ? 0.005 : 0.04, 0]}
              userData={{cqPress: () => handlePressChute(bin)}}
              onPointerOver={(e) => {
                e.stopPropagation();
                setHoveredBin(bin);
                document.body.style.cursor = 'pointer';
              }}
              onPointerOut={() => {
                setHoveredBin(null);
                document.body.style.cursor = 'auto';
              }}
              onClick={(e) => {
                e.stopPropagation();
                handlePressChute(bin);
              }}
            >
              <mesh>
                <boxGeometry args={[btnW, 0.095, 0.38]} />
                <meshStandardMaterial
                  map={chuteTextures[idx]}
                  emissiveMap={chuteTextures[idx]}
                  emissive={isHov ? '#ffffff' : isFlash ? '#ffffff' : '#38bdf8'}
                  emissiveIntensity={isHov ? 1.2 : isFlash ? 1.3 : 0.78}
                  roughness={0.28}
                  metalness={0.18}
                />
              </mesh>
              <mesh position={[0, 0.04, 0]}>
                <boxGeometry args={[btnW + 0.07, 0.18, 0.48]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* Replay trigger seated neatly on the right console rim when completed */}
      {isComplete && (
        <group
          position={[deckW / 2 - 0.34, 0.92, 0.56]}
          userData={{cqPress: handleReplay}}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
          onClick={(e) => {
            e.stopPropagation();
            handleReplay();
          }}
        >
          <mesh>
            <boxGeometry args={[0.36, 0.14, 0.22]} />
            <meshStandardMaterial color="#0f172a" roughness={0.35} metalness={0.78} />
          </mesh>
          <mesh position={[0, 0.08, 0]}>
            <boxGeometry args={[0.28, 0.04, 0.14]} />
            <meshStandardMaterial
              color="#38bdf8"
              emissive="#38bdf8"
              emissiveIntensity={0.65}
              roughness={0.25}
            />
          </mesh>
        </group>
      )}
    </group>
  );
}
