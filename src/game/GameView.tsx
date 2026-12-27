import {Component, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {
  ArrowUpDown,
  Compass,
  Menu,
  MousePointerClick,
  Zap,
} from 'lucide-react';
import {Ltr} from '../components/Ltr';
import type {Challenge, ExamWing, LoadedContent, SlideRef, TeachingBlock} from '../content/types';
import type {ExamAttemptRecord, GlossaryEntry, SaveSettings, SaveState} from '../state/saveStore';
import {getPastExamLinks} from './examEngine';
import {FloorPlan2D} from './FloorPlan2D';
import {GlossaryModal} from './GlossaryModal';
import {buildReviewRoomData, computeMasteryMap, type TeleportTarget} from './mastery';
import {MasteryMapModal} from './mastery/MasteryMapModal';
import {ReviewRoomModal} from './mastery/ReviewRoomModal';
import {ExamHallModal} from './penthouse/ExamHallModal';
import {PastExamsWallModal} from './penthouse/PastExamsWallModal';
import {DoorRiddleModal} from './stations/DoorRiddleModal';
import {GuardianModal} from './stations/GuardianModal';
import {WorkshopModal} from './stations/WorkshopModal';
import {TaskStationModal} from './tasks/TaskStationModal';
import type {ResolvedWeakSpot} from './weakSpots';
import {
  generateFloorLayout,
  generatePenthouseLayout,
  getNextHintTarget,
  type StationSpec,
} from './layout';
import {LectureTerminalModal} from './LectureTerminalModal';
import {
  getDoorRiddleStatus,
  getGuardianStatus,
  getLearnStatus,
  getTaskStatus,
} from './locks';
import {hasBespokeLessonVideo} from './lessons/floor00Videos';
import type {MonitorNavItem} from './InWorldMonitorFrame';
import {Minimap} from './Minimap';
import {NarrativeOverlay} from './NarrativeOverlay';
import {PauseMenu} from './PauseMenu';
import {
  playDoorUnlockWhoosh,
  playElevatorArrive,
  playElevatorRide,
  playErrorThud,
  playGuardianFanfare,
  playPowerUpSurge,
  playUiTick,
  playVideoCompleteChime,
} from './soundEffects';
import type {ElevatorRideState} from './scene/PhysicalElevator3D';
import {TouchJoystick} from './TouchJoystick';
import {buildGlossaryEntriesForBlock} from './terminalUtils';

const LazyBuildingScene = lazy(() => import('./scene/BuildingScene'));

function checkWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

class SceneErrorBoundary extends Component<
  {fallback: ReactNode; onError: () => void; children: ReactNode},
  {hasError: boolean}
> {
  state = {hasError: false};

  static getDerivedStateFromError() {
    return {hasError: true};
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function normalizeAngleDiff(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function GameView({
  content,
  save,
  initialFloor = 0,
  onFloorChange,
  onMarkNarrativeSeen,
  onCompleteTeachingBlock,
  onRecordGlossaryTerms,
  onToggleSkipLearn,
  onCompleteLevel,
  onPassChallenge,
  onFailChallenge,
  onRoomCleared,
  onGuardianCleared,
  onRecordExamAttempt,
  onUpdateSettings,
  onExportSave,
  onImportJson,
  onResetSave,
  onExitToExplorer,
}: {
  content: LoadedContent;
  save: SaveState;
  initialFloor?: number;
  onFloorChange: (floorNumber: number) => void;
  onMarkNarrativeSeen: (floorNumber: number) => void;
  onCompleteTeachingBlock: (tbId: string) => void;
  onRecordGlossaryTerms: (entries: Omit<GlossaryEntry, 'metAt'>[]) => void;
  onToggleSkipLearn: (roomId: string, skipped: boolean) => void;
  onCompleteLevel: (
    levelId: string,
    payload: {stars: 1 | 2 | 3; mistakes: number; timeMs: number; xpReward: number},
  ) => void;
  onPassChallenge: (challenge: Challenge, score: number, xpReward?: number) => void;
  onFailChallenge: (
    challenge: Challenge,
    score: number,
    weakSpots: ResolvedWeakSpot[],
  ) => void;
  onRoomCleared: (roomId: string) => void;
  onGuardianCleared: (floorNumber: number) => void;
  onRecordExamAttempt: (record: Omit<ExamAttemptRecord, 'id' | 'timestamp'>) => void;
  onUpdateSettings: (patch: Partial<SaveSettings>) => void;
  onExportSave: () => void;
  onImportJson: (raw: string) => {ok: true} | {ok: false; error: string};
  onResetSave: () => void;
  onExitToExplorer: () => void;
}) {
  const [webglAvailable, setWebglAvailable] = useState(() => checkWebGLSupport());
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );
  const [isTouchDevice] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window
      : false,
  );

  const [currentFloor, setCurrentFloor] = useState(initialFloor);
  const [activeStation, setActiveStation] = useState<StationSpec | null>(null);
  const [nearbyStation, setNearbyStation] = useState<StationSpec | null>(null);
  const [hoveredStation, setHoveredStation] = useState<StationSpec | null>(null);
  const [chainToast, setChainToast] = useState<{title: string; subtitle: string} | null>(null);
  const [elevatorDoorsOpen, setElevatorDoorsOpen] = useState(false);
  const [elevatorTeleportNonce, setElevatorTeleportNonce] = useState(0);
  const [elevatorRide, setElevatorRide] = useState<ElevatorRideState>({
    phase: 'idle',
    fromFloor: initialFloor,
    toFloor: initialFloor,
    displayFloor: initialFloor,
  });
  const elevatorTimersRef = useRef<number[]>([]);
  const clearElevatorTimers = useCallback(() => {
    for (const id of elevatorTimersRef.current) {
      window.clearTimeout(id);
      window.clearInterval(id);
    }
    elevatorTimersRef.current = [];
  }, []);
  useEffect(() => clearElevatorTimers, [clearElevatorTimers]);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [masteryOpen, setMasteryOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [pastExamsOpen, setPastExamsOpen] = useState(false);
  const [workshopInitialChallengeId, setWorkshopInitialChallengeId] = useState<string | undefined>(
    undefined,
  );
  const [pointerLocked, setPointerLocked] = useState(false);
  const [touchMove, setTouchMove] = useState({x: 0, y: 0});
  const [narrativeDismissedLocal, setNarrativeDismissedLocal] = useState<Record<number, boolean>>({});
  const [learnJump, setLearnJump] = useState<{
    blockId?: string;
    slide?: {ref: SlideRef; page: number} | null;
  } | null>(null);

  useEffect(() => {
    setCurrentFloor(initialFloor);
  }, [initialFloor]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Always stay in 3D when WebGL is available (2D mode hidden per user request)
  const is2DMode = !webglAvailable;

  const floorData = useMemo(
    () =>
      currentFloor === content.building.exam_floor.floor
        ? null
        : content.getFloor(currentFloor) ?? content.building.floors[0] ?? null,
    [content, currentFloor],
  );

  const layout = useMemo(() => {
    if (currentFloor === content.building.exam_floor.floor) {
      return generatePenthouseLayout(content.building.exam_floor);
    }
    return generateFloorLayout(floorData ?? content.building.floors[0]);
  }, [content.building, currentFloor, floorData]);

  const [playerPose, setPlayerPose] = useState(() => ({
    x: layout.spawn.x,
    z: layout.spawn.z,
    yaw: layout.spawn.yaw,
  }));

  useEffect(() => {
    if (elevatorRide.phase === 'idle') {
      setPlayerPose({x: layout.spawn.x, z: layout.spawn.z, yaw: layout.spawn.yaw});
    }
    setNearbyStation(null);
    setHoveredStation(null);
  }, [elevatorRide.phase, layout]);

  const showChainReaction = useCallback((title: string, subtitle: string) => {
    setChainToast({title, subtitle});
  }, []);

  const prevCompletedLearnRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const prev = prevCompletedLearnRef.current;
    const next = new Set<string>();
    let newlyClearedRoom = false;
    for (const room of floorData?.rooms ?? []) {
      const status = getLearnStatus(room.stations.learn, save);
      if (status.complete) {
        next.add(room.room_id);
        if (prev.size > 0 || activeStation?.kind === 'learn') {
          if (!prev.has(room.room_id) && activeStation?.roomId === room.room_id) {
            newlyClearedRoom = true;
          }
        }
      }
    }
    prevCompletedLearnRef.current = next;
    if (newlyClearedRoom) {
      playVideoCompleteChime(save.settings.sound);
      showChainReaction('השיעור הושלם!', 'הכבל הירוק אל מסכי המשימה בחדר נדלק — אפשר להתחיל.');
    }
  }, [activeStation?.kind, activeStation?.roomId, floorData?.rooms, save, showChainReaction]);

  useEffect(() => {
    if (!chainToast) return;
    const id = window.setTimeout(() => setChainToast(null), 5000);
    return () => window.clearTimeout(id);
  }, [chainToast]);

  const hintTarget = useMemo(
    () => getNextHintTarget(layout, floorData, save),
    [layout, floorData, save],
  );

  const mastery = useMemo(() => computeMasteryMap(content, save), [content, save]);
  const reviewData = useMemo(
    () => buildReviewRoomData(content, save, mastery),
    [content, save, mastery],
  );
  const pastExams = useMemo(() => getPastExamLinks(content), [content]);

  const showNarrative =
    elevatorRide.phase === 'idle' &&
    floorData !== null &&
    !save.seenNarratives.includes(floorData.floor) &&
    !narrativeDismissedLocal[floorData.floor];

  const isOverlayOpen = Boolean(
    activeStation ||
      pauseOpen ||
      glossaryOpen ||
      masteryOpen ||
      reviewOpen ||
      pastExamsOpen ||
      showNarrative,
  );

  // Immediately refocus canvas and re-lock mouse when exiting any modal/screen
  const refocusCanvas = useCallback(() => {
    if (typeof document === 'undefined' || is2DMode) return;
    const canvas = document.querySelector('canvas');
    if (!canvas) return;
    try {
      canvas.focus({preventScroll: true});
    } catch {
      // Ignore focus errors
    }
    try {
      if (document.pointerLockElement !== canvas) {
        const res = canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
        res?.catch?.(() => {
          // Browser may require direct gesture; canvas focus already applied
        });
      }
    } catch {
      // Ignore pointer lock restrictions cleanly
    }
  }, [is2DMode]);

  const prevOverlayOpenRef = useRef(isOverlayOpen);
  useEffect(() => {
    const wasOpen = prevOverlayOpenRef.current;
    prevOverlayOpenRef.current = isOverlayOpen;
    if (wasOpen && !isOverlayOpen) {
      const id = window.setTimeout(() => {
        refocusCanvas();
      }, 30);
      return () => window.clearTimeout(id);
    }
  }, [isOverlayOpen, refocusCanvas]);

  const handleDismissNarrative = useCallback(() => {
    if (!floorData) return;
    setNarrativeDismissedLocal((prev) => ({...prev, [floorData.floor]: true}));
    onMarkNarrativeSeen(floorData.floor);
    refocusCanvas();
  }, [floorData, onMarkNarrativeSeen, refocusCanvas]);

  const handleToggleElevatorDoors = useCallback(() => {
    if (elevatorRide.phase !== 'idle') return;
    setElevatorDoorsOpen((prev) => {
      const next = !prev;
      if (next) {
        playDoorUnlockWhoosh(save.settings.sound);
      } else {
        playUiTick(save.settings.sound);
      }
      return next;
    });
  }, [elevatorRide.phase, save.settings.sound]);

  const handleGoToElevator = useCallback(() => {
    if (elevatorRide.phase !== 'idle') return;
    if (!elevatorDoorsOpen) {
      setElevatorDoorsOpen(true);
      playDoorUnlockWhoosh(save.settings.sound);
    }
    setElevatorTeleportNonce((n) => n + 1);
  }, [elevatorDoorsOpen, elevatorRide.phase, save.settings.sound]);

  const handleSelectFloor = useCallback(
    (floorNumber: number) => {
      if (elevatorRide.phase !== 'idle') return;
      setActiveStation(null);
      if (floorNumber === currentFloor) {
        handleToggleElevatorDoors();
        return;
      }
      clearElevatorTimers();
      const from = currentFloor;
      const goingUp = floorNumber > from;
      setElevatorDoorsOpen(false);
      setElevatorRide({
        phase: 'closing',
        fromFloor: from,
        toFloor: floorNumber,
        displayFloor: from,
      });
      playElevatorRide(save.settings.sound, goingUp);

      const startRideId = window.setTimeout(() => {
        setElevatorRide({
          phase: 'riding',
          fromFloor: from,
          toFloor: floorNumber,
          displayFloor: from,
        });

        const diff = Math.abs(floorNumber - from);
        if (diff > 0) {
          const stepMs = Math.max(85, Math.min(260, Math.round(760 / diff)));
          let step = 0;
          const tickId = window.setInterval(() => {
            step += 1;
            const nextDisplay = goingUp ? from + step : from - step;
            if (step >= diff) {
              window.clearInterval(tickId);
              setElevatorRide((prev) => ({...prev, displayFloor: floorNumber}));
            } else {
              setElevatorRide((prev) => ({...prev, displayFloor: nextDisplay}));
            }
          }, stepMs);
          elevatorTimersRef.current.push(tickId);
        }
      }, 420);

      const swapFloorId = window.setTimeout(() => {
        setCurrentFloor(floorNumber);
        onFloorChange(floorNumber);
        setElevatorRide({
          phase: 'riding',
          fromFloor: from,
          toFloor: floorNumber,
          displayFloor: floorNumber,
        });
      }, 1180);

      const openDoorsId = window.setTimeout(() => {
        playElevatorArrive(save.settings.sound);
        setElevatorDoorsOpen(true);
        setElevatorRide({
          phase: 'opening',
          fromFloor: from,
          toFloor: floorNumber,
          displayFloor: floorNumber,
        });
      }, 1520);

      const finishId = window.setTimeout(() => {
        setElevatorRide({
          phase: 'idle',
          fromFloor: floorNumber,
          toFloor: floorNumber,
          displayFloor: floorNumber,
        });
      }, 2180);

      elevatorTimersRef.current.push(startRideId, swapFloorId, openDoorsId, finishId);
    },
    [
      clearElevatorTimers,
      currentFloor,
      elevatorRide.phase,
      handleToggleElevatorDoors,
      onFloorChange,
      save.settings.sound,
    ],
  );

  const handleInteractStation = useCallback(
    (station: StationSpec) => {
      if (station.kind === 'elevator') {
        handleToggleElevatorDoors();
        return;
      }
      setActiveStation(station);
    },
    [handleToggleElevatorDoors],
  );

  const handleCompleteLearnRoom = useCallback(
    (roomId: string, blocks: TeachingBlock[]) => {
      let newlyCompleted = false;
      for (const b of blocks) {
        const entries = buildGlossaryEntriesForBlock(b, roomId);
        if (entries.length > 0) onRecordGlossaryTerms(entries);
        if (!save.completedTeachingBlocks.includes(b.id)) {
          onCompleteTeachingBlock(b.id);
          newlyCompleted = true;
        }
      }
      if (newlyCompleted) {
        playVideoCompleteChime(save.settings.sound);
        showChainReaction('הסרטון הושלם!', 'הכבל הירוק אל מכונות המיון נדלק — אפשר לשחק בחדר.');
      }
    },
    [onCompleteTeachingBlock, onRecordGlossaryTerms, save.completedTeachingBlocks, save.settings.sound, showChainReaction],
  );

  const handleCompleteInWorldLevel = useCallback(
    (
      levelId: string,
      payload: {stars: 1 | 2 | 3; mistakes: number; timeMs: number; xpReward: number},
    ) => {
      onCompleteLevel(levelId, payload);
      playPowerUpSurge(save.settings.sound);
      showChainReaction('המשימה הושלמה!', 'זרם האנרגיה התקדם בכבל הירוק אל התחנה הבאה.');
    },
    [onCompleteLevel, save.settings.sound, showChainReaction],
  );

  const handlePassInWorldChallenge = useCallback(
    (ch: Challenge, score: number, xpReward?: number) => {
      onPassChallenge(ch, score, xpReward);
      playPowerUpSurge(save.settings.sound);
    },
    [onPassChallenge, save.settings.sound],
  );

  const handleRoomClearedInWorld = useCallback(
    (roomId: string) => {
      onRoomCleared(roomId);
      playDoorUnlockWhoosh(save.settings.sound);
      showChainReaction('הדלת נפתחה!', 'הכבל הירוק הגיע לשער — אפשר לעבור לחדר הבא.');
    },
    [onRoomCleared, save.settings.sound, showChainReaction],
  );

  const isLiveInWorldStation = useCallback(
    (station: StationSpec | null) => {
      if (!station || is2DMode) return false;
      if (station.kind === 'learn' || station.kind === 'door_riddle') return true;
      if (station.kind === 'task') {
        const lvlId = station.itemIds[0] ?? '';
        const lvl = content.getLevel(lvlId);
        return lvl?.renderer === 'router';
      }
      return false;
    },
    [content, is2DMode],
  );

  // Keyboard shortcuts for Esc / P / E (narrative & overlays)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.code === 'Escape') {
        if (masteryOpen || reviewOpen || pastExamsOpen) {
          // Modals handle their own capture-phase Escape
          return;
        } else if (glossaryOpen) {
          setGlossaryOpen(false);
        } else if (activeStation) {
          // All station & exam hall modals handle their own capture-phase Escape
          return;
        } else if (showNarrative) {
          handleDismissNarrative();
        } else if (pauseOpen) {
          setPauseOpen(false);
        } else {
          setPauseOpen(true);
        }
      } else if (
        e.code === 'KeyP' &&
        !activeStation &&
        !glossaryOpen &&
        !masteryOpen &&
        !reviewOpen &&
        !pastExamsOpen &&
        !showNarrative
      ) {
        setPauseOpen((prev) => !prev);
      } else if (showNarrative && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        handleDismissNarrative();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeStation,
    pauseOpen,
    glossaryOpen,
    masteryOpen,
    reviewOpen,
    pastExamsOpen,
    showNarrative,
    handleDismissNarrative,
  ]);

  const {mechanicByLevelId, audioRoomIds} = useMemo(() => {
    const labelMap: Record<string, string> = {
      router: 'מסוע מיון',
      cutter: 'חותך טוקנים',
      steps: 'סימולציית צעדים',
      slots: 'בניית רצף',
      table: 'מילוי טבלאות',
      color: 'צביעת גרף',
    };
    const byLvl: Record<string, string> = {};
    const audioRooms: Record<string, boolean> = {};
    for (const floor of content.building.floors) {
      for (const room of floor.rooms) {
        if (hasBespokeLessonVideo(room.room_id)) {
          audioRooms[room.room_id] = true;
        }
        for (const lvlId of room.stations.tasks) {
          const lvl = content.getLevel(lvlId);
          if (!lvl) continue;
          const label = labelMap[lvl.renderer];
          if (label) {
            byLvl[lvlId] = label;
          }
        }
      }
    }
    return {mechanicByLevelId: byLvl, audioRoomIds: audioRooms};
  }, [content]);

  const activeRoom = useMemo(() => {
    if (!activeStation?.roomId) return null;
    return content.getRoom(activeStation.roomId) ?? null;
  }, [activeStation, content]);

  const focusedStation = useMemo(() => {
    if (!activeStation || showNarrative) return null;
    return ['learn', 'task', 'door_riddle', 'workshop', 'guardian'].includes(activeStation.kind)
      ? activeStation
      : null;
  }, [activeStation, showNarrative]);

  const roomNavItems = useMemo<MonitorNavItem[]>(() => {
    if (!activeRoom) return [];
    const roomStations = layout.stations.filter((s) => s.roomId === activeRoom.room_id);
    const items: MonitorNavItem[] = [];
    for (const s of roomStations) {
      if (s.kind === 'learn') {
        items.push({
          station: s,
          label: 'סרטון הסבר',
          complete: getLearnStatus(s.itemIds, save).complete,
          active: activeStation?.id === s.id,
        });
      } else if (s.kind === 'task') {
        const suffix = (s.itemIds[0] ?? '').split('.').pop() ?? 'משימה';
        items.push({
          station: s,
          label: `משימה ${suffix}`,
          complete: getTaskStatus(s.itemIds[0] ?? '', save).complete,
          active: activeStation?.id === s.id,
        });
      } else if (s.kind === 'door_riddle') {
        items.push({
          station: s,
          label: 'חידת הדלת',
          complete: getDoorRiddleStatus(s.itemIds, s.minRequired ?? 1, save).complete,
          active: activeStation?.id === s.id,
        });
      } else if (s.kind === 'workshop') {
        const solved = s.itemIds.filter((id) => Boolean(save.challengeAttempts[id]?.passed)).length;
        items.push({
          station: s,
          label: 'סדנה',
          complete: s.itemIds.length > 0 && solved >= s.itemIds.length,
          active: activeStation?.id === s.id,
        });
      }
    }
    return items;
  }, [activeRoom, activeStation?.id, layout.stations, save]);

  const handleSelectMonitorStation = useCallback((st: StationSpec) => {
    setLearnJump(null);
    setWorkshopInitialChallengeId(undefined);
    setActiveStation(st);
  }, []);

  const activeLearnBlocks = useMemo<TeachingBlock[]>(() => {
    if (!activeStation || activeStation.kind !== 'learn') return [];
    return activeStation.itemIds
      .map((id) => content.getTeachingBlock(id))
      .filter((tb): tb is TeachingBlock => Boolean(tb));
  }, [activeStation, content]);

  const activeTaskLevel = useMemo(() => {
    if (!activeStation || activeStation.kind !== 'task') return null;
    const id = activeStation.itemIds[0];
    return id ? content.getLevel(id) ?? null : null;
  }, [activeStation, content]);

  const activeExamWing = useMemo<ExamWing | null>(() => {
    if (!activeStation || activeStation.kind !== 'exam_wing') return null;
    const wingId = activeStation.id.replace(/^exam::/, '');
    return (
      content.building.exam_floor.wings.find(
        (w) => w.id === wingId || w.id === activeStation.id,
      ) ?? null
    );
  }, [activeStation, content.building.exam_floor.wings]);

  const nearbyPromptStatus = useMemo(() => {
    if (!nearbyStation) return null;
    if (nearbyStation.kind === 'learn') {
      return getLearnStatus(nearbyStation.itemIds, save).labelHe;
    }
    if (nearbyStation.kind === 'task') {
      return getTaskStatus(nearbyStation.itemIds[0] ?? '', save).labelHe;
    }
    if (nearbyStation.kind === 'door_riddle') {
      return getDoorRiddleStatus(
        nearbyStation.itemIds,
        nearbyStation.minRequired ?? 1,
        save,
      ).labelHe;
    }
    if (nearbyStation.kind === 'workshop') {
      const done = nearbyStation.itemIds.filter((id) =>
        Boolean(save.challengeAttempts[id]?.passed),
      ).length;
      return `סדנה (רשות) · ${done}/${nearbyStation.itemIds.length}`;
    }
    if (nearbyStation.kind === 'guardian' && floorData) {
      return getGuardianStatus(floorData, save).labelHe;
    }
    if (nearbyStation.kind === 'elevator')
      return elevatorDoorsOpen ? 'היכנס ולחץ על קומה בקיר' : 'לחץ לפתיחת הדלתות';
    return 'תחנת בחינה';
  }, [elevatorDoorsOpen, nearbyStation, floorData, save]);

  const handleJumpToLearn = useCallback(
    (item: ResolvedWeakSpot, openSlide: boolean) => {
      let targetRoomId = item.roomId;
      if (!targetRoomId && item.teachingBlockId) {
        for (const f of content.building.floors) {
          const found = f.rooms.find((r) => r.stations.learn.includes(item.teachingBlockId!));
          if (found) {
            targetRoomId = found.room_id;
            break;
          }
        }
      }
      if (!targetRoomId) {
        targetRoomId = activeStation?.roomId ?? floorData?.rooms[0]?.room_id ?? undefined;
      }
      const targetRoom = targetRoomId ? content.getRoom(targetRoomId) : undefined;
      if (!targetRoom) return;

      const tb = item.teachingBlockId ? content.getTeachingBlock(item.teachingBlockId) : undefined;
      let slide: {ref: SlideRef; page: number} | null = null;
      if (openSlide && item.slideFile) {
        const matchedRef = tb?.slide_refs?.find((r) => r.file === item.slideFile);
        const page = item.slidePage ?? matchedRef?.pdf_pages?.[0] ?? 1;
        slide = {
          ref: matchedRef ?? {
            file: item.slideFile as SlideRef['file'],
            pdf_pages: [page],
            section_title: item.titleHe ?? item.slideFile,
          },
          page,
        };
      }

      setLearnJump({
        blockId: item.teachingBlockId ?? targetRoom.stations.learn[0],
        slide,
      });

      const existing = layout.stations.find(
        (s) => s.kind === 'learn' && s.roomId === targetRoom.room_id,
      );
      setActiveStation(
        existing ?? {
          id: `${targetRoom.room_id}::learn`,
          kind: 'learn',
          roomId: targetRoom.room_id,
          floor: currentFloor,
          titleHe: 'מסוף הרצאה',
          subtitleHe: `${targetRoom.stations.learn.length} בלוקי הוראה`,
          itemIds: [...targetRoom.stations.learn],
          x: 0,
          y: 0,
          z: 0,
          rotationY: 0,
          interactRadius: 2.8,
        },
      );
    },
    [activeStation?.roomId, content, currentFloor, floorData?.rooms, layout.stations],
  );

  const handleTeleport = useCallback(
    (target: TeleportTarget) => {
      const targetRoom = content.getRoom(target.roomId);
      if (!targetRoom) return;

      // Close mastery / review / exam overlays before opening destination station
      setMasteryOpen(false);
      setReviewOpen(false);
      setPastExamsOpen(false);
      setPauseOpen(false);
      setNarrativeDismissedLocal((prev) => ({...prev, [target.floor]: true}));
      onMarkNarrativeSeen(target.floor);
      setCurrentFloor(target.floor);
      onFloorChange(target.floor);

      if (target.kind === 'learn') {
        const tb = target.blockId ? content.getTeachingBlock(target.blockId) : undefined;
        let slide: {ref: SlideRef; page: number} | null = null;
        if (target.slideFile) {
          const matchedRef = tb?.slide_refs?.find((r) => r.file === target.slideFile);
          const page = target.slidePage ?? matchedRef?.pdf_pages?.[0] ?? 1;
          slide = {
            ref: matchedRef ?? {
              file: target.slideFile as SlideRef['file'],
              pdf_pages: [page],
              section_title: tb?.title_he ?? target.slideFile,
            },
            page,
          };
        }
        setLearnJump({
          blockId: target.blockId ?? targetRoom.stations.learn[0],
          slide,
        });
        setWorkshopInitialChallengeId(undefined);
        setActiveStation({
          id: `${targetRoom.room_id}::learn`,
          kind: 'learn',
          roomId: targetRoom.room_id,
          floor: target.floor,
          titleHe: 'מסוף הרצאה',
          subtitleHe: `${targetRoom.stations.learn.length} בלוקי הוראה`,
          itemIds: [...targetRoom.stations.learn],
          x: 0,
          y: 0,
          z: 0,
          rotationY: 0,
          interactRadius: 2.8,
        });
        return;
      }

      if (target.kind === 'task' && target.levelId) {
        const lvl = content.getLevel(target.levelId);
        if (!lvl) return;
        setLearnJump(null);
        setWorkshopInitialChallengeId(undefined);
        setActiveStation({
          id: `${targetRoom.room_id}::task::${lvl.id}`,
          kind: 'task',
          roomId: targetRoom.room_id,
          floor: target.floor,
          titleHe: lvl.title_he,
          subtitleHe: lvl.id,
          itemIds: [lvl.id],
          x: 0,
          y: 0,
          z: 0,
          rotationY: 0,
          interactRadius: 2.8,
        });
        return;
      }

      if (target.kind === 'workshop') {
        setLearnJump(null);
        setWorkshopInitialChallengeId(target.challengeId);
        setActiveStation({
          id: `${targetRoom.room_id}::workshop`,
          kind: 'workshop',
          roomId: targetRoom.room_id,
          floor: target.floor,
          titleHe: 'סדנת תרגול',
          subtitleHe: `${targetRoom.stations.workshop.length} אתגרים`,
          itemIds: [...targetRoom.stations.workshop],
          x: 0,
          y: 0,
          z: 0,
          rotationY: 0,
          interactRadius: 2.8,
        });
      }
    },
    [content, onFloorChange, onMarkNarrativeSeen],
  );

  // Relative bearing arrow angle in degrees (0 = straight ahead)
  const hintArrowAngleDeg = useMemo(() => {
    if (!hintTarget) return null;
    const dx = hintTarget.x - playerPose.x;
    const dz = hintTarget.z - playerPose.z;
    if (Math.hypot(dx, dz) < 0.8) return null;
    const targetYaw = Math.atan2(-dx, -dz);
    const rel = normalizeAngleDiff(playerPose.yaw - targetYaw);
    return (rel * 180) / Math.PI;
  }, [hintTarget, playerPose]);

  const masterySummary = useMemo(
    () => ({
      conceptCount: mastery.concepts.length,
      masteredConcepts: mastery.masteredConceptCount,
      trapCount: mastery.traps.length,
      triggeredTraps: mastery.triggeredTrapCount,
      readinessPercent: mastery.readinessPercent,
    }),
    [mastery],
  );
  const reviewCount =
    reviewData.missedChallenges.length +
    reviewData.triggeredTraps.length +
    reviewData.lowMasteryConcepts.length;

  const fallback2D = (
    <FloorPlan2D
      building={content.building}
      floorData={floorData}
      layout={layout}
      save={save}
      hintTarget={hintTarget}
      masterySummary={masterySummary}
      reviewCount={reviewCount}
      pastExams={pastExams}
      onInteractStation={handleInteractStation}
      onOpenElevator={handleGoToElevator}
      onOpenMasteryWall={() => setMasteryOpen(true)}
      onOpenReviewRoom={() => setReviewOpen(true)}
      onOpenPastExamsWall={() => setPastExamsOpen(true)}
    />
  );

  return (
    <div dir="rtl" className="relative h-screen w-screen overflow-hidden bg-slate-950">
      {/* Main viewport: 3D R3F (lazy) or complete 2D fallback */}
      {is2DMode ? (
        fallback2D
      ) : (
        <SceneErrorBoundary
          fallback={fallback2D}
          onError={() => setWebglAvailable(false)}
        >
          <Suspense
            fallback={
              <div className="flex h-full w-full items-center justify-center bg-slate-900 text-sm text-slate-200">
                טוען את מגדל המהדר בתלת־ממד...
              </div>
            }
          >
            <LazyBuildingScene
              building={content.building}
              content={content}
              floorData={floorData}
              layout={layout}
              save={save}
              paused={isOverlayOpen}
              focusedStation={focusedStation}
              hintStationId={hintTarget?.stationId ?? null}
              touchMove={touchMove}
              mechanicByLevelId={mechanicByLevelId}
              audioRoomIds={audioRoomIds}
              onNearbyStationChange={setNearbyStation}
              onHoveredStationChange={setHoveredStation}
              onInteractStation={handleInteractStation}
              onOpenSlidesFallback={handleInteractStation}
              onOpenRiddleFallback={handleInteractStation}
              onCompleteLearnRoom={handleCompleteLearnRoom}
              onCompleteLevel={handleCompleteInWorldLevel}
              onPassChallenge={handlePassInWorldChallenge}
              onRoomCleared={handleRoomClearedInWorld}
              onPoseChange={setPlayerPose}
              onPointerLockChange={setPointerLocked}
              elevatorDoorsOpen={elevatorDoorsOpen}
              elevatorRide={elevatorRide}
              elevatorTeleportNonce={elevatorTeleportNonce}
              onToggleElevatorDoors={handleToggleElevatorDoors}
              onSelectElevatorFloor={handleSelectFloor}
            />
          </Suspense>
        </SceneErrorBoundary>
      )}

      {/* Minimal top corner HUD (hidden while an in-world monitor or overlay is active) */}
      {!isOverlayOpen && !focusedStation && (
      <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-start justify-between gap-3 p-3 sm:p-4">
        {/* Floor identifier badge */}
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-amber-400/30 bg-[#070f1e]/92 px-3 py-2 text-white shadow-2xl">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-300/40 bg-amber-500/20 font-mono text-xs font-bold text-amber-200 tabular-nums">
            {String(layout.floor).padStart(2, '0')}
          </span>
          <div className="leading-tight">
            <div className="text-sm font-bold text-slate-50">{layout.placeHe}</div>
            <div className="text-[11px] text-sky-200/80">
              <Ltr>{layout.titleEn}</Ltr>
            </div>
          </div>
        </div>

        {/* Action controls */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={handleGoToElevator}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/30 bg-[#070f1e]/92 px-3 py-2 text-xs font-semibold text-amber-100 shadow-2xl hover:border-amber-300/60 hover:bg-[#0f1f3a]"
          >
            <ArrowUpDown className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            <span className="hidden sm:inline">מעלית</span>
          </button>

          <button
            type="button"
            onClick={() => setPauseOpen(true)}
            aria-label="פתח תפריט השהייה והגדרות"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/30 bg-[#070f1e]/92 px-3 py-2 text-xs font-semibold text-slate-100 shadow-2xl hover:border-amber-300/60 hover:bg-[#0f1f3a]"
          >
            <Menu className="h-4 w-4 text-amber-200" aria-hidden="true" />
            <span className="hidden sm:inline">תפריט</span>
          </button>
        </div>
      </div>
      )}

      {/* 3D-only spatial HUD: crosshair, hint compass arrow, minimap, interaction prompt, touch joystick */}
      {!is2DMode && !isOverlayOpen && (
        <>
          {/* Center reticle dot */}
          <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center">
            <div className="h-1.5 w-1.5 rounded-full bg-white/85 ring-2 ring-slate-950/60" />
          </div>

          {/* Where do I go next hint arrow */}
          {hintTarget && (
            <div className="pointer-events-none fixed top-4 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-2 rounded-xl border border-amber-300/35 bg-slate-950/88 px-3 py-2 text-xs text-amber-100 shadow-lg md:flex">
              <span
                className="inline-flex h-5 w-5 items-center justify-center text-amber-300"
                style={{
                  transform:
                    hintArrowAngleDeg !== null ? `rotate(${hintArrowAngleDeg}deg)` : undefined,
                }}
                aria-hidden="true"
              >
                <Compass className="h-4 w-4" />
              </span>
              <span className="max-w-[220px] truncate font-medium lg:max-w-xs">
                {hintTarget.labelHe}
              </span>
            </div>
          )}

          {/* Bottom-left minimap (stays clear of bottom-right interaction / joystick) */}
          <div className="fixed bottom-4 left-4 z-20">
            <Minimap
              layout={layout}
              save={save}
              playerPose={playerPose}
              hintTarget={hintTarget}
            />
          </div>

          {/* Chain-reaction banner when a completed screen activates the next one */}
          {chainToast && (
            <div className="pointer-events-none fixed top-20 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2.5 rounded-xl border border-emerald-400/60 bg-slate-950/92 px-4 py-2.5 text-emerald-100 shadow-2xl">
              <Zap className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              <div className="text-right leading-tight">
                <div className="text-xs font-bold text-emerald-300">{chainToast.title}</div>
                <div className="text-[11px] text-slate-200">{chainToast.subtitle}</div>
              </div>
            </div>
          )}

          {/* Hover or nearby station Hebrew interaction prompt */}
          {(() => {
            const target = hoveredStation ?? nearbyStation;
            if (!target) return null;
            if (isLiveInWorldStation(target)) {
              if (hoveredStation) return null;
              return (
                <div className="pointer-events-none fixed bottom-16 left-1/2 z-20 -translate-x-1/2 rounded-xl border border-emerald-400/40 bg-slate-950/85 px-3.5 py-2 text-center text-white shadow-lg">
                  <div className="text-xs font-bold text-emerald-300">{target.titleHe}</div>
                  <div className="text-[11px] text-slate-200">
                    {nearbyPromptStatus} · לחץ ישירות על הכפתורים בחדר
                  </div>
                </div>
              );
            }
            return (
              <div className="fixed bottom-20 left-1/2 z-30 -translate-x-1/2">
                <button
                  type="button"
                  onClick={() => handleInteractStation(target)}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-sky-400/60 bg-slate-950/92 px-4 py-2.5 text-white shadow-xl hover:bg-slate-900"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-md bg-sky-500 font-mono text-xs font-bold text-slate-950">
                    {hoveredStation ? '↗' : 'E'}
                  </span>
                  <div className="text-right leading-tight">
                    <div className="text-sm font-bold">{target.titleHe}</div>
                    <div className="text-[11px] text-sky-200">
                      {hoveredStation ? 'לחץ לפתיחה' : nearbyPromptStatus}
                    </div>
                  </div>
                </button>
              </div>
            );
          })()}

          {/* Compact keyboard control hint along bottom-right */}
          {!isTouchDevice && (
            <div className="pointer-events-none fixed bottom-4 right-4 z-20 hidden rounded-xl border border-white/15 bg-slate-950/82 px-3 py-2 text-[11px] text-slate-200 shadow-lg sm:flex sm:items-center sm:gap-2">
              <MousePointerClick className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
              <span>
                {pointerLocked ? 'מבט נעול פעיל (Esc)' : 'לחץ על הכפתורים בחדר · גרור למבט'} · <Ltr>WASD</Ltr> · <Ltr>E</Ltr>
              </span>
            </div>
          )}

          {/* Touch fallback virtual joystick */}
          {isTouchDevice && (
            <div className="fixed bottom-4 right-4 z-30">
              <TouchJoystick onChange={setTouchMove} />
            </div>
          )}
        </>
      )}

      {/* Overlays — pause rendering when any is open */}
      {showNarrative && floorData && (
        <NarrativeOverlay floor={floorData} onDismiss={handleDismissNarrative} />
      )}

      {!showNarrative && activeStation && activeStation.kind === 'learn' && activeRoom && (
        <LectureTerminalModal
          key={`${activeRoom.room_id}-${learnJump?.blockId ?? 'default'}-${learnJump?.slide?.page ?? ''}`}
          room={activeRoom}
          blocks={activeLearnBlocks}
          save={save}
          initialBlockId={learnJump?.blockId}
          initialSlide={learnJump?.slide ?? null}
          suspended={glossaryOpen}
          reducedMotion={save.settings.reducedMotion || prefersReducedMotion}
          onCompleteBlock={(tbId) => {
            onCompleteTeachingBlock(tbId);
          }}
          onRecordGlossaryTerms={onRecordGlossaryTerms}
          onToggleSkipLearn={onToggleSkipLearn}
          onOpenGlossary={() => setGlossaryOpen(true)}
          roomNavItems={roomNavItems}
          onSelectStation={handleSelectMonitorStation}
          onClose={() => {
            setLearnJump(null);
            setActiveStation(null);
          }}
        />
      )}

      {!showNarrative && activeStation && activeStation.kind === 'task' && activeTaskLevel && (
        <TaskStationModal
          level={activeTaskLevel}
          room={activeRoom}
          previousResult={save.levelResults[activeTaskLevel.id]}
          reducedMotion={save.settings.reducedMotion || prefersReducedMotion}
          roomNavItems={roomNavItems}
          onSelectStation={handleSelectMonitorStation}
          onCompleteLevel={(lvlId, payload) => {
            onCompleteLevel(lvlId, payload);
            playPowerUpSurge(save.settings.sound);
            showChainReaction('משימה הושלמה!', 'האות עבר בכבל הירוק אל לוח חידת הדלת.');
          }}
          onClose={() => setActiveStation(null)}
        />
      )}

      {!showNarrative && activeStation && activeStation.kind === 'door_riddle' && activeRoom && (
        <DoorRiddleModal
          room={activeRoom}
          content={content}
          save={save}
          roomNavItems={roomNavItems}
          onSelectStation={handleSelectMonitorStation}
          onPassChallenge={(ch, score) => {
            onPassChallenge(ch, score, ch.xp_reward);
            playPowerUpSurge(save.settings.sound);
          }}
          onFailChallenge={(ch, score, weakSpots) => {
            onFailChallenge(ch, score, weakSpots);
            playErrorThud(save.settings.sound);
          }}
          onRoomCleared={(roomId) => {
            onRoomCleared(roomId);
            playDoorUnlockWhoosh(save.settings.sound);
            showChainReaction('הדלת נפתחה!', 'שער החדר הורם והחדר הבא מוכן לכניסה.');
          }}
          onJumpToLearn={handleJumpToLearn}
          onClose={() => setActiveStation(null)}
        />
      )}

      {!showNarrative && activeStation && activeStation.kind === 'workshop' && activeRoom && (
        <WorkshopModal
          key={`${activeRoom.room_id}-${workshopInitialChallengeId ?? 'default'}`}
          room={activeRoom}
          content={content}
          save={save}
          initialChallengeId={workshopInitialChallengeId}
          roomNavItems={roomNavItems}
          onSelectStation={handleSelectMonitorStation}
          onPassChallenge={(ch, score, xp) => {
            onPassChallenge(ch, score, xp);
            playPowerUpSurge(save.settings.sound);
          }}
          onFailChallenge={(ch, score, weakSpots) => {
            onFailChallenge(ch, score, weakSpots);
            playErrorThud(save.settings.sound);
          }}
          onJumpToLearn={handleJumpToLearn}
          onClose={() => {
            setWorkshopInitialChallengeId(undefined);
            setActiveStation(null);
          }}
        />
      )}

      {!showNarrative && activeStation && activeStation.kind === 'guardian' && floorData && (
        <GuardianModal
          floor={floorData}
          content={content}
          save={save}
          onPassChallenge={(ch, score, xp) => {
            onPassChallenge(ch, score, xp);
            playPowerUpSurge(save.settings.sound);
          }}
          onFailChallenge={(ch, score, weakSpots) => {
            onFailChallenge(ch, score, weakSpots);
            playErrorThud(save.settings.sound);
          }}
          onGuardianCleared={(floorNum) => {
            onGuardianCleared(floorNum);
            playGuardianFanfare(save.settings.sound);
            showChainReaction('השומר הובס!', 'המעלית לקומה הבאה פתוחה עכשיו!');
          }}
          onJumpToLearn={handleJumpToLearn}
          onClose={() => setActiveStation(null)}
        />
      )}

      {!showNarrative && activeStation && activeStation.kind === 'exam_wing' && activeExamWing && (
        <ExamHallModal
          wing={activeExamWing}
          content={content}
          save={save}
          reducedMotion={save.settings.reducedMotion || prefersReducedMotion}
          onRecordExamAttempt={onRecordExamAttempt}
          onTeleport={handleTeleport}
          onClose={() => setActiveStation(null)}
        />
      )}

      {!showNarrative && masteryOpen && (
        <MasteryMapModal
          content={content}
          save={save}
          onTeleport={handleTeleport}
          onOpenReviewRoom={() => {
            setMasteryOpen(false);
            setReviewOpen(true);
          }}
          onClose={() => setMasteryOpen(false)}
        />
      )}

      {!showNarrative && reviewOpen && (
        <ReviewRoomModal
          content={content}
          save={save}
          onPassChallenge={onPassChallenge}
          onFailChallenge={onFailChallenge}
          onTeleport={handleTeleport}
          onOpenMasteryMap={() => {
            setReviewOpen(false);
            setMasteryOpen(true);
          }}
          onClose={() => setReviewOpen(false)}
        />
      )}

      {!showNarrative && pastExamsOpen && (
        <PastExamsWallModal
          content={content}
          onClose={() => setPastExamsOpen(false)}
        />
      )}

      {!showNarrative && pauseOpen && (
        <PauseMenu
          save={save}
          webglAvailable={webglAvailable}
          masterySummary={masterySummary}
          onUpdateSettings={onUpdateSettings}
          onExportSave={onExportSave}
          onImportJson={onImportJson}
          onResetSave={onResetSave}
          onOpenMasteryMap={() => {
            setPauseOpen(false);
            setMasteryOpen(true);
          }}
          onOpenGlossary={() => {
            setPauseOpen(false);
            setGlossaryOpen(true);
          }}
          onResume={() => {
            setPauseOpen(false);
            refocusCanvas();
          }}
          onExitToExplorer={onExitToExplorer}
        />
      )}

      {!showNarrative && glossaryOpen && (
        <GlossaryModal
          entries={save.glossaryEntries}
          onClose={() => {
            setGlossaryOpen(false);
            refocusCanvas();
          }}
        />
      )}
    </div>
  );
}
