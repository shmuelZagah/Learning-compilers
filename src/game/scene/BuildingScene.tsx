import {useEffect, useMemo, useRef, useState} from 'react';
import {Canvas, useFrame, useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {Building, Challenge, Floor, LoadedContent, TeachingBlock} from '../../content/types';
import type {SaveState} from '../../state/saveStore';
import {
  INTERACT_RANGE,
  PLAYER_EYE_HEIGHT,
  PLAYER_RADIUS,
  WALL_HEIGHT,
  getActiveColliders,
  resolveCircleVsAABBs,
  type FloorLayout,
  type StationSpec,
} from '../layout';
import {
  getDoorRiddleStatus,
  getLearnStatus,
  getTaskStatus,
  isGuardianCleared,
  isGuardianUnlocked,
  isPenthouseUnlocked,
  isRoomCleared,
  isRoomUnlocked,
} from '../locks';
import {
  createChevronStripTexture,
  createFloorRoughnessTexture,
  createFloorTileTexture,
  createWallPanelTexture,
} from '../textures';
import {getFloorTheme} from '../themes';
import {
  DoorRiddlePanelModel,
  ExamWingPedestal,
  FloorSignBoard,
  FramedRoomDoor,
  GuardianPortalModel,
  LectureTerminalModel,
  PenthouseGateModel,
  ReactiveConduitPath,
  TaskBenchModel,
  WorkshopLibraryModel,
  type InteractiveHandlers,
} from './props';
import {StationMarker} from './StationMarker';
import {WallCinema3D} from './WallCinema3D';
import {InWorldRouter3D} from './InWorldRouter3D';
import {InWorldRiddle3D} from './InWorldRiddle3D';
import {computeRoomChainState} from './inWorldEngine';
import {CorridorColonnade3D, RoomCathedralDetails3D} from './RoomArchitecture3D';
import {PhysicalElevator3D, type ElevatorRideState} from './PhysicalElevator3D';

const IDLE_ELEVATOR_RIDE: ElevatorRideState = {
  phase: 'idle',
  fromFloor: 0,
  toFloor: 0,
  displayFloor: 0,
};

export interface PlayerPose {
  x: number;
  z: number;
  yaw: number;
}

export interface BuildingSceneProps {
  building: Building;
  content?: LoadedContent;
  floorData: Floor | null;
  layout: FloorLayout;
  save: SaveState;
  paused: boolean;
  focusedStation?: StationSpec | null;
  hintStationId: string | null;
  touchMove: {x: number; y: number};
  mechanicByLevelId?: Record<string, string>;
  audioRoomIds?: Record<string, boolean>;
  onNearbyStationChange: (station: StationSpec | null) => void;
  onHoveredStationChange?: (station: StationSpec | null) => void;
  onInteractStation: (station: StationSpec) => void;
  onOpenSlidesFallback?: (station: StationSpec) => void;
  onOpenRiddleFallback?: (station: StationSpec) => void;
  onCompleteLearnRoom?: (roomId: string, blocks: TeachingBlock[]) => void;
  onCompleteLevel?: (
    levelId: string,
    payload: {stars: 1 | 2 | 3; mistakes: number; timeMs: number; xpReward: number},
  ) => void;
  onPassChallenge?: (challenge: Challenge, score: number, xpReward?: number) => void;
  onRoomCleared?: (roomId: string) => void;
  onPoseChange: (pose: PlayerPose) => void;
  onPointerLockChange: (locked: boolean) => void;
  elevatorDoorsOpen?: boolean;
  elevatorRide?: ElevatorRideState;
  elevatorTeleportNonce?: number;
  onToggleElevatorDoors?: () => void;
  onSelectElevatorFloor?: (floorNum: number) => void;
}

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _move = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '').toLowerCase();
    return /swiftshader|llvmpipe|software|mesa offscreen/.test(renderer);
  } catch {
    return false;
  }
}

