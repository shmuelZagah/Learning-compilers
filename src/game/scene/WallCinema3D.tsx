import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import type {Room, TeachingBlock} from '../../content/types';
import {buildLessonVideoForRoom} from '../lessons/floor00Videos';
import type {StationSpec} from '../layout';
import type {FloorTheme} from '../themes';
import {playUiTick} from '../soundEffects';
import {
  advanceCinemaElapsed,
  cycleCinemaSpeed,
  jumpToSceneStart,
  locateSceneAtTime,
} from './inWorldEngine';
import {createControlButtonTexture, drawCinemaFrame} from './cinemaCanvasRenderer';
import {createTelemetryDashboardTexture} from './FactoryProps3D';

interface AudioManifestEntry {
  url: string;
  durationSec: number;
}
type AudioManifest = Record<string, AudioManifestEntry>;

let sharedManifest: AudioManifest | null = null;
let manifestPromise: Promise<AudioManifest> | null = null;

function loadManifest(): Promise<AudioManifest> {
  if (sharedManifest) return Promise.resolve(sharedManifest);
  if (manifestPromise) return manifestPromise;
  manifestPromise = fetch('/audio/lessons/manifest.json')
    .then(async (r) => {
      if (!r.ok) return {};
      const data = (await r.json()) as AudioManifest;
      sharedManifest = data ?? {};
      return sharedManifest;
    })
    .catch(() => ({}));
  return manifestPromise;
}

