import {useEffect, useMemo, useState} from 'react';
import * as THREE from 'three';
import type {Challenge, Room} from '../../content/types';
import type {StationSpec} from '../layout';
import type {FloorTheme} from '../themes';
import {playDoorUnlockWhoosh, playErrorThud, playUiTick} from '../soundEffects';
import {
  extractChallengePromptHe,
  extractMcqOptions,
  isSingleChoiceRiddle,
} from './inWorldEngine';

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width > maxWidth && cur) {
      lines.push(cur);
      cur = w;
      if (lines.length >= maxLines - 1) break;
    } else {
      cur = t;
    }
  }
  const used = lines.join(' ').split(/\s+/).filter(Boolean).length;
  const tail = words.slice(used).join(' ');
  if (tail) {
    let out = tail;
    while (out.length > 5 && ctx.measureText(`${out}…`).width > maxWidth) {
      out = out.slice(0, -1);
    }
    lines.push(out === tail ? out : `${out}…`);
  }
  return lines.slice(0, maxLines);
}

function makeRiddleScreenTexture(options: {
  titleHe: string;
  bodyHe: string;
  codeSnippet?: string;
  status: 'locked' | 'ready' | 'solved' | 'wrong';
  subHe: string;
}): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 360;
  const ctx = c.getContext('2d');
  if (ctx) {
    const bg =
      options.status === 'solved'
        ? '#052e22'
        : options.status === 'wrong'
          ? '#450a18'
          : options.status === 'ready'
            ? '#0a162a'
            : '#111827';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 640, 360);

    const accent =
      options.status === 'solved'
        ? '#10b981'
        : options.status === 'wrong'
          ? '#f43f5e'
          : options.status === 'ready'
            ? '#f59e0b'
            : '#64748b';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 630, 350);

    ctx.fillStyle = accent;
    ctx.fillRect(5, 5, 630, 52);
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#020617';
    ctx.font = '800 26px "Heebo", system-ui, sans-serif';
    ctx.fillText(options.titleHe, 320, 31);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 22px "IBM Plex Sans Hebrew", "Heebo", system-ui, sans-serif';
    const hasCode = Boolean(options.codeSnippet && options.codeSnippet.trim());
    const lines = wrapLines(ctx, options.bodyHe, 580, hasCode ? 3 : 5);
    const bodyCenterY = hasCode ? 124 : 178;
    const startY = bodyCenterY - ((lines.length - 1) * 29) / 2;
    lines.forEach((ln, i) => ctx.fillText(ln, 320, startY + i * 29));

    if (hasCode) {
      const code = options.codeSnippet!.trim();
      ctx.fillStyle = '#020617';
      ctx.fillRect(36, 186, 568, 86);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.strokeRect(36, 186, 568, 86);

      ctx.direction = 'ltr';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#7dd3fc';
      const codeLines = code.split(/\r?\n/).slice(0, 2);
      ctx.font = '700 26px "JetBrains Mono", ui-monospace, monospace';
      if (codeLines.length === 1) {
        ctx.fillText(codeLines[0]!, 320, 229);
      } else {
        ctx.fillText(codeLines[0]!, 320, 212);
        ctx.fillText(codeLines[1]!, 320, 246);
      }
    }

    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.fillStyle =
      options.status === 'solved' ? '#6ee7b7' : options.status === 'wrong' ? '#fda4af' : '#fde68a';
    ctx.font = '700 20px "Heebo", system-ui, sans-serif';
    ctx.fillText(options.subHe, 320, 318);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeOptionTexture(
  letter: string,
  textHe: string,
  state: 'idle' | 'ok' | 'wrong',
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = state === 'ok' ? '#065f46' : state === 'wrong' ? '#881337' : '#0f172a';
    ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = state === 'ok' ? '#10b981' : state === 'wrong' ? '#f43f5e' : '#f59e0b';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 506, 90);

    // Letter badge on right (RTL)
    ctx.fillStyle = state === 'ok' ? '#10b981' : state === 'wrong' ? '#f43f5e' : '#f59e0b';
    ctx.fillRect(450, 18, 46, 60);
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#020617';
    ctx.font = '800 30px "Heebo", system-ui, sans-serif';
    ctx.fillText(letter, 473, 48);

    const splitMatch = textHe.match(/^([A-Za-z0-9\s\-/()]+),\s*(.+)$/);
    if (splitMatch) {
      ctx.textAlign = 'right';
      ctx.direction = 'ltr';
      ctx.fillStyle = '#fde047';
      ctx.font = '800 20px "JetBrains Mono", "Heebo", monospace';
      ctx.fillText(splitMatch[1]!.trim(), 434, 30);

      ctx.direction = 'rtl';
      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 18px "IBM Plex Sans Hebrew", "Heebo", system-ui, sans-serif';
      const heLines = wrapLines(ctx, splitMatch[2]!.trim(), 418, 1);
      ctx.fillText(heLines[0] ?? '', 434, 64);
    } else {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 21px "IBM Plex Sans Hebrew", "Heebo", system-ui, sans-serif';
      const lines = wrapLines(ctx, textHe, 418, 2);
      if (lines.length === 1) {
        ctx.fillText(lines[0]!, 434, 48);
      } else {
        ctx.fillText(lines[0]!, 434, 34);
        ctx.fillText(lines[1]!, 434, 64);
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const HE_LETTERS = ['א', 'ב', 'ג', 'ד', 'ה'];

/**
 * Skyrim-style Playable In-World 3D Door Riddle Lock Pillar!
 * When tasks are completed, the power conduit surges emerald into this pillar,
 * revealing the question + 4 physical glowing answer buttons right next to the sliding door!
 */
export function InWorldRiddle3D({
  station,
  room,
  riddles,
  tasksReady,
  solvedIds,
  soundEnabled,
  onPassChallenge,
  onRoomCleared,
  onOpenFallback,
  onHoverChange,
  anisotropy = 4,
}: {
  station: StationSpec;
  room: Room;
  riddles: Challenge[];
  theme: FloorTheme;
  tasksReady: boolean;
  solvedIds: string[];
  soundEnabled: boolean;
  onPassChallenge: (ch: Challenge, score: number) => void;
  onRoomCleared: (roomId: string) => void;
  onOpenFallback: () => void;
  onHoverChange?: (station: StationSpec | null) => void;
  anisotropy?: number;
}) {
  const solvedSet = useMemo(() => new Set(solvedIds), [solvedIds]);
  const activeRiddle = useMemo(() => {
    const unsolved = riddles.find((r) => !solvedSet.has(r.id));
    return unsolved ?? riddles[0] ?? null;
  }, [riddles, solvedSet]);

  const canPlayInline = Boolean(activeRiddle && isSingleChoiceRiddle(activeRiddle));
  const options = useMemo(
    () => (activeRiddle && canPlayInline ? extractMcqOptions(activeRiddle) : []),
    [activeRiddle, canPlayInline],
  );
  const doneCount = riddles.filter((r) => solvedSet.has(r.id)).length;
  const minRequired = room.door_rule.riddle_min_correct;
  const allSolved = doneCount >= minRequired && tasksReady;

  const [wrongId, setWrongId] = useState<string | null>(null);
  const [hoveredOpt, setHoveredOpt] = useState<string | null>(null);

  useEffect(() => {
    if (!wrongId) return;
    const t = window.setTimeout(() => setWrongId(null), 900);
    return () => window.clearTimeout(t);
  }, [wrongId]);

  const screenStatus: 'locked' | 'ready' | 'solved' | 'wrong' = allSolved
    ? 'solved'
    : wrongId
      ? 'wrong'
      : tasksReady
        ? 'ready'
        : 'locked';

  const screenTex = useMemo(
    () =>
      makeRiddleScreenTexture({
        titleHe: allSolved
          ? 'שער החדר נפתח!'
          : tasksReady
            ? `חידת הדלת (${doneCount}/${minRequired})`
            : 'מנעול חידת הדלת — ממתין',
        bodyHe: allSolved
          ? 'פתרתם את חידת הדלת! הדלת נפתחה ומאפשרת מעבר לחדר הבא.'
          : !tasksReady
            ? 'הפעילו והשלימו תחילה את עמדות המשימה בחדר כדי להזרים כוח למנעול.'
            : activeRiddle && canPlayInline
              ? extractChallengePromptHe(activeRiddle)
              : 'לחצו על המסך כדי לפתור את אתגר הדלת.',
        codeSnippet:
          tasksReady && !allSolved && activeRiddle && typeof activeRiddle.prompt?.ltr_block === 'string'
            ? activeRiddle.prompt.ltr_block
            : undefined,
        status: screenStatus,
        subHe: allSolved
          ? 'החדר הושלם ✓'
          : wrongId
            ? 'תשובה לא מדויקת — נסו אפשרות אחרת'
            : tasksReady && canPlayInline
              ? 'לחצו ישירות על אחת מ־4 התשובות למטה!'
              : tasksReady
                ? 'לחצו כאן לפתיחת החידה'
                : 'הכבל הירוק יידלק אוטומטית בסיום המשימות',
      }),
    [activeRiddle, allSolved, canPlayInline, doneCount, minRequired, screenStatus, tasksReady, wrongId],
  );
  useEffect(() => {
    screenTex.anisotropy = anisotropy;
    return () => screenTex.dispose();
  }, [anisotropy, screenTex]);

  const optTextures = useMemo(
    () =>
      options.map((opt, idx) =>
        makeOptionTexture(
          HE_LETTERS[idx] ?? String(idx + 1),
          opt.textHe,
          allSolved && opt.correct ? 'ok' : wrongId === opt.id ? 'wrong' : 'idle',
        ),
      ),
    [allSolved, options, wrongId],
  );
  useEffect(
    () => () => {
      optTextures.forEach((t) => t.dispose());
    },
    [optTextures],
  );

  const handleChoose = (optId: string, correct: boolean) => {
    if (!activeRiddle || !tasksReady || allSolved) {
      playUiTick(soundEnabled);
      return;
    }
    if (correct) {
      onPassChallenge(activeRiddle, 100);
      if (doneCount + 1 >= minRequired) {
        playDoorUnlockWhoosh(soundEnabled);
        onRoomCleared(room.room_id);
      } else {
        playUiTick(soundEnabled);
      }
    } else {
      setWrongId(optId);
      playErrorThud(soundEnabled);
    }
  };

  const glowColor =
    screenStatus === 'solved'
      ? '#10b981'
      : screenStatus === 'wrong'
        ? '#f43f5e'
        : screenStatus === 'ready'
          ? '#f59e0b'
          : '#64748b';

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
      {/* Slim obsidian & glowing floor mount */}
      <mesh position={[0, 0.02, -0.15]}>
        <boxGeometry args={[2.32, 0.04, 0.86]} />
        <meshStandardMaterial color="#0b1120" roughness={0.48} metalness={0.62} />
      </mesh>
      <mesh position={[0, 0.042, -0.15]}>
        <boxGeometry args={[2.14, 0.015, 0.7]} />
        <meshStandardMaterial
          color={glowColor}
          emissive={glowColor}
          emissiveIntensity={0.65}
          roughness={0.35}
        />
      </mesh>
      {/* Wall backing pillar + flanking brass trim rails */}
      <mesh position={[0, 1.48, -0.34]}>
        <boxGeometry args={[2.24, 2.86, 0.16]} />
        <meshStandardMaterial color="#0b1120" roughness={0.34} metalness={0.8} />
      </mesh>
      <mesh position={[-1.13, 1.48, -0.26]}>
        <boxGeometry args={[0.06, 2.88, 0.08]} />
        <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
      </mesh>
      <mesh position={[1.13, 1.48, -0.26]}>
        <boxGeometry args={[0.06, 2.88, 0.08]} />
        <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
      </mesh>
      {/* Vertical flanking key-light slits */}
      <mesh position={[-1.06, 1.48, -0.24]}>
        <boxGeometry args={[0.035, 2.45, 0.03]} />
        <meshStandardMaterial color={glowColor} emissive={glowColor} emissiveIntensity={1.15} />
      </mesh>
      <mesh position={[1.06, 1.48, -0.24]}>
        <boxGeometry args={[0.035, 2.45, 0.03]} />
        <meshStandardMaterial color={glowColor} emissive={glowColor} emissiveIntensity={1.15} />
      </mesh>
      {/* Crown cap + glowing status crystal orb */}
      <mesh position={[0, 2.94, -0.28]}>
        <boxGeometry args={[2.32, 0.1, 0.24]} />
        <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
      </mesh>
      <mesh position={[0, 3.24, -0.22]} rotation={[0.4, Math.PI / 4, 0]}>
        <octahedronGeometry args={[0.17, 0]} />
        <meshStandardMaterial
          color={glowColor}
          emissive={glowColor}
          emissiveIntensity={allSolved ? 1.55 : tasksReady ? 1.25 : 0.4}
          roughness={0.14}
          metalness={0.35}
        />
      </mesh>

      {/* Main question screen */}
      <mesh
        position={[0, 2.15, -0.25]}
        userData={{
          cqPress: () => {
            if (tasksReady && !canPlayInline && !allSolved) onOpenFallback();
          },
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (tasksReady && !canPlayInline && !allSolved) onOpenFallback();
        }}
      >
        <planeGeometry args={[2.0, 1.12]} />
        <meshStandardMaterial
          color="#020617"
          emissiveMap={screenTex}
          emissive="#ffffff"
          emissiveIntensity={0.95}
          roughness={0.86}
        />
      </mesh>

      {/* 4 Physical 3D Answer Tiles right below the question screen */}
      {tasksReady && canPlayInline && !allSolved && (
        <group position={[0, 1.4, -0.22]}>
          {options.map((opt, idx) => (
            <group
              key={opt.id}
              position={[0, -idx * 0.34, 0]}
              userData={{cqPress: () => handleChoose(opt.id, opt.correct)}}
              onPointerOver={(e) => {
                e.stopPropagation();
                setHoveredOpt(opt.id);
                document.body.style.cursor = 'pointer';
              }}
              onPointerOut={() => {
                setHoveredOpt(null);
                document.body.style.cursor = 'auto';
              }}
              onClick={(e) => {
                e.stopPropagation();
                handleChoose(opt.id, opt.correct);
              }}
            >
              <mesh>
                <boxGeometry args={[1.92, 0.28, 0.08]} />
                <meshStandardMaterial
                  map={optTextures[idx]}
                  emissiveMap={optTextures[idx]}
                  emissive={hoveredOpt === opt.id ? '#ffffff' : glowColor}
                  emissiveIntensity={hoveredOpt === opt.id ? 1.18 : 0.82}
                  roughness={0.32}
                  metalness={0.18}
                />
              </mesh>
              <mesh position={[0, 0, 0.04]}>
                <boxGeometry args={[2.02, 0.33, 0.14]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  );
}