function RoomEnvSetup() {
  const {gl, scene} = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = new RoomEnvironment();
    const target = pmrem.fromScene(env, 0.04);
    scene.environment = target.texture;
    env.dispose();
    return () => {
      scene.environment = null;
      target.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  return null;
}

function SoftwareGlPacer({paused, isSoftwareGl}: {paused: boolean; isSoftwareGl: boolean}) {
  const {gl, invalidate} = useThree();

  useEffect(() => {
    if (!isSoftwareGl || paused) return;
    let alive = true;
    let timer = 0;

    const tick = () => {
      if (!alive) return;
      invalidate();
      const ctx = gl.getContext();
      if ('fenceSync' in ctx && typeof ctx.fenceSync === 'function') {
        const sync = ctx.fenceSync(ctx.SYNC_GPU_COMMANDS_COMPLETE, 0);
        ctx.flush();
        const start = performance.now();
        const poll = () => {
          if (!alive) {
            if (sync) ctx.deleteSync(sync);
            return;
          }
          if (!sync) {
            timer = window.setTimeout(tick, 40);
            return;
          }
          const status = ctx.getSyncParameter(sync, ctx.SYNC_STATUS);
          if (status === ctx.SIGNALED || performance.now() - start >= 80) {
            ctx.deleteSync(sync);
            timer = window.setTimeout(tick, 24);
          } else {
            timer = window.setTimeout(poll, 8);
          }
        };
        timer = window.setTimeout(poll, 6);
      } else {
        timer = window.setTimeout(tick, 60);
      }
    };

    timer = window.setTimeout(tick, 16);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [gl, invalidate, isSoftwareGl, paused]);

  return null;
}

function FirstPersonController({
  building,
  layout,
  save,
  paused,
  focusedStation = null,
  touchMove,
  elevatorDoorsOpen = false,
  elevatorRide = IDLE_ELEVATOR_RIDE,
  elevatorTeleportNonce = 0,
  onNearbyStationChange,
  onInteractStation,
  onPoseChange,
  onPointerLockChange,
}: Pick<
  BuildingSceneProps,
  | 'building'
  | 'layout'
  | 'save'
  | 'paused'
  | 'focusedStation'
  | 'touchMove'
  | 'elevatorDoorsOpen'
  | 'elevatorRide'
  | 'elevatorTeleportNonce'
  | 'onNearbyStationChange'
  | 'onInteractStation'
  | 'onPoseChange'
  | 'onPointerLockChange'
>) {
  const {camera, gl, scene} = useThree();
  const posRef = useRef({x: layout.spawn.x, z: layout.spawn.z});
  const yawRef = useRef(layout.spawn.yaw);
  const pitchRef = useRef(0);
  const keysRef = useRef<Set<string>>(new Set());
  const focusPosRef = useRef(new THREE.Vector3());
  const focusLookRef = useRef(new THREE.Vector3());
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    x: number;
    y: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    x: 0,
    y: 0,
    moved: false,
  });
  const raycasterRef = useRef(new THREE.Raycaster());
  const ndcCenterRef = useRef(new THREE.Vector2(0, 0));
  const nearestRef = useRef<StationSpec | null>(null);
  const lastPoseEmit = useRef({x: -999, z: -999, yaw: -999, time: 0});
  const lastTeleportNonceRef = useRef(elevatorTeleportNonce);
  const activeColliders = useMemo(
    () => getActiveColliders(layout, building, save, elevatorDoorsOpen),
    [layout, building, save, elevatorDoorsOpen],
  );

  const callbacksRef = useRef({
    onNearbyStationChange,
    onInteractStation,
    onPoseChange,
    onPointerLockChange,
    paused,
    focusedStation,
    sensitivity: save.settings.mouseSensitivity,
    touchMove,
    activeColliders,
    layout,
    elevatorRide,
  });
  callbacksRef.current = {
    onNearbyStationChange,
    onInteractStation,
    onPoseChange,
    onPointerLockChange,
    paused,
    focusedStation,
    sensitivity: save.settings.mouseSensitivity,
    touchMove,
    activeColliders,
    layout,
    elevatorRide,
  };

  useEffect(() => {
    const ridePhase = callbacksRef.current.elevatorRide.phase;
    if (ridePhase !== 'idle') {
      // Mid-ride floor swap: keep the player standing INSIDE the closed elevator cabin facing -Z!
      const stayX = Math.max(-1.15, Math.min(1.15, posRef.current.x));
      const stayZ = layout.corridorZMax + 1.55;
      posRef.current = {x: stayX, z: stayZ};
      yawRef.current = 0;
      pitchRef.current = 0;
      nearestRef.current = null;
      camera.position.set(stayX, PLAYER_EYE_HEIGHT, stayZ);
      _euler.set(0, 0, 0, 'YXZ');
      camera.quaternion.setFromEuler(_euler);
      onNearbyStationChange(null);
      onPoseChange({x: stayX, z: stayZ, yaw: 0});
      return;
    }
    posRef.current = {x: layout.spawn.x, z: layout.spawn.z};
    yawRef.current = layout.spawn.yaw;
    pitchRef.current = 0;
    nearestRef.current = null;
    camera.position.set(layout.spawn.x, PLAYER_EYE_HEIGHT, layout.spawn.z);
    _euler.set(0, layout.spawn.yaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(_euler);
    onNearbyStationChange(null);
    onPoseChange({x: layout.spawn.x, z: layout.spawn.z, yaw: layout.spawn.yaw});
  }, [layout, camera, onNearbyStationChange, onPoseChange]);

  // Gently nudge player clear of doorway threshold as elevator doors close
  useEffect(() => {
    if (elevatorRide.phase === 'closing') {
      const doorZ = layout.corridorZMax;
      if (posRef.current.z > doorZ - 0.55 && posRef.current.z < doorZ + 0.72) {
        posRef.current.z = doorZ + 1.38;
        posRef.current.x = Math.max(-1.15, Math.min(1.15, posRef.current.x));
        camera.position.set(posRef.current.x, PLAYER_EYE_HEIGHT, posRef.current.z);
        onPoseChange({x: posRef.current.x, z: posRef.current.z, yaw: yawRef.current});
      }
    }
  }, [camera, elevatorRide.phase, layout.corridorZMax, onPoseChange]);

  // HUD "מעלית" shortcut walks player right up to the open 3D elevator doors
  useEffect(() => {
    if (elevatorTeleportNonce === lastTeleportNonceRef.current) return;
    lastTeleportNonceRef.current = elevatorTeleportNonce;
    const tx = 0;
    const tz = layout.corridorZMax - 3.35;
    posRef.current = {x: tx, z: tz};
    yawRef.current = Math.PI;
    pitchRef.current = 0;
    camera.position.set(tx, PLAYER_EYE_HEIGHT, tz);
    _euler.set(0, Math.PI, 0, 'YXZ');
    camera.quaternion.setFromEuler(_euler);
    onPoseChange({x: tx, z: tz, yaw: Math.PI});
  }, [camera, elevatorTeleportNonce, layout.corridorZMax, onPoseChange]);

  useEffect(() => {
    const clearKeys = () => keysRef.current.clear();

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (callbacksRef.current.paused) {
        clearKeys();
        return;
      }

      const code = e.code;
      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space'
      ) {
        e.preventDefault();
      }
      keysRef.current.add(code);

      if (code === 'KeyE' && !e.repeat && nearestRef.current) {
        callbacksRef.current.onInteractStation(nearestRef.current);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onVisibility = () => {
      if (document.hidden) clearKeys();
    };

    const fireCrosshairPress = () => {
      const raycaster = raycasterRef.current;
      raycaster.far = 14;
      raycaster.setFromCamera(ndcCenterRef.current, camera);
      const hits = raycaster.intersectObjects(scene.children, true);
      for (const hit of hits) {
        let obj: THREE.Object3D | null = hit.object;
        while (obj) {
          if (typeof obj.userData?.cqPress === 'function') {
            obj.userData.cqPress();
            return true;
          }
          obj = obj.parent;
        }
      }
      return false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (callbacksRef.current.paused) return;
      const sens = 0.0022 * callbacksRef.current.sensitivity;
      if (document.pointerLockElement === gl.domElement) {
        yawRef.current -= e.movementX * sens;
        pitchRef.current = Math.max(-0.85, Math.min(0.85, pitchRef.current - e.movementY * sens));
      } else if (dragRef.current.active) {
        // 6px deadzone prevents micro-jitter during clicks from swinging the camera off a 3D button!
        const totalDist = Math.hypot(
          e.clientX - dragRef.current.startX,
          e.clientY - dragRef.current.startY,
        );
        if (!dragRef.current.moved) {
          if (totalDist < 6) return;
          dragRef.current.moved = true;
          dragRef.current.x = e.clientX;
          dragRef.current.y = e.clientY;
          return;
        }
        const dx = e.clientX - dragRef.current.x;
        const dy = e.clientY - dragRef.current.y;
        dragRef.current.x = e.clientX;
        dragRef.current.y = e.clientY;
        yawRef.current -= dx * sens * 1.45;
        pitchRef.current = Math.max(-0.85, Math.min(0.85, pitchRef.current - dy * sens * 1.45));
      }
    };

    // Single click stays unlocked OR in pointer-lock fires an exact center-crosshair raycast!
    // Drag (>6px) rotates camera smoothly; double-click enters pointer-lock FPS mode.
    const onPointerDown = (e: PointerEvent) => {
      if (callbacksRef.current.paused) return;
      if (document.pointerLockElement === gl.domElement && e.button === 0) {
        fireCrosshairPress();
        return;
      }
      dragRef.current = {
        active: true,
        startX: e.clientX,
        startY: e.clientY,
        x: e.clientX,
        y: e.clientY,
        moved: false,
      };
    };

    const onDoubleClick = () => {
      if (callbacksRef.current.paused) return;
      if (document.pointerLockElement !== gl.domElement) {
        try {
          gl.domElement.requestPointerLock?.();
        } catch {
          // Ignore pointer lock restrictions cleanly
        }
      }
    };

    const onPointerUp = () => {
      dragRef.current.active = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (callbacksRef.current.paused || !dragRef.current.active || e.touches.length === 0) return;
      const touch = e.touches[0];
      const sens = 0.0038 * callbacksRef.current.sensitivity;
      const dx = touch.clientX - dragRef.current.x;
      const dy = touch.clientY - dragRef.current.y;
      dragRef.current.x = touch.clientX;
      dragRef.current.y = touch.clientY;
      yawRef.current -= dx * sens;
      pitchRef.current = Math.max(-0.85, Math.min(0.85, pitchRef.current - dy * sens));
    };

    const onLockChange = () => {
      const locked = document.pointerLockElement === gl.domElement;
      callbacksRef.current.onPointerLockChange(locked);
      if (!locked) clearKeys();
    };

    const dom = gl.domElement;
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('mousemove', onMouseMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('dblclick', onDoubleClick);
    dom.addEventListener('touchmove', onTouchMove, {passive: true});
    document.addEventListener('pointerlockchange', onLockChange);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('dblclick', onDoubleClick);
      dom.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('pointerlockchange', onLockChange);
    };
  }, [camera, gl, scene]);

  useEffect(() => {
    if (paused) {
      keysRef.current.clear();
      dragRef.current.active = false;
      if (document.pointerLockElement) {
        try {
          document.exitPointerLock?.();
        } catch {
          // Ignore exitPointerLock restrictions
        }
      }
    }
  }, [paused]);

  useEffect(() => {
    const win = window as unknown as Record<string, unknown>;
    win.__CQ_NAV__ = {
      getPose: () => ({x: posRef.current.x, z: posRef.current.z, yaw: yawRef.current}),
      setPose: (x: number, z: number, yaw = 0) => {
        posRef.current = {x, z};
        yawRef.current = yaw;
        pitchRef.current = 0;
        camera.position.set(x, PLAYER_EYE_HEIGHT, z);
        _euler.set(0, yaw, 0, 'YXZ');
        camera.quaternion.setFromEuler(_euler);
        callbacksRef.current.onPoseChange({x, z, yaw});
      },
      getFloor: () => callbacksRef.current.layout.floor,
      getRooms: () => callbacksRef.current.layout.rooms.map((r) => r.room.room_id),
    };
    return () => {
      delete win.__CQ_NAV__;
    };
  }, [camera]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const fs = callbacksRef.current.focusedStation;
    if (fs) {
      // Smoothly glide camera right in front of the selected wall screen so the 3D room frames it
      const dist = fs.kind === 'learn' ? 3.9 : fs.kind === 'task' ? 3.2 : 3.0;
      const nx = Math.sin(fs.rotationY);
      const nz = Math.cos(fs.rotationY);
      const targetX = fs.x + nx * dist;
      const targetZ = fs.z + nz * dist;
      const targetY = fs.kind === 'learn' ? 1.92 : 1.72;
      const k = Math.min(1, delta * 6.5);
      focusPosRef.current.set(targetX, targetY, targetZ);
      focusLookRef.current.set(fs.x, targetY - 0.04, fs.z);
      camera.position.lerp(focusPosRef.current, k);
      camera.lookAt(focusLookRef.current);
      return;
    }

    if (callbacksRef.current.paused) return;
    const keys = keysRef.current;

    let fwdInput = -callbacksRef.current.touchMove.y;
    let strafeInput = callbacksRef.current.touchMove.x;
    if (keys.has('KeyW') || keys.has('ArrowUp')) fwdInput += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) fwdInput -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) strafeInput += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) strafeInput -= 1;

    if (keys.has('KeyQ')) yawRef.current += delta * 1.5;
    if (keys.has('KeyR')) yawRef.current -= delta * 1.5;

    const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 7.4 : 4.4;

    if (fwdInput !== 0 || strafeInput !== 0) {
      _forward.set(-Math.sin(yawRef.current), 0, -Math.cos(yawRef.current));
      _right.set(Math.cos(yawRef.current), 0, -Math.sin(yawRef.current));
      _move.set(0, 0, 0).addScaledVector(_forward, fwdInput).addScaledVector(_right, strafeInput);
      if (_move.lengthSq() > 1) _move.normalize();
      const targetX = posRef.current.x + _move.x * speed * delta;
      const targetZ = posRef.current.z + _move.z * speed * delta;
      const resolved = resolveCircleVsAABBs(
        targetX,
        targetZ,
        PLAYER_RADIUS,
        callbacksRef.current.activeColliders,
        callbacksRef.current.layout.bounds,
      );
      posRef.current.x = resolved.x;
      posRef.current.z = resolved.z;
    }

    const rideShake =
      callbacksRef.current.elevatorRide.phase === 'riding'
        ? Math.sin(state.clock.elapsedTime * 26) * 0.012
        : 0;
    camera.position.set(posRef.current.x, PLAYER_EYE_HEIGHT + rideShake, posRef.current.z);
    _euler.set(pitchRef.current, yawRef.current, 0, 'YXZ');
    camera.quaternion.setFromEuler(_euler);

    const fwdX = -Math.sin(yawRef.current);
    const fwdZ = -Math.cos(yawRef.current);
    let best: StationSpec | null = null;
    let bestDistSq = Infinity;
    for (const station of callbacksRef.current.layout.stations) {
      const dx = station.x - posRef.current.x;
      const dz = station.z - posRef.current.z;
      const distSq = dx * dx + dz * dz;
      const r = station.interactRadius || INTERACT_RANGE;
      if (distSq <= r * r && distSq < bestDistSq) {
        const dist = Math.sqrt(distSq);
        const dot = dist > 0.05 ? (dx * fwdX + dz * fwdZ) / dist : 1;
        if (dot > 0.25) {
          best = station;
          bestDistSq = distSq;
        }
      }
    }
    if (best?.id !== nearestRef.current?.id) {
      nearestRef.current = best;
      callbacksRef.current.onNearbyStationChange(best);
    }

    const elapsed = state.clock.elapsedTime;
    const moved =
      Math.hypot(posRef.current.x - lastPoseEmit.current.x, posRef.current.z - lastPoseEmit.current.z) >
      0.08;
    const turned = Math.abs(yawRef.current - lastPoseEmit.current.yaw) > 0.04;
    if ((moved || turned) && elapsed - lastPoseEmit.current.time > 0.08) {
      lastPoseEmit.current = {x: posRef.current.x, z: posRef.current.z, yaw: yawRef.current, time: elapsed};
      callbacksRef.current.onPoseChange({
        x: posRef.current.x,
        z: posRef.current.z,
        yaw: yawRef.current,
      });
    }
  });

  return null;
}