function TactileButton3D({
  position,
  width = 0.44,
  depth = 0.28,
  color,
  icon,
  label,
  active = false,
  onPress,
}: {
  position: [number, number, number];
  width?: number;
  depth?: number;
  color: string;
  icon: string;
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const pressAnim = useRef(0);
  const capRef = useRef<THREE.Mesh>(null);

  const tex = useMemo(
    () => createControlButtonTexture(icon, label, color, active),
    [icon, label, color, active],
  );
  useEffect(() => () => tex.dispose(), [tex]);

  useFrame((_, delta) => {
    if (!capRef.current) return;
    pressAnim.current = Math.max(0, pressAnim.current - delta * 6);
    capRef.current.position.y = 0.055 - pressAnim.current * 0.032;
  });

  return (
    <group
      position={position}
      userData={{
        cqPress: () => {
          pressAnim.current = 1;
          onPress();
        },
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
      onClick={(e) => {
        e.stopPropagation();
        pressAnim.current = 1;
        onPress();
      }}
    >
      {/* Button housing collar */}
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[width + 0.04, 0.04, depth + 0.04]} />
        <meshStandardMaterial color="#0f172a" roughness={0.4} metalness={0.78} />
      </mesh>
      {/* Glowing physical keycap */}
      <mesh ref={capRef} position={[0, 0.055, 0]}>
        <boxGeometry args={[width, 0.075, depth]} />
        <meshStandardMaterial
          map={tex}
          emissiveMap={tex}
          emissive={hovered ? '#ffffff' : color}
          emissiveIntensity={hovered ? 1.15 : active ? 0.68 : 0.52}
          roughness={0.28}
          metalness={0.18}
        />
      </mesh>
      {/* Generous invisible hit pad for effortless clicking */}
      <mesh position={[0, 0.08, 0]}>
        <boxGeometry args={[width + 0.08, 0.16, depth + 0.1]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

/**
 * Skyrim-style Giant Live Wall Cinema + Physical Button Pedestal directly inside the 3D room!
 * Clicking Play / Pause / Prev / Next / Mute / Speed / Complete works right in 3D with zero modal!
 */
export function WallCinema3D({
  station,
  room,
  blocks,
  theme,
  complete,
  soundEnabled,
  onMarkComplete,
  onOpenSlidesFallback,
  onHoverChange,
  anisotropy = 4,
}: {
  station: StationSpec;
  room: Room;
  blocks: TeachingBlock[];
  theme: FloorTheme;
  complete: boolean;
  soundEnabled: boolean;
  onMarkComplete: () => void;
  onOpenSlidesFallback: () => void;
  onHoverChange?: (station: StationSpec | null) => void;
  anisotropy?: number;
}) {
  const video = useMemo(() => buildLessonVideoForRoom(room, blocks), [room, blocks]);
  const [manifest, setManifest] = useState<AudioManifest>(() => sharedManifest ?? {});
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    let alive = true;
    loadManifest().then((m) => {
      if (alive) setManifest(m);
    });
    return () => {
      alive = false;
    };
  }, []);

  const scenes = useMemo(
    () =>
      video.scenes.map((s) => {
        const entry = manifest[s.id];
        return entry && entry.durationSec > 1 ? {...s, durationSec: entry.durationSec} : s;
      }),
    [manifest, video.scenes],
  );
  const durations = useMemo(() => scenes.map((s) => s.durationSec), [scenes]);

  // Canvas & Texture created once per room
  const {canvas, texture} = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = anisotropy;
    return {canvas: c, texture: t};
  }, [anisotropy]);

  useEffect(() => () => texture.dispose(), [texture]);

  // Panoramic flanking telemetry wing screens (Images 2 & 3 vibe!)
  const leftWingTex = useMemo(
    () => createTelemetryDashboardTexture('pipeline', theme.accent, anisotropy),
    [theme.accent, anisotropy],
  );
  const rightWingTex = useMemo(
    () => createTelemetryDashboardTexture('metrics', theme.accent, anisotropy),
    [theme.accent, anisotropy],
  );
  useEffect(
    () => () => {
      leftWingTex.dispose();
      rightWingTex.dispose();
    },
    [leftWingTex, rightWingTex],
  );

  // Mutable playback refs (zero React re-renders during 60fps 3D animation!)
  const elapsedRef = useRef(0);
  const lastDrawRef = useRef(0);
  const dirtyRef = useRef(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loadedSceneIdRef = useRef<string | null>(null);

  // Create dedicated off-DOM audio player for saved Hebrew MP3 clips
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audioRef.current = audio;

    const onEnded = () => {
      const pos = locateSceneAtTime(durations, elapsedRef.current);
      if (pos.sceneIdx < scenes.length - 1) {
        elapsedRef.current = jumpToSceneStart(durations, pos.sceneIdx + 1) + 0.02;
        loadedSceneIdRef.current = null;
        dirtyRef.current = true;
      } else {
        setPlaying(false);
        dirtyRef.current = true;
        if (!complete) onMarkComplete();
      }
    };

    audio.addEventListener('ended', onEnded);
    return () => {
      audio.removeEventListener('ended', onEnded);
      audio.pause();
      audio.removeAttribute('src');
      audioRef.current = null;
    };
  }, [complete, durations, onMarkComplete, scenes.length]);

  // Sync audio playback when play / mute / speed changes
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = muted || !soundEnabled;
    audio.playbackRate = speed;
    if (!playing) {
      audio.pause();
      return;
    }
    const pos = locateSceneAtTime(durations, elapsedRef.current);
    const sc = scenes[pos.sceneIdx];
    const entry = sc ? manifest[sc.id] : undefined;
    if (entry?.url) {
      if (loadedSceneIdRef.current !== sc.id) {
        loadedSceneIdRef.current = sc.id;
        audio.src = entry.url;
        audio.currentTime = Math.max(0, Math.min(entry.durationSec - 0.1, pos.sceneRelSec));
      }
      audio.play().catch(() => {
        // Ignore browser autoplay restrictions gracefully
      });
    } else {
      audio.pause();
    }
  }, [durations, manifest, muted, playing, scenes, soundEnabled, speed]);

  // Reset timeline when switching rooms
  useEffect(() => {
    elapsedRef.current = 0;
    loadedSceneIdRef.current = null;
    setPlaying(false);
    dirtyRef.current = true;
  }, [room.room_id]);

  const forceRedraw = useCallback(() => {
    dirtyRef.current = true;
  }, []);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1);
    const animTime = state.clock.elapsedTime;

    if (playing && scenes.length > 0) {
      const pos = locateSceneAtTime(durations, elapsedRef.current);
      const sc = scenes[pos.sceneIdx];
      const entry = sc ? manifest[sc.id] : undefined;
      const audio = audioRef.current;

      if (entry?.url && audio && loadedSceneIdRef.current === sc.id && !audio.paused) {
        elapsedRef.current = (pos.sceneStarts[pos.sceneIdx] ?? 0) + audio.currentTime;
      } else {
        // Ensure next scene MP3 starts if timer moved scenes
        const stepped = advanceCinemaElapsed(durations, elapsedRef.current, delta, speed);
        elapsedRef.current = stepped.elapsed;
        if (stepped.reachedEnd) {
          setPlaying(false);
          if (!complete) onMarkComplete();
        }
      }
      // Redraw at ~10fps while playing for crisp animation without software-GL stutter
      if (animTime - lastDrawRef.current >= 0.1) {
        dirtyRef.current = true;
      }
    }

    if (dirtyRef.current && scenes.length > 0) {
      dirtyRef.current = false;
      lastDrawRef.current = animTime;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const pos = locateSceneAtTime(durations, elapsedRef.current);
        const scene = scenes[pos.sceneIdx] ?? scenes[0]!;
        let beatIndex = 0;
        for (let i = 0; i < scene.beats.length; i++) {
          if (pos.sceneProgress >= scene.beats[i]!.at) beatIndex = i;
        }
        drawCinemaFrame(ctx, {
          video,
          scene,
          sceneIdx: pos.sceneIdx,
          sceneCount: scenes.length,
          beatIndex,
          sceneProgress: pos.sceneProgress,
          globalPct: pos.totalDuration > 0 ? elapsedRef.current / pos.totalDuration : 0,
          playing,
          muted: muted || !soundEnabled,
          hasAudio: Boolean(manifest[scene.id]?.url),
          speed,
          elapsedSec: elapsedRef.current,
          totalSec: pos.totalDuration,
          completed: complete,
          accentColor: theme.accent,
          animTime,
        });
        texture.needsUpdate = true;
      }
    }
  });

  // Trigger redraw whenever visual props change
  useEffect(() => {
    forceRedraw();
  }, [complete, forceRedraw, manifest, muted, playing, soundEnabled, speed, theme.accent]);

  const handleTogglePlay = () => {
    playUiTick(soundEnabled);
    const {totalDuration} = locateSceneAtTime(durations, elapsedRef.current);
    if (!playing && elapsedRef.current >= totalDuration - 0.15) {
      elapsedRef.current = 0;
      loadedSceneIdRef.current = null;
    }
    setPlaying((p) => !p);
    forceRedraw();
  };

  const handleJumpScene = (deltaIdx: number) => {
    playUiTick(soundEnabled);
    const pos = locateSceneAtTime(durations, elapsedRef.current);
    const nextIdx = Math.max(0, Math.min(scenes.length - 1, pos.sceneIdx + deltaIdx));
    elapsedRef.current = jumpToSceneStart(durations, nextIdx);
    loadedSceneIdRef.current = null;
    const sc = scenes[nextIdx];
    const audio = audioRef.current;
    if (playing && sc && manifest[sc.id]?.url && audio) {
      loadedSceneIdRef.current = sc.id;
      audio.src = manifest[sc.id]!.url;
      audio.currentTime = 0;
      audio.play().catch(() => {});
    }
    forceRedraw();
  };

  const handleRestart = () => {
    playUiTick(soundEnabled);
    elapsedRef.current = 0;
    loadedSceneIdRef.current = null;
    const sc = scenes[0];
    const audio = audioRef.current;
    if (sc && manifest[sc.id]?.url && audio) {
      loadedSceneIdRef.current = sc.id;
      audio.src = manifest[sc.id]!.url;
      audio.currentTime = 0;
      audio.play().catch(() => {});
    }
    setPlaying(true);
    forceRedraw();
  };

  const statusColor = complete ? '#10b981' : playing ? '#38bdf8' : theme.emissive;

  return (
    <group position={[station.x, 0, station.z]} rotation={[0, station.rotationY, 0]}>
      {/* Ground recessed obsidian + brass plinth */}
      <mesh position={[0, 0.02, 0.05]}>
        <boxGeometry args={[6.15, 0.04, 1.55]} />
        <meshStandardMaterial color="#0b1120" roughness={0.5} metalness={0.62} />
      </mesh>
      <mesh position={[0, 0.042, 0.05]}>
        <boxGeometry args={[5.95, 0.015, 1.38]} />
        <meshStandardMaterial
          color={statusColor}
          emissive={statusColor}
          emissiveIntensity={playing ? 0.85 : 0.35}
          roughness={0.35}
        />
      </mesh>

      {/* Subtle ambient glow backdrop wash panel behind screen */}
      <mesh position={[0, 2.28, -0.52]}>
        <planeGeometry args={[6.6, 3.6]} />
        <meshStandardMaterial
          color={statusColor}
          emissive={statusColor}
          emissiveIntensity={playing ? 0.28 : 0.12}
          transparent
          opacity={0.22}
          depthWrite={false}
        />
      </mesh>

      {/* Flanking acoustic studio speaker towers */}
      {[-3.02, 3.02].map((sx) => (
        <group key={sx} position={[sx, 0, -0.28]}>
          <mesh position={[0, 1.85, 0]}>
            <boxGeometry args={[0.48, 3.7, 0.36]} />
            <meshStandardMaterial color="#0f172a" roughness={0.44} metalness={0.78} />
          </mesh>
          <mesh position={[0, 1.85, 0.185]}>
            <boxGeometry args={[0.38, 3.45, 0.02]} />
            <meshStandardMaterial color="#1e293b" roughness={0.85} metalness={0.12} />
          </mesh>
          <mesh position={[0, 1.85, 0.205]}>
            <boxGeometry args={[0.045, 2.85, 0.02]} />
            <meshStandardMaterial
              color={statusColor}
              emissive={statusColor}
              emissiveIntensity={playing ? 1.35 : 0.6}
            />
          </mesh>
          <mesh position={[0, 3.72, 0.02]}>
            <boxGeometry args={[0.52, 0.06, 0.4]} />
            <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.9} />
          </mesh>
        </group>
      ))}

      {/* Angled panoramic telemetry wing displays wrapping around the main cinema */}
      <group position={[-4.22, 2.38, 0.12]} rotation={[0, 0.28, 0]}>
        <mesh>
          <boxGeometry args={[2.24, 2.42, 0.14]} />
          <meshStandardMaterial color="#0b1120" roughness={0.34} metalness={0.82} />
        </mesh>
        <mesh position={[0, 0, 0.075]}>
          <planeGeometry args={[2.06, 2.12]} />
          <meshStandardMaterial
            map={leftWingTex}
            color="#020617"
            emissiveMap={leftWingTex}
            emissive="#ffffff"
            emissiveIntensity={0.95}
            roughness={0.95}
            metalness={0}
          />
        </mesh>
        <mesh position={[0, 1.23, 0.02]}>
          <boxGeometry args={[2.28, 0.05, 0.08]} />
          <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
        </mesh>
      </group>
      <group position={[4.22, 2.38, 0.12]} rotation={[0, -0.28, 0]}>
        <mesh>
          <boxGeometry args={[2.24, 2.42, 0.14]} />
          <meshStandardMaterial color="#0b1120" roughness={0.34} metalness={0.82} />
        </mesh>
        <mesh position={[0, 0, 0.075]}>
          <planeGeometry args={[2.06, 2.12]} />
          <meshStandardMaterial
            map={rightWingTex}
            color="#020617"
            emissiveMap={rightWingTex}
            emissive="#ffffff"
            emissiveIntensity={0.95}
            roughness={0.95}
            metalness={0}
          />
        </mesh>
        <mesh position={[0, 1.23, 0.02]}>
          <boxGeometry args={[2.28, 0.05, 0.08]} />
          <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
        </mesh>
      </group>

      {/* Wall vertical support struts */}
      <mesh position={[-2.25, 1.7, -0.5]}>
        <boxGeometry args={[0.16, 3.4, 0.18]} />
        <meshStandardMaterial color="#1e293b" roughness={0.38} metalness={0.78} />
      </mesh>
      <mesh position={[2.25, 1.7, -0.5]}>
        <boxGeometry args={[0.16, 3.4, 0.18]} />
        <meshStandardMaterial color="#1e293b" roughness={0.38} metalness={0.78} />
      </mesh>

      {/* Giant Cinema Bezel Frame + brushed brass surround trim */}
      <mesh position={[0, 2.28, -0.34]}>
        <boxGeometry args={[5.54, 2.94, 0.18]} />
        <meshStandardMaterial color="#0b1120" roughness={0.32} metalness={0.8} />
      </mesh>
      <mesh position={[0, 3.72, -0.26]}>
        <boxGeometry args={[5.58, 0.06, 0.08]} />
        <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
      </mesh>
      <mesh position={[0, 0.84, -0.26]}>
        <boxGeometry args={[5.58, 0.06, 0.08]} />
        <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
      </mesh>
      {/* Top ambient status glow bar */}
      <mesh position={[0, 3.81, -0.28]}>
        <boxGeometry args={[5.0, 0.07, 0.1]} />
        <meshStandardMaterial
          color={statusColor}
          emissive={statusColor}
          emissiveIntensity={playing ? 1.4 : 0.78}
          roughness={0.2}
        />
      </mesh>

      {/* LIVE GIANT WALL VIDEO SCREEN — click screen directly to Play / Pause */}
      <mesh
        position={[0, 2.28, -0.24]}
        userData={{cqPress: handleTogglePlay}}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHoverChange?.(station);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          onHoverChange?.(null);
          document.body.style.cursor = 'auto';
        }}
        onClick={(e) => {
          e.stopPropagation();
          handleTogglePlay();
        }}
      >
        <planeGeometry args={[5.2, 2.6]} />
        <meshStandardMaterial
          color="#020617"
          emissiveMap={texture}
          emissive="#ffffff"
          emissiveIntensity={1.02}
          roughness={0.86}
          metalness={0.0}
        />
      </mesh>

      {/* PHYSICAL CONTROL PEDESTAL standing directly in front of the cinema wall */}
      <group position={[0, 0, 1.05]}>
        {/* Pedestal twin legs */}
        <mesh position={[-1.35, 0.42, 0]}>
          <boxGeometry args={[0.16, 0.84, 0.24]} />
          <meshStandardMaterial color="#1e293b" roughness={0.38} metalness={0.82} />
        </mesh>
        <mesh position={[1.35, 0.42, 0]}>
          <boxGeometry args={[0.16, 0.84, 0.24]} />
          <meshStandardMaterial color="#1e293b" roughness={0.38} metalness={0.82} />
        </mesh>
        {/* Base feet */}
        <mesh position={[-1.35, 0.03, 0]}>
          <boxGeometry args={[0.38, 0.06, 0.56]} />
          <meshStandardMaterial color="#0f172a" roughness={0.4} metalness={0.75} />
        </mesh>
        <mesh position={[1.35, 0.03, 0]}>
          <boxGeometry args={[0.38, 0.06, 0.56]} />
          <meshStandardMaterial color="#0f172a" roughness={0.4} metalness={0.75} />
        </mesh>

        {/* Tilted console deck facing the viewer */}
        <group position={[0, 0.96, 0.04]} rotation={[0.72, 0, 0]}>
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[4.58, 0.1, 0.62]} />
            <meshStandardMaterial color="#1e293b" roughness={0.32} metalness={0.76} />
          </mesh>
          {/* Brass front trim rail */}
          <mesh position={[0, 0.03, 0.31]}>
            <boxGeometry args={[4.6, 0.04, 0.04]} />
            <meshStandardMaterial color="#f59e0b" roughness={0.28} metalness={0.86} />
          </mesh>

          {/* 8 physical 3D interactive transport buttons mounted right on the pedestal */}
          <TactileButton3D
            position={[-1.92, 0.05, 0]}
            width={0.44}
            depth={0.34}
            color="#38bdf8"
            icon="⏮"
            label="הקודם"
            onPress={() => handleJumpScene(-1)}
          />
          <TactileButton3D
            position={[-1.4, 0.05, 0]}
            width={0.42}
            depth={0.34}
            color="#94a3b8"
            icon="↺"
            label="התחל"
            onPress={handleRestart}
          />
          <TactileButton3D
            position={[-0.78, 0.05, 0]}
            width={0.64}
            depth={0.34}
            color={playing ? '#f59e0b' : '#10b981'}
            icon={playing ? '⏸' : '▶'}
            label={playing ? 'השהה' : 'נגן'}
            active={playing}
            onPress={handleTogglePlay}
          />
          <TactileButton3D
            position={[-0.16, 0.05, 0]}
            width={0.44}
            depth={0.34}
            color="#38bdf8"
            icon="⏭"
            label="הבא"
            onPress={() => handleJumpScene(1)}
          />
          <TactileButton3D
            position={[0.36, 0.05, 0]}
            width={0.44}
            depth={0.34}
            color={muted ? '#64748b' : '#38bdf8'}
            icon={muted ? '🔇' : '🔊'}
            label={muted ? 'מושתק' : 'שמע'}
            active={!muted}
            onPress={() => {
              playUiTick(soundEnabled);
              setMuted((m) => !m);
            }}
          />
          <TactileButton3D
            position={[0.88, 0.05, 0]}
            width={0.44}
            depth={0.34}
            color="#818cf8"
            icon={`${speed}x`}
            label="מהירות"
            onPress={() => {
              playUiTick(soundEnabled);
              setSpeed((s) => cycleCinemaSpeed(s));
            }}
          />
          <TactileButton3D
            position={[1.4, 0.05, 0]}
            width={0.44}
            depth={0.34}
            color={complete ? '#10b981' : '#34d399'}
            icon="✓"
            label={complete ? 'הושלם' : 'סיים'}
            active={complete}
            onPress={() => {
              playUiTick(soundEnabled);
              onMarkComplete();
            }}
          />
          <TactileButton3D
            position={[1.94, 0.05, 0]}
            width={0.48}
            depth={0.34}
            color="#a78bfa"
            icon="📄"
            label="שקפים"
            onPress={onOpenSlidesFallback}
          />
        </group>
      </group>
    </group>
  );
}
