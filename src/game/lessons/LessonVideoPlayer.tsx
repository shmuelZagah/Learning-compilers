import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {IsolatedProse} from '../../components/BiDiTextView';
import {Ltr} from '../../components/Ltr';
import {CheckpointCard} from './CheckpointCard';
import {captionAt, hasMotion, motionScene, rulesAt} from './motion';
import {MotionStage} from './MotionStage';
import {StageVisuals} from './StageVisuals';
import type {LessonVideo} from './types';

function formatMMSS(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const SPEEDS = [0.75, 1, 1.25, 1.5] as const;

interface AudioManifestEntry {
  url: string;
  durationSec: number;
  bytes: number;
}
type AudioManifest = Record<string, AudioManifestEntry>;

let cachedAudioManifest: AudioManifest | null = null;
let audioManifestPromise: Promise<AudioManifest> | null = null;

function loadAudioManifest(): Promise<AudioManifest> {
  if (cachedAudioManifest) return Promise.resolve(cachedAudioManifest);
  if (audioManifestPromise) return audioManifestPromise;
  audioManifestPromise = fetch('/audio/lessons/manifest.json')
    .then(async (res) => {
      if (!res.ok) return {};
      const data = (await res.json()) as AudioManifest;
      cachedAudioManifest = data ?? {};
      return cachedAudioManifest;
    })
    .catch(() => ({}));
  return audioManifestPromise;
}

export function LessonVideoPlayer({
  video,
  reducedMotion = false,
  allBlocksCompleted,
  onMarkAllCompleted,
  onSwitchToCards,
}: {
  video: LessonVideo;
  reducedMotion?: boolean;
  allBlocksCompleted: boolean;
  onMarkAllCompleted: () => void;
  onSwitchToCards: () => void;
}) {
  const [manifest, setManifest] = useState<AudioManifest>(
    () => cachedAudioManifest ?? {},
  );

  useEffect(() => {
    let alive = true;
    loadAudioManifest().then((m) => {
      if (alive) setManifest(m);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Merge exact saved audio durations into scenes so visuals & voice stay perfectly locked
  const scenes = useMemo(
    () =>
      video.scenes.map((s) => {
        const audio = manifest[s.id];
        return audio && audio.durationSec > 1
          ? {...s, durationSec: audio.durationSec}
          : s;
      }),
    [manifest, video.scenes],
  );

  const hasSavedAudio = useMemo(
    () => scenes.some((s) => Boolean(manifest[s.id]?.url)),
    [manifest, scenes],
  );

  const totalDuration = useMemo(
    () => scenes.reduce((acc, s) => acc + s.durationSec, 0),
    [scenes],
  );
  const sceneStarts = useMemo(() => {
    const starts: number[] = [];
    let cursor = 0;
    for (const s of scenes) {
      starts.push(cursor);
      cursor += s.durationSec;
    }
    return starts;
  }, [scenes]);

  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  // Default unmuted when real saved audio exists; browser TTS fallback remains opt-in
  const [muted, setMuted] = useState(false);
  const [ttsOn, setTtsOn] = useState(false);
  const [reachedEnd, setReachedEnd] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loadedAudioSceneRef = useRef<string | null>(null);
  const pendingSeekRef = useRef<number | null>(null);
  const lastSpokenSceneRef = useRef<string | null>(null);

  const speechSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  // Locate active scene and relative progress inside it
  const {sceneIdx, sceneProgress, sceneRelSec} = useMemo(() => {
    if (scenes.length === 0) return {sceneIdx: 0, sceneProgress: 0, sceneRelSec: 0};
    let idx = 0;
    for (let i = 0; i < scenes.length; i++) {
      if (elapsed >= sceneStarts[i]) idx = i;
    }
    const scene = scenes[idx];
    const rel = Math.max(0, elapsed - sceneStarts[idx]);
    const prog = scene.durationSec > 0 ? Math.min(1, rel / scene.durationSec) : 1;
    return {sceneIdx: idx, sceneProgress: prog, sceneRelSec: rel};
  }, [elapsed, scenes, sceneStarts]);

  const activeScene = scenes[sceneIdx] ?? null;
  const activeAudioEntry = activeScene ? manifest[activeScene.id] : undefined;

  const beatIndex = useMemo(() => {
    if (!activeScene || activeScene.beats.length === 0) return 0;
    let bIdx = 0;
    for (let i = 0; i < activeScene.beats.length; i++) {
      if (sceneProgress >= activeScene.beats[i].at) bIdx = i;
    }
    return bIdx;
  }, [activeScene, sceneProgress]);

  // Checkpoint: playback stops at the end of a scene until its question is answered
  const [passed, setPassed] = useState<ReadonlySet<string>>(new Set());
  const checkpoint = activeScene ? motionScene(activeScene.id)?.checkpoint : undefined;
  const gated = Boolean(checkpoint && activeScene && !passed.has(activeScene.id) && sceneProgress >= 0.97);
  useEffect(() => {
    if (gated && playing) setPlaying(false);
  }, [gated, playing]);

  // Reset playback state when switching rooms/videos
  useEffect(() => {
    setElapsed(0);
    setPlaying(false);
    setReachedEnd(false);
    loadedAudioSceneRef.current = null;
    pendingSeekRef.current = null;
    lastSpokenSceneRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
    }
  }, [video.roomId]);

  // Real saved audio element sync (for pre-generated studio MP3 clips)
  useEffect(() => {
    const el = audioRef.current;
    if (!el || !activeScene) return;

    if (!activeAudioEntry?.url) {
      el.pause();
      if (loadedAudioSceneRef.current) {
        loadedAudioSceneRef.current = null;
        el.removeAttribute('src');
      }
      return;
    }

    el.muted = muted;
    el.playbackRate = speed;

    if (loadedAudioSceneRef.current !== activeScene.id) {
      loadedAudioSceneRef.current = activeScene.id;
      setAudioLoading(true);
      el.src = activeAudioEntry.url;
      el.load();
    }

    if (pendingSeekRef.current !== null) {
      const target = Math.max(0, Math.min(activeAudioEntry.durationSec - 0.05, pendingSeekRef.current));
      if (el.readyState >= 1) {
        el.currentTime = target;
        pendingSeekRef.current = null;
      }
    }

    if (playing) {
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Ignore autoplay/abort interruptions cleanly
        });
      }
    } else {
      el.pause();
    }
  }, [activeAudioEntry, activeScene, muted, playing, speed]);

  // Update playback rate & mute reactively
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.muted = muted;
    el.playbackRate = speed;
  }, [muted, speed]);

  // Keep elapsed synced: use real audio.currentTime when playing saved MP3, else timer loop
  useEffect(() => {
    if (!playing || scenes.length === 0) return;

    if (activeAudioEntry?.url) {
      const id = window.setInterval(() => {
        const el = audioRef.current;
        if (!el || el.paused || loadedAudioSceneRef.current !== activeScene?.id) return;
        const start = sceneStarts[sceneIdx] ?? 0;
        const next = Math.min(totalDuration, start + el.currentTime);
        setElapsed(next);
      }, 60);
      return () => window.clearInterval(id);
    }

    const id = window.setInterval(() => {
      setElapsed((prev) => {
        const next = prev + 0.1 * speed;
        if (next >= totalDuration) {
          setPlaying(false);
          setReachedEnd(true);
          return totalDuration;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [activeAudioEntry?.url, activeScene?.id, playing, sceneIdx, sceneStarts, scenes.length, speed, totalDuration]);

  // Fallback browser TTS ONLY when no saved MP3 exists for the current scene
  useEffect(() => {
    if (!speechSupported) return;
    if (activeAudioEntry?.url || !playing || !ttsOn || !activeScene) {
      window.speechSynthesis.cancel();
      if (!playing || !ttsOn) lastSpokenSceneRef.current = null;
      return;
    }
    if (lastSpokenSceneRef.current === activeScene.id) return;
    lastSpokenSceneRef.current = activeScene.id;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(activeScene.narrationHe);
    utter.lang = 'he-IL';
    utter.rate = Math.max(0.75, Math.min(1.5, speed));
    const heVoice = window.speechSynthesis
      .getVoices()
      .find((v) => v.lang.toLowerCase().startsWith('he'));
    if (heVoice) utter.voice = heVoice;
    window.speechSynthesis.speak(utter);
  }, [activeAudioEntry?.url, activeScene, playing, speechSupported, speed, ttsOn]);

  useEffect(() => {
    const audioEl = audioRef.current;
    return () => {
      audioEl?.pause();
      if (speechSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [speechSupported]);

  const handleAudioEnded = useCallback(() => {
    if (sceneIdx < scenes.length - 1) {
      const nextStart = sceneStarts[sceneIdx + 1] ?? totalDuration;
      pendingSeekRef.current = 0;
      lastSpokenSceneRef.current = null;
      setElapsed(nextStart + 0.01);
    } else {
      setPlaying(false);
      setReachedEnd(true);
      setElapsed(totalDuration);
    }
  }, [sceneIdx, sceneStarts, scenes.length, totalDuration]);

  const handleAudioLoadedMetadata = useCallback(() => {
    setAudioLoading(false);
    const el = audioRef.current;
    if (!el || !activeAudioEntry) return;
    if (pendingSeekRef.current !== null) {
      el.currentTime = Math.max(0, Math.min(activeAudioEntry.durationSec - 0.05, pendingSeekRef.current));
      pendingSeekRef.current = null;
    } else if (sceneRelSec > 0.25 && sceneRelSec < activeAudioEntry.durationSec - 0.25) {
      el.currentTime = sceneRelSec;
    }
    el.playbackRate = speed;
    el.muted = muted;
    if (playing) {
      el.play().catch(() => {
        // Ignore abort errors
      });
    }
  }, [activeAudioEntry, muted, playing, sceneRelSec, speed]);

  const jumpToScene = useCallback(
    (idx: number) => {
      if (idx < 0 || idx >= scenes.length) return;
      lastSpokenSceneRef.current = null;
      pendingSeekRef.current = 0;
      if (loadedAudioSceneRef.current === scenes[idx].id && audioRef.current) {
        audioRef.current.currentTime = 0;
      }
      setElapsed(sceneStarts[idx] + 0.01);
      if (idx === scenes.length - 1) setReachedEnd(true);
    },
    [sceneStarts, scenes],
  );

  const handleReplay = () => {
    lastSpokenSceneRef.current = null;
    pendingSeekRef.current = 0;
    if (loadedAudioSceneRef.current === scenes[0]?.id && audioRef.current) {
      audioRef.current.currentTime = 0;
    }
    setElapsed(0);
    setPlaying(true);
  };

  const handleTogglePlay = () => {
    if (elapsed >= totalDuration - 0.1) {
      handleReplay();
    } else {
      setPlaying((p) => !p);
    }
  };

  const handleScrub = (pct: number) => {
    const nextSec = Math.max(0, Math.min(totalDuration, pct * totalDuration));
    let targetIdx = 0;
    for (let i = 0; i < scenes.length; i++) {
      if (nextSec >= sceneStarts[i]) targetIdx = i;
    }
    const rel = Math.max(0, nextSec - (sceneStarts[targetIdx] ?? 0));
    lastSpokenSceneRef.current = null;
    if (loadedAudioSceneRef.current === scenes[targetIdx]?.id && audioRef.current?.readyState) {
      audioRef.current.currentTime = rel;
      pendingSeekRef.current = null;
    } else {
      pendingSeekRef.current = rel;
    }
    setElapsed(nextSec);
    if (nextSec >= totalDuration * 0.96) setReachedEnd(true);
  };

  const handleBeatClick = (beatAt: number) => {
    if (!activeScene) return;
    const rel = beatAt * activeScene.durationSec + 0.05;
    const targetSec = (sceneStarts[sceneIdx] ?? 0) + rel;
    if (loadedAudioSceneRef.current === activeScene.id && audioRef.current?.readyState) {
      audioRef.current.currentTime = rel;
      pendingSeekRef.current = null;
    } else {
      pendingSeekRef.current = rel;
    }
    setElapsed(Math.min(totalDuration, targetSec));
  };

  if (!activeScene) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-ink-muted">
        אין סרטון זמין לחדר זה.
      </div>
    );
  }

  const globalPct = totalDuration > 0 ? Math.min(100, (elapsed / totalDuration) * 100) : 0;

  return (
    <div dir="rtl" className="mx-auto flex w-full max-w-5xl flex-col gap-2">
      {/* Hidden pre-generated studio audio element */}
      <audio
        ref={audioRef}
        preload="auto"
        onLoadedMetadata={handleAudioLoadedMetadata}
        onCanPlay={() => setAudioLoading(false)}
        onEnded={handleAudioEnded}
      />

      {/* Header meta bar (native dark monitor interior) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <h3 className="text-sm font-bold text-white sm:text-base">{video.titleHe}</h3>
          <span className="rounded-md border border-sky-400/40 bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
            {video.isBespoke ? 'סרטון הסבר מונפש' : 'מצגת הסבר מונפשת'}
          </span>
          {hasSavedAudio && (
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/40 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">
              <Headphones className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>שמע עברי שמור</span>
            </span>
          )}
          <span className="text-[11px] text-slate-400 tabular-nums">
            {scenes.length} סצנות · {formatMMSS(totalDuration)}
          </span>
        </div>

        <div className="inline-flex items-center gap-1 rounded-md border border-emerald-400/35 bg-emerald-950/60 px-2 py-1 text-[10px] font-semibold text-emerald-300">
          <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>ללא ספוילרים לשאלות</span>
        </div>
      </div>

      {/* Cinema viewport */}
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-xl">
        {/* Scene top label */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 bg-slate-900/90 px-3.5 py-1.5 text-xs text-slate-300">
          <div className="flex items-center gap-2">
            <span className="rounded bg-accent px-1.5 py-0.5 font-mono text-[10px] font-bold text-white tabular-nums">
              {sceneIdx + 1}/{scenes.length}
            </span>
            <span className="font-bold text-white">{activeScene.titleHe}</span>
            {audioLoading && activeAudioEntry?.url && (
              <span className="text-[10px] text-sky-300">טוען שמע...</span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {!hasMotion(activeScene.id) && activeScene.beats.map((b, idx) => (
              <button
                key={b.labelHe}
                type="button"
                onClick={() => handleBeatClick(b.at)}
                className={`cursor-pointer rounded px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                  idx === beatIndex
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-200'
                }`}
              >
                {b.labelHe}
              </button>
            ))}
          </div>
        </div>

        {/* Visual stage */}
        <div className="min-h-[175px] w-full bg-gradient-to-b from-slate-950 via-slate-950 to-slate-900 sm:min-h-[190px]">
          {hasMotion(activeScene.id) ? (
            <div className="flex flex-col gap-2 p-2 lg:flex-row">
              <div className="min-w-0 flex-1">
                <MotionStage sceneId={activeScene.id} progress={sceneProgress} />
                <p className="min-h-12 px-2 py-2 text-center text-base font-semibold text-slate-100">
                  {captionAt(activeScene.id, sceneProgress)}
                </p>
              </div>
              <aside className="shrink-0 rounded-xl border border-amber-400/40 bg-slate-900 p-3 lg:w-60">
                <h4 className="mb-2 text-sm font-bold text-amber-300">לוח החוקים</h4>
                <ol className="space-y-2 text-xs leading-relaxed text-slate-100">
                  {rulesAt(activeScene.id, sceneProgress).map((rule, i) => (
                    <li key={rule} className="rounded-lg bg-slate-800 p-2">
                      {i + 1}. <bdi>{rule}</bdi>
                    </li>
                  ))}
                </ol>
              </aside>
            </div>
          ) : (
          <StageVisuals
            scene={activeScene}
            beatIndex={beatIndex}
            progress={sceneProgress}
            reducedMotion={reducedMotion}
          />
          )}
        </div>

        {gated && checkpoint && activeScene && (
          <div className="p-3" ref={(el) => el?.scrollIntoView({block: 'nearest'})}>
            <CheckpointCard
              key={activeScene.id}
              checkpoint={checkpoint}
              onPass={() => {
                setPassed((prev) => new Set(prev).add(activeScene.id));
                setPlaying(true);
              }}
            />
          </div>
        )}

        {/* Subtitles box */}
        {!hasMotion(activeScene.id) && (
        <div className="border-t border-slate-800/90 bg-slate-900/95 px-3.5 py-2 sm:px-5">
          <p className="text-[12.5px] leading-5 text-slate-100">
            <IsolatedProse
              text={activeScene.narrationHe}
              enTerms={activeScene.enTerms}
              ltrClassName="font-semibold text-sky-300"
            />
          </p>
        </div>
        )}

        {/* Player controls bar */}
        <div className="space-y-1.5 border-t border-slate-800 bg-slate-950 px-3.5 py-2">
          {/* Scrubber with chapter markers */}
          <div className="relative flex items-center" dir="ltr">
            <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div className="h-full bg-accent" style={{width: `${globalPct}%`}} />
              {sceneStarts.slice(1).map((st, idx) => (
                <span
                  key={idx}
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 w-0.5 bg-slate-950/90"
                  style={{left: `${(st / totalDuration) * 100}%`}}
                />
              ))}
            </div>
            <input
              type="range"
              min={0}
              max={1000}
              value={Math.round(globalPct * 10)}
              onChange={(e) => handleScrub(Number(e.target.value) / 1000)}
              aria-label="סרגל זמן של הסרטון"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={playing ? 'השהה סרטון' : 'נגן סרטון'}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-3.5 py-1.5 font-bold text-white hover:bg-accent-hover"
              >
                {playing ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>השהה</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {elapsed >= totalDuration - 0.1
                        ? 'צפה שוב'
                        : elapsed > 0
                          ? 'המשך'
                          : 'נגן עם שמע'}
                    </span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleReplay}
                aria-label="הפעל מההתחלה"
                className="cursor-pointer rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={sceneIdx <= 0}
                onClick={() => jumpToScene(sceneIdx - 1)}
                aria-label="סצנה קודמת"
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-300 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">קודם</span>
              </button>

              <button
                type="button"
                disabled={sceneIdx >= scenes.length - 1}
                onClick={() => jumpToScene(sceneIdx + 1)}
                aria-label="סצנה הבאה"
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-300 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span className="hidden sm:inline">הבא</span>
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <Ltr className="mr-1 font-mono text-[11px] text-slate-400 tabular-nums">
                {formatMMSS(elapsed)} / {formatMMSS(totalDuration)}
              </Ltr>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Speed selector */}
              <div
                className="flex items-center gap-0.5 rounded-lg border border-slate-700 bg-slate-900 p-0.5"
                dir="ltr"
              >
                {SPEEDS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpeed(s)}
                    className={`cursor-pointer rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                      speed === s ? 'bg-accent text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>

              {activeAudioEntry?.url ? (
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? 'בטל השתקה' : 'השתק שמע'}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                    !muted
                      ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                      : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                  }`}
                >
                  {muted ? (
                    <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">{muted ? 'מושתק' : 'שמע פעיל'}</span>
                </button>
              ) : (
                speechSupported && (
                  <button
                    type="button"
                    onClick={() => setTtsOn((v) => !v)}
                    aria-label={ttsOn ? 'כבה קריינות דפדפן' : 'הפעל קריינות דפדפן בעברית'}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                      ttsOn
                        ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                        : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    {ttsOn ? (
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span className="hidden sm:inline">{ttsOn ? 'קריינות פעילה' : 'קריינות'}</span>
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Chapter selector */}
      <div className="flex flex-wrap items-center gap-1">
        {scenes.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            onClick={() => jumpToScene(idx)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors ${
              idx === sceneIdx
                ? 'border-sky-400 bg-sky-500/25 text-white'
                : 'border-slate-700 bg-slate-900/85 text-slate-300 hover:border-slate-500 hover:text-white'
            }`}
          >
            <span className="font-mono tabular-nums">{idx + 1}</span>
            <span className="max-w-[180px] truncate">{s.titleHe}</span>
          </button>
        ))}
      </div>

      {/* Key takeaway card + zero-spoiler assurance */}
      <div className="grid grid-cols-1 gap-2 md:grid-cols-[1fr_auto]">
        <div className={`rounded-xl border border-sky-400/30 bg-slate-900/90 px-3 py-2 text-[11.5px] leading-snug text-slate-100 ${hasMotion(activeScene.id) ? 'invisible' : ''}`}>
          <span className="font-bold text-sky-300">כלל זהב מסצנה זו: </span>
          <IsolatedProse
            text={activeScene.takeawayHe}
            enTerms={activeScene.enTerms}
            ltrClassName="font-semibold text-sky-200"
          />
          <p className="mt-0.5 text-[10.5px] text-slate-400">{video.zeroSpoilerNoteHe}</p>
        </div>

        <div className="flex flex-row items-center justify-center gap-2 md:flex-col">
          {allBlocksCompleted ? (
            <div className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-950/60 px-3 py-1.5 text-[11px] font-bold text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>הלמידה בחדר הושלמה</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={onMarkAllCompleted}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{reachedEnd ? 'סיימתי לצפות — סמן כהושלם' : 'סמן למידה בחדר כהושלמה'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onSwitchToCards}
            className="cursor-pointer rounded-xl border border-slate-700 bg-slate-900 px-3 py-1 text-[10.5px] font-semibold text-slate-200 hover:border-slate-500 hover:bg-slate-800 hover:text-white"
          >
            פתח כרטיסיות טקסט ושקפי PDF
          </button>
        </div>
      </div>
    </div>
  );
}