function FloorArchitecture({
  building,
  content,
  floorData,
  layout,
  save,
  hintStationId,
  hoveredStationId,
  mechanicByLevelId,
  audioRoomIds,
  anisotropy,
  handlers,
  elevatorDoorsOpen = false,
  elevatorRide = IDLE_ELEVATOR_RIDE,
  onToggleElevatorDoors,
  onSelectElevatorFloor,
  onHoverStation,
  onOpenSlidesFallback,
  onOpenRiddleFallback,
  onCompleteLearnRoom,
  onCompleteLevel,
  onPassChallenge,
  onRoomCleared,
}: {
  building: Building;
  content?: LoadedContent;
  floorData: Floor | null;
  layout: FloorLayout;
  save: SaveState;
  hintStationId: string | null;
  hoveredStationId: string | null;
  mechanicByLevelId?: Record<string, string>;
  audioRoomIds?: Record<string, boolean>;
  anisotropy: number;
  handlers: InteractiveHandlers;
  elevatorDoorsOpen?: boolean;
  elevatorRide?: ElevatorRideState;
  onToggleElevatorDoors?: () => void;
  onSelectElevatorFloor?: (floorNum: number) => void;
  onHoverStation?: (st: StationSpec | null) => void;
  onOpenSlidesFallback?: (st: StationSpec) => void;
  onOpenRiddleFallback?: (st: StationSpec) => void;
  onCompleteLearnRoom?: (roomId: string, blocks: TeachingBlock[]) => void;
  onCompleteLevel?: BuildingSceneProps['onCompleteLevel'];
  onPassChallenge?: BuildingSceneProps['onPassChallenge'];
  onRoomCleared?: BuildingSceneProps['onRoomCleared'];
}) {
  const theme = getFloorTheme(layout.ambientTheme);
  const reducedMotion = save.settings.reducedMotion;
  const penthouseOpen = layout.isPenthouse && isPenthouseUnlocked(building, save);

  const floorTex = useMemo(() => {
    const t = createFloorTileTexture(theme.floorBase, theme.floorGrid, theme.accent, anisotropy);
    const w = Math.max(2, layout.bounds.xMax - layout.bounds.xMin);
    const d = Math.max(2, layout.bounds.zMax - layout.bounds.zMin);
    t.repeat.set(w / 4, d / 4);
    return t;
  }, [theme.floorBase, theme.floorGrid, theme.accent, anisotropy, layout.bounds.xMax, layout.bounds.xMin, layout.bounds.zMax, layout.bounds.zMin]);

  const floorRoughTex = useMemo(() => {
    const t = createFloorRoughnessTexture(anisotropy);
    const w = Math.max(2, layout.bounds.xMax - layout.bounds.xMin);
    const d = Math.max(2, layout.bounds.zMax - layout.bounds.zMin);
    t.repeat.set(w / 4, d / 4);
    return t;
  }, [anisotropy, layout.bounds.xMax, layout.bounds.xMin, layout.bounds.zMax, layout.bounds.zMin]);

  const chevronTex = useMemo(() => {
    const t = createChevronStripTexture(theme.accent, anisotropy);
    const len = Math.max(2, layout.corridorZMax - layout.corridorZMin - 1.2);
    t.repeat.set(1, Math.max(1, Math.round(len / 3.2)));
    return t;
  }, [anisotropy, layout.corridorZMax, layout.corridorZMin, theme.accent]);

  const wallTex = useMemo(
    () => createWallPanelTexture(theme.wallBase, theme.wallTrim, anisotropy),
    [theme.wallBase, theme.wallTrim, anisotropy],
  );

  useEffect(() => {
    return () => {
      floorTex.dispose();
      floorRoughTex.dispose();
      chevronTex.dispose();
      wallTex.dispose();
    };
  }, [floorTex, floorRoughTex, chevronTex, wallTex]);

  const floorW = layout.bounds.xMax - layout.bounds.xMin;
  const floorD = layout.bounds.zMax - layout.bounds.zMin;
  const floorCX = (layout.bounds.xMin + layout.bounds.xMax) / 2;
  const floorCZ = (layout.bounds.zMin + layout.bounds.zMax) / 2;

  const stripZPositions = useMemo(() => {
    const arr: number[] = [];
    for (let z = layout.corridorZMax - 2.4; z > layout.corridorZMin + 1.5; z -= 4.8) {
      arr.push(z);
    }
    return arr;
  }, [layout.corridorZMax, layout.corridorZMin]);

  return (
    <group>
      <color attach="background" args={[theme.background]} />
      <fog attach="fog" args={[theme.fogColor, theme.fogNear, theme.fogFar]} />

      <ambientLight intensity={theme.ambientIntensity} color={theme.hemiSky} />
      <hemisphereLight args={[theme.hemiSky, theme.hemiGround, theme.hemiIntensity]} />
      <directionalLight
        position={[10, 14, 8]}
        intensity={theme.keyIntensity}
        color={theme.keyColor}
      />
      <directionalLight
        position={[-12, 8, -10]}
        intensity={0.55}
        color={theme.accent}
      />
      <pointLight
        position={[0, 3.8, (layout.corridorZMin + layout.corridorZMax) / 2]}
        intensity={14}
        distance={22}
        decay={1.6}
        color="#fde68a"
      />

      {/* Polished terrazzo ground slab with per-tile roughness contrast */}
      <mesh position={[floorCX, -0.05, floorCZ]} receiveShadow>
        <boxGeometry args={[floorW + 1, 0.1, floorD + 1]} />
        <meshStandardMaterial
          map={floorTex}
          roughnessMap={floorRoughTex}
          roughness={0.85}
          metalness={0.22}
        />
      </mesh>

      {/* Deep architectural ceiling slab */}
      <mesh position={[floorCX, WALL_HEIGHT + 0.08, floorCZ]}>
        <boxGeometry args={[floorW + 1, 0.16, floorD + 1]} />
        <meshStandardMaterial color={theme.ceilingBase} roughness={0.82} metalness={0.18} />
      </mesh>

      {/* Glowing directional chevron runner down the main atrium */}
      <mesh position={[0, 0.014, (layout.corridorZMin + layout.corridorZMax) / 2]}>
        <boxGeometry args={[1.65, 0.02, Math.max(2, layout.corridorZMax - layout.corridorZMin - 1.2)]} />
        <meshStandardMaterial
          map={chevronTex}
          emissiveMap={chevronTex}
          emissive="#ffffff"
          emissiveIntensity={0.62}
          roughness={0.35}
          metalness={0.35}
        />
      </mesh>
      {/* Flanking brass runner edge rails */}
      {[-0.86, 0.86].map((rx) => (
        <mesh key={rx} position={[rx, 0.016, (layout.corridorZMin + layout.corridorZMax) / 2]}>
          <boxGeometry args={[0.06, 0.022, Math.max(2, layout.corridorZMax - layout.corridorZMin - 1.2)]} />
          <meshStandardMaterial color="#c9963e" roughness={0.24} metalness={0.92} />
        </mesh>
      ))}

      {/* Linear suspended corridor ceiling light blades */}
      {stripZPositions.map((z) => (
        <group key={z} position={[0, WALL_HEIGHT - 0.12, z]}>
          <mesh>
            <boxGeometry args={[3.2, 0.14, 0.44]} />
            <meshStandardMaterial color="#0b1120" roughness={0.38} metalness={0.78} />
          </mesh>
          <mesh position={[0, -0.06, 0]}>
            <boxGeometry args={[2.75, 0.04, 0.2]} />
            <meshStandardMaterial
              color="#fff7ed"
              emissive={theme.accent}
              emissiveIntensity={1.35}
            />
          </mesh>
        </group>
      ))}

      {/* Structural walls & doorway lintels */}
      {layout.wallMeshes.map((wm, idx) => (
        <mesh key={idx} position={[wm.x, wm.y, wm.z]} castShadow receiveShadow>
          <boxGeometry args={[wm.w, wm.h, wm.d]} />
          <meshStandardMaterial
            map={wm.kind === 'wall' ? wallTex : undefined}
            color={wm.kind === 'trim' ? theme.wallTrim : '#ffffff'}
            roughness={wm.kind === 'trim' ? 0.28 : 0.68}
            metalness={wm.kind === 'trim' ? 0.88 : 0.12}
          />
        </mesh>
      ))}

      {/* Corridor colonnade arches & warm sconces */}
      <CorridorColonnade3D layout={layout} theme={theme} />

      {/* Vaulted architectural ribs, skylight atrium, corner server racks & holograms */}
      {layout.rooms.map((rl) => (
        <RoomCathedralDetails3D
          key={`arch-${rl.room.room_id}`}
          roomLayout={rl}
          theme={theme}
          cleared={isRoomCleared(rl.room.room_id, save)}
          reducedMotion={reducedMotion}
          anisotropy={anisotropy}
        />
      ))}

      {/* Skyrim-style sequential room power conduits: Video Screen -> Task 1 -> Task 2 -> Door Pillar -> Door */}
      {layout.rooms.map((rl) => {
        const learnStation = rl.stations.find((s) => s.kind === 'learn');
        const taskStations = rl.stations.filter((s) => s.kind === 'task');
        const doorStation = rl.stations.find((s) => s.kind === 'door_riddle');
        const chain = computeRoomChainState(rl.room, save);

        return (
          <group key={`conduits-${rl.room.room_id}`}>
            {learnStation && taskStations[0] && (
              <ReactiveConduitPath
                key={`c-lt-${taskStations[0].id}`}
                points={[
                  [learnStation.x, 0.025, learnStation.z],
                  [rl.centerX, 0.025, rl.centerZ - 1.2],
                  [taskStations[0].x, 0.025, taskStations[0].z + 1.0],
                ]}
                active={chain.learnComplete}
                reducedMotion={reducedMotion}
              />
            )}
            {taskStations.slice(0, -1).map((ts, idx) => {
              const nextTs = taskStations[idx + 1]!;
              return (
                <ReactiveConduitPath
                  key={`c-tt-${ts.id}`}
                  points={[
                    [ts.x, 0.025, ts.z + 1.0],
                    [(ts.x + nextTs.x) / 2, 0.025, ts.z + 1.6],
                    [nextTs.x, 0.025, nextTs.z + 1.0],
                  ]}
                  active={Boolean(chain.taskStates[ts.itemIds[0] ?? '']?.done)}
                  reducedMotion={reducedMotion}
                />
              );
            })}
            {doorStation && taskStations.length > 0 && (
              <ReactiveConduitPath
                key={`c-td-${rl.room.room_id}`}
                points={[
                  [taskStations[taskStations.length - 1]!.x, 0.025, taskStations[taskStations.length - 1]!.z + 1.0],
                  [rl.centerX, 0.025, rl.door.centerZ + 1.4],
                  [doorStation.x, 0.025, doorStation.z],
                ]}
                active={chain.allTasksComplete}
                reducedMotion={reducedMotion}
              />
            )}
            {doorStation && (
              <ReactiveConduitPath
                key={`c-dd-${rl.room.room_id}`}
                points={[
                  [doorStation.x, 0.02, doorStation.z],
                  [doorStation.x + (rl.side === 1 ? 0.55 : -0.55), 0.02, doorStation.z],
                  [doorStation.x + (rl.side === 1 ? 0.55 : -0.55), 0.02, rl.door.centerZ],
                  [rl.door.centerX, 0.02, rl.door.centerZ],
                ]}
                active={chain.roomCleared}
                reducedMotion={reducedMotion}
              />
            )}
          </group>
        );
      })}

      {/* Animated framed room doors */}
      {layout.doors.map((door) => {
        const roomLayout = layout.rooms.find((r) => r.room.room_id === door.roomId);
        const unlocked = roomLayout ? isRoomUnlocked(roomLayout.room, save) : false;
        const cleared = isRoomCleared(door.roomId, save);
        return (
          <FramedRoomDoor
            key={door.roomId}
            door={door}
            theme={theme}
            unlocked={unlocked}
            cleared={cleared}
            reducedMotion={reducedMotion}
          />
        );
      })}

      {/* Real physical walk-in 3D elevator cabin */}
      <PhysicalElevator3D
        station={layout.elevatorStation}
        building={building}
        currentFloor={layout.floor}
        save={save}
        theme={theme}
        doorsOpen={elevatorDoorsOpen}
        rideState={elevatorRide}
        highlighted={hintStationId === layout.elevatorStation.id}
        onToggleDoors={() => onToggleElevatorDoors?.()}
        onSelectFloor={(num) => onSelectElevatorFloor?.(num)}
        onHoverChange={onHoverStation}
      />

      {/* Clickable Guardian portal */}
      {layout.guardianStation && floorData && (
        <GuardianPortalModel
          station={layout.guardianStation}
          theme={theme}
          unlocked={isGuardianUnlocked(floorData, save)}
          cleared={isGuardianCleared(floorData.floor, save)}
          highlighted={hintStationId === layout.guardianStation.id}
          hovered={hoveredStationId === layout.guardianStation.id}
          handlers={handlers}
        />
      )}

      {/* Penthouse security gate */}
      {layout.penthouseGate && (
        <PenthouseGateModel gate={layout.penthouseGate} unlocked={penthouseOpen} />
      )}

      {/* Clickable wall screens & interactive lab stations */}
      {layout.stations.map((station) => {
        const highlighted = hintStationId === station.id;
        const hovered = hoveredStationId === station.id;
        if (station.kind === 'learn') {
          const status = getLearnStatus(station.itemIds, save);
          const roomObj = station.roomId ? content?.getRoom(station.roomId) : undefined;
          const blocks = roomObj
            ? station.itemIds
                .map((id) => content?.getTeachingBlock(id))
                .filter((tb): tb is TeachingBlock => Boolean(tb))
            : [];

          if (roomObj && content && onCompleteLearnRoom) {
            return (
              <WallCinema3D
                key={station.id}
                station={station}
                room={roomObj}
                blocks={blocks}
                theme={theme}
                complete={status.complete}
                soundEnabled={save.settings.sound}
                onMarkComplete={() => onCompleteLearnRoom(roomObj.room_id, blocks)}
                onOpenSlidesFallback={() => (onOpenSlidesFallback ?? handlers.onClick)?.(station)}
                onHoverChange={onHoverStation}
                anisotropy={anisotropy}
              />
            );
          }

          const total = Math.max(1, station.itemIds.length);
          const doneCount = station.itemIds.filter((id) =>
            save.completedTeachingBlocks.includes(id),
          ).length;
          return (
            <LectureTerminalModel
              key={station.id}
              station={station}
              theme={theme}
              complete={status.complete}
              highlighted={highlighted}
              hovered={hovered}
              hasAudio={Boolean(station.roomId && audioRoomIds?.[station.roomId])}
              progressText={status.labelHe}
              progressPct={status.complete ? 1 : doneCount / total}
              anisotropy={anisotropy}
              handlers={handlers}
            />
          );
        }
        if (station.kind === 'task') {
          const lvlId = station.itemIds[0] ?? '';
          const done = getTaskStatus(lvlId, save).complete;
          const lvl = content?.getLevel(lvlId);
          const rl = layout.rooms.find((r) => r.room.room_id === station.roomId);
          const chain = rl ? computeRoomChainState(rl.room, save) : null;
          const powered = chain ? Boolean(chain.taskStates[lvlId]?.unlocked) : true;

          if (lvl && lvl.renderer === 'router' && onCompleteLevel) {
            return (
              <InWorldRouter3D
                key={station.id}
                station={station}
                level={lvl}
                theme={theme}
                alreadyCleared={done}
                powered={powered}
                soundEnabled={save.settings.sound}
                onCompleteLevel={onCompleteLevel}
                onHoverChange={onHoverStation}
                anisotropy={anisotropy}
              />
            );
          }

          return (
            <TaskBenchModel
              key={station.id}
              station={station}
              theme={theme}
              complete={done}
              highlighted={highlighted}
              hovered={hovered}
              mechanicLabel={mechanicByLevelId?.[lvlId]}
              anisotropy={anisotropy}
              handlers={handlers}
            />
          );
        }
        if (station.kind === 'door_riddle') {
          const rl = layout.rooms.find((r) => r.room.room_id === station.roomId);
          const tasksReady = rl
            ? rl.room.stations.tasks.every((lvlId) => Boolean(save.levelResults[lvlId]?.cleared))
            : false;
          const riddleObjs = rl && content
            ? station.itemIds
                .map((id) => content.getChallenge(id))
                .filter((c): c is Challenge => Boolean(c))
            : [];
          const solvedIds = station.itemIds.filter((id) =>
            Boolean(save.challengeAttempts[id]?.passed),
          );

          if (rl && content && riddleObjs.length > 0 && onPassChallenge && onRoomCleared) {
            return (
              <InWorldRiddle3D
                key={station.id}
                station={station}
                room={rl.room}
                riddles={riddleObjs}
                theme={theme}
                tasksReady={tasksReady}
                solvedIds={solvedIds}
                soundEnabled={save.settings.sound}
                onPassChallenge={onPassChallenge}
                onRoomCleared={onRoomCleared}
                onOpenFallback={() => (onOpenRiddleFallback ?? handlers.onClick)?.(station)}
                onHoverChange={onHoverStation}
                anisotropy={anisotropy}
              />
            );
          }

          const status = getDoorRiddleStatus(
            station.itemIds,
            station.minRequired ?? 1,
            save,
          );
          return (
            <DoorRiddlePanelModel
              key={station.id}
              station={station}
              theme={theme}
              complete={status.complete}
              highlighted={highlighted}
              hovered={hovered}
              tasksReady={tasksReady}
              riddleText={status.labelHe}
              anisotropy={anisotropy}
              handlers={handlers}
            />
          );
        }
        if (station.kind === 'workshop') {
          const doneCount = station.itemIds.filter((id) =>
            Boolean(save.challengeAttempts[id]?.passed),
          ).length;
          return (
            <WorkshopLibraryModel
              key={station.id}
              station={station}
              theme={theme}
              doneCount={doneCount}
              totalCount={station.itemIds.length}
              highlighted={highlighted}
              hovered={hovered}
              anisotropy={anisotropy}
              handlers={handlers}
            />
          );
        }
        if (station.kind === 'exam_wing') {
          return (
            <ExamWingPedestal
              key={station.id}
              station={station}
              theme={theme}
              unlocked={penthouseOpen}
              highlighted={highlighted}
              hovered={hovered}
              handlers={handlers}
            />
          );
        }
        return null;
      })}

      {/* Numbered markers: the order in which to use the stations of each room */}
      {layout.rooms.flatMap((r) => {
        const ordered = r.stations.filter((s) => s.kind !== 'workshop');
        return ordered.map((s, i) => (
          <StationMarker
            key={`marker-${s.id}`}
            station={s}
            step={i + 1}
            done={
              s.kind === 'learn'
                ? getLearnStatus(s.itemIds, save).complete
                : s.kind === 'task'
                  ? getTaskStatus(s.itemIds[0] ?? '', save).complete
                  : getDoorRiddleStatus(s.itemIds, s.minRequired ?? 1, save).complete
            }
          />
        ));
      })}

      {/* Hebrew/English architectural signs */}
      {layout.signs.map((sign) => (
        <FloorSignBoard key={sign.id} sign={sign} theme={theme} anisotropy={anisotropy} />
      ))}
    </group>
  );
}

export default function BuildingScene(props: BuildingSceneProps) {
  const [isSoftwareGl] = useState(() => detectSoftwareWebGL());
  const [hoveredStation, setHoveredStation] = useState<StationSpec | null>(null);
  const pointerDownPosRef = useRef<{x: number; y: number} | null>(null);
  const wasDraggedRef = useRef(false);
  const anisotropy = isSoftwareGl ? 1 : 4;

  const handlers = useMemo<InteractiveHandlers>(
    () => ({
      onHover: (st) => {
        setHoveredStation(st);
        props.onHoveredStationChange?.(st);
      },
      onClick: (st) => {
        if (wasDraggedRef.current) return;
        props.onInteractStation(st);
      },
    }),
    [props.onHoveredStationChange, props.onInteractStation],
  );

  return (
    <div
      onPointerDown={(e) => {
        pointerDownPosRef.current = {x: e.clientX, y: e.clientY};
        wasDraggedRef.current = false;
      }}
      onPointerMove={(e) => {
        if (!pointerDownPosRef.current) return;
        if (
          Math.hypot(
            e.clientX - pointerDownPosRef.current.x,
            e.clientY - pointerDownPosRef.current.y,
          ) > 6
        ) {
          wasDraggedRef.current = true;
        }
      }}
      onPointerUp={() => {
        pointerDownPosRef.current = null;
      }}
      className={`relative h-full w-full select-none overflow-hidden ${
        hoveredStation ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
      }`}
    >
      <Canvas
        shadows={!isSoftwareGl}
        dpr={isSoftwareGl ? 1 : [1, 2]}
        frameloop={props.paused ? 'never' : isSoftwareGl ? 'demand' : 'always'}
        camera={{fov: 68, near: 0.1, far: 95, position: [props.layout.spawn.x, PLAYER_EYE_HEIGHT, props.layout.spawn.z]}}
        tabIndex={0}
        gl={{
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
      >
        <RoomEnvSetup />
        <SoftwareGlPacer paused={props.paused} isSoftwareGl={isSoftwareGl} />
        <FloorArchitecture
          building={props.building}
          content={props.content}
          floorData={props.floorData}
          layout={props.layout}
          save={props.save}
          hintStationId={props.hintStationId}
          hoveredStationId={hoveredStation?.id ?? null}
          mechanicByLevelId={props.mechanicByLevelId}
          audioRoomIds={props.audioRoomIds}
          anisotropy={anisotropy}
          handlers={handlers}
          elevatorDoorsOpen={props.elevatorDoorsOpen}
          elevatorRide={props.elevatorRide}
          onToggleElevatorDoors={props.onToggleElevatorDoors}
          onSelectElevatorFloor={props.onSelectElevatorFloor}
          onHoverStation={handlers.onHover}
          onOpenSlidesFallback={props.onOpenSlidesFallback}
          onOpenRiddleFallback={props.onOpenRiddleFallback}
          onCompleteLearnRoom={props.onCompleteLearnRoom}
          onCompleteLevel={props.onCompleteLevel}
          onPassChallenge={props.onPassChallenge}
          onRoomCleared={props.onRoomCleared}
        />
        <FirstPersonController
          building={props.building}
          layout={props.layout}
          save={props.save}
          paused={props.paused}
          focusedStation={props.focusedStation}
          touchMove={props.touchMove}
          elevatorDoorsOpen={props.elevatorDoorsOpen}
          elevatorRide={props.elevatorRide}
          elevatorTeleportNonce={props.elevatorTeleportNonce}
          onNearbyStationChange={props.onNearbyStationChange}
          onInteractStation={props.onInteractStation}
          onPoseChange={props.onPoseChange}
          onPointerLockChange={props.onPointerLockChange}
        />
      </Canvas>
    </div>
  );
}
