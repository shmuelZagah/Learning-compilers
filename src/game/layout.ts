import type {Building, ExamFloor, Floor, Room} from '../content/types';
import type {SaveState} from '../state/saveStore';
import {
  getDoorRiddleStatus,
  getLearnStatus,
  getTaskStatus,
  isGuardianCleared,
  isGuardianUnlocked,
  isPenthouseUnlocked,
  isRoomCleared,
  isRoomUnlocked,
  type HintTarget,
  type StationKind,
} from './locks';

export const CORRIDOR_WIDTH = 8.0;
export const WALL_HEIGHT = 5.6;
export const WALL_THICKNESS = 0.38;
export const ROOM_WIDTH = 14.8;
export const ROOM_DEPTH = 12.6;
export const DOOR_WIDTH = 2.6;
export const DOOR_HEIGHT = 3.1;
export const PLAYER_RADIUS = 0.45;
export const PLAYER_EYE_HEIGHT = 1.7;
export const INTERACT_RANGE = 3.8;

export interface AABB {
  id: string;
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
  height?: number;
  doorRoomId?: string;
  isGuardianGate?: boolean;
  isPenthouseGate?: boolean;
  isElevatorDoor?: boolean;
}

export interface RoomDoorSpec {
  roomId: string;
  titleHe: string;
  side: 1 | -1;
  centerX: number;
  centerZ: number;
  width: number;
  height: number;
  slideDirZ: number;
}

export interface StationSpec {
  id: string;
  kind: StationKind;
  roomId: string | null;
  floor: number;
  titleHe: string;
  subtitleHe: string;
  itemIds: string[];
  minRequired?: number;
  x: number;
  y: number;
  z: number;
  rotationY: number;
  /** Interaction point in world XZ used by both 3D ray/distance and 2D navigator. */
  interactRadius: number;
}

export interface RoomLayout {
  room: Room;
  index: number;
  side: 1 | -1;
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
  centerX: number;
  centerZ: number;
  door: RoomDoorSpec;
  stations: StationSpec[];
}

export interface SignSpec {
  id: string;
  titleHe: string;
  subtitleHe: string;
  badgeEn?: string;
  x: number;
  y: number;
  z: number;
  rotationY: number;
  width: number;
  height: number;
}

export interface FloorLayout {
  floor: number;
  isPenthouse: boolean;
  titleHe: string;
  titleEn: string;
  placeHe: string;
  zoneId: string;
  ambientTheme: string;
  corridorXMin: number;
  corridorXMax: number;
  corridorZMin: number;
  corridorZMax: number;
  spawn: {x: number; z: number; yaw: number};
  elevatorStation: StationSpec;
  guardianStation: StationSpec | null;
  penthouseGate: {x: number; z: number; width: number; height: number} | null;
  rooms: RoomLayout[];
  stations: StationSpec[];
  doors: RoomDoorSpec[];
  signs: SignSpec[];
  wallColliders: AABB[];
  doorColliders: AABB[];
  wallMeshes: {x: number; y: number; z: number; w: number; h: number; d: number; kind: 'wall' | 'trim'}[];
  bounds: {xMin: number; xMax: number; zMin: number; zMax: number};
}

function addWall(
  wallColliders: AABB[],
  wallMeshes: FloorLayout['wallMeshes'],
  id: string,
  xMin: number,
  xMax: number,
  zMin: number,
  zMax: number,
  height = WALL_HEIGHT,
  kind: 'wall' | 'trim' = 'wall',
) {
  wallColliders.push({id, xMin, xMax, zMin, zMax, height});
  wallMeshes.push({
    x: (xMin + xMax) / 2,
    y: height / 2,
    z: (zMin + zMax) / 2,
    w: Math.max(0.05, xMax - xMin),
    h: height,
    d: Math.max(0.05, zMax - zMin),
    kind,
  });
}

function createRoomStations(
  floorNumber: number,
  room: Room,
  xMin: number,
  xMax: number,
  zMin: number,
  zMax: number,
  side: 1 | -1,
  doorZ: number,
): StationSpec[] {
  const stations: StationSpec[] = [];
  const innerWallX = side === 1 ? xMax - 0.85 : xMin + 0.85;
  const frontWallX = side === 1 ? xMin + 0.72 : xMax - 0.72;
  const faceTowardCorridor = side === 1 ? -Math.PI / 2 : Math.PI / 2;
  const centerZ = (zMin + zMax) / 2;

  // 1. Lecture terminal (learn) — anchored on the back wall facing the door
  stations.push({
    id: `${room.room_id}::learn`,
    kind: 'learn',
    roomId: room.room_id,
    floor: floorNumber,
    titleHe: 'מסוף הרצאה',
    subtitleHe: `${room.stations.learn.length} בלוקי הוראה`,
    itemIds: [...room.stations.learn],
    x: innerWallX,
    y: 0,
    z: centerZ,
    rotationY: faceTowardCorridor,
    interactRadius: INTERACT_RANGE,
  });

  // 2. Task benches — one per entry in room.stations.tasks (sweeping factory line spacing for robotic arms)
  const taskCount = room.stations.tasks.length;
  const taskSpacing = taskCount > 2 ? 4.2 : 5.6;
  const midX = (xMin + xMax) / 2;
  const taskZ = zMin + 0.96;
  const startX = midX - ((taskCount - 1) * taskSpacing) / 2;

  room.stations.tasks.forEach((levelId, idx) => {
    const suffix = levelId.split('.').pop() ?? `L${idx + 1}`;
    stations.push({
      id: `${room.room_id}::task::${levelId}`,
      kind: 'task',
      roomId: room.room_id,
      floor: floorNumber,
      titleHe: `עמדת משימה ${suffix}`,
      subtitleHe: levelId,
      itemIds: [levelId],
      x: startX + idx * taskSpacing,
      y: 0,
      z: taskZ,
      rotationY: 0,
      interactRadius: INTERACT_RANGE + 0.4,
    });
  });

  // 3. Door riddle pillar — mounted beside the doorway jamb facing into the room
  stations.push({
    id: `${room.room_id}::door_riddle`,
    kind: 'door_riddle',
    roomId: room.room_id,
    floor: floorNumber,
    titleHe: 'לוח חידת הדלת',
    subtitleHe: `נדרש: ${room.door_rule.riddle_min_correct}/${room.stations.door_riddle.length}`,
    itemIds: [...room.stations.door_riddle],
    minRequired: room.door_rule.riddle_min_correct,
    x: frontWallX,
    y: 0,
    z: doorZ + DOOR_WIDTH / 2 + 1.65,
    rotationY: side === 1 ? Math.PI / 2 : -Math.PI / 2,
    interactRadius: INTERACT_RANGE + 0.5,
  });

  // 4. Optional workshop bookshelf — extra practice with every room challenge
  if (room.stations.workshop.length > 0) {
    stations.push({
      id: `${room.room_id}::workshop`,
      kind: 'workshop',
      roomId: room.room_id,
      floor: floorNumber,
      titleHe: 'מדף הסדנה (רשות)',
      subtitleHe: `${room.stations.workshop.length} אתגרי תרגול`,
      itemIds: [...room.stations.workshop],
      x: midX,
      y: 0,
      z: zMax - 0.9,
      rotationY: Math.PI,
      interactRadius: INTERACT_RANGE,
    });
  }

  return stations;
}

export function generateFloorLayout(floor: Floor): FloorLayout {
  const halfCorr = CORRIDOR_WIDTH / 2;
  const rows = Math.max(1, Math.ceil(floor.rooms.length / 2));
  const rowSpacing = ROOM_DEPTH + 2.4;
  const firstRowCenterZ = -6.0;
  const corridorZMax = 4.2;
  const corridorZMin = firstRowCenterZ - (rows - 1) * rowSpacing - ROOM_DEPTH / 2 - 2.6;

  const wallColliders: AABB[] = [];
  const doorColliders: AABB[] = [];
  const wallMeshes: FloorLayout['wallMeshes'] = [];
  const rooms: RoomLayout[] = [];
  const doors: RoomDoorSpec[] = [];
  const stations: StationSpec[] = [];
  const signs: SignSpec[] = [];

  // South wall split cleanly around the real walk-in 3D elevator doorway (x = -1.3..1.3)
  const elevHalfDoor = DOOR_WIDTH / 2;
  const elevCabinHalfW = 1.85;
  const elevCabinDepth = 3.2;
  addWall(
    wallColliders,
    wallMeshes,
    `wall-south-left-${floor.floor}`,
    -halfCorr - WALL_THICKNESS,
    -elevHalfDoor,
    corridorZMax,
    corridorZMax + WALL_THICKNESS,
  );
  addWall(
    wallColliders,
    wallMeshes,
    `wall-south-right-${floor.floor}`,
    elevHalfDoor,
    halfCorr + WALL_THICKNESS,
    corridorZMax,
    corridorZMax + WALL_THICKNESS,
  );
  // Real walk-in elevator cabin invisible collision walls (rendered richly by PhysicalElevator3D)
  wallColliders.push(
    {
      id: `elev-west-${floor.floor}`,
      xMin: -elevCabinHalfW - WALL_THICKNESS,
      xMax: -elevCabinHalfW,
      zMin: corridorZMax,
      zMax: corridorZMax + elevCabinDepth,
    },
    {
      id: `elev-east-${floor.floor}`,
      xMin: elevCabinHalfW,
      xMax: elevCabinHalfW + WALL_THICKNESS,
      zMin: corridorZMax,
      zMax: corridorZMax + elevCabinDepth,
    },
    {
      id: `elev-south-${floor.floor}`,
      xMin: -elevCabinHalfW - WALL_THICKNESS,
      xMax: elevCabinHalfW + WALL_THICKNESS,
      zMin: corridorZMax + elevCabinDepth,
      zMax: corridorZMax + elevCabinDepth + WALL_THICKNESS,
    },
  );
  doorColliders.push({
    id: `elev-door-${floor.floor}`,
    xMin: -elevHalfDoor,
    xMax: elevHalfDoor,
    zMin: corridorZMax - 0.1,
    zMax: corridorZMax + 0.15,
    height: DOOR_HEIGHT,
    isElevatorDoor: true,
  });

  // Far north wall with guardian frame (-Z)
  addWall(
    wallColliders,
    wallMeshes,
    `wall-north-left-${floor.floor}`,
    -halfCorr - WALL_THICKNESS,
    -DOOR_WIDTH / 2 - 0.15,
    corridorZMin - WALL_THICKNESS,
    corridorZMin,
  );
  addWall(
    wallColliders,
    wallMeshes,
    `wall-north-right-${floor.floor}`,
    DOOR_WIDTH / 2 + 0.15,
    halfCorr + WALL_THICKNESS,
    corridorZMin - WALL_THICKNESS,
    corridorZMin,
  );
  // Solid backing behind guardian portal
  addWall(
    wallColliders,
    wallMeshes,
    `wall-north-back-${floor.floor}`,
    -DOOR_WIDTH / 2 - 0.35,
    DOOR_WIDTH / 2 + 0.35,
    corridorZMin - WALL_THICKNESS - 0.75,
    corridorZMin - 0.45,
  );

  // Floor hero sign mounted above the Guardian portal arch, clearly visible from spawn
  signs.push({
    id: `sign-floor-north-${floor.floor}`,
    titleHe: floor.title_he,
    subtitleHe: `קומה ${floor.floor} · ${floor.place_he}`,
    badgeEn: floor.title_en,
    x: 0,
    y: 4.12,
    z: corridorZMin + 0.16,
    rotationY: 0,
    width: 5.6,
    height: 1.12,
  });

  // Welcome sign above elevator wall (seen when turning around)
  signs.push({
    id: `sign-floor-elevator-${floor.floor}`,
    titleHe: `מעלית · קומה ${floor.floor}`,
    subtitleHe: floor.place_he,
    badgeEn: floor.zone_id,
    x: 0,
    y: 4.62,
    z: corridorZMax - 0.14,
    rotationY: Math.PI,
    width: 4.2,
    height: 0.96,
  });

  // Elevator interactive station at south wall (opens physical doors directly!)
  const elevatorStation: StationSpec = {
    id: `floor-${floor.floor}::elevator`,
    kind: 'elevator',
    roomId: null,
    floor: floor.floor,
    titleHe: 'מעלית הבניין',
    subtitleHe: 'פתח דלתות והיכנס לקבינה',
    itemIds: [],
    x: 0,
    y: 0,
    z: corridorZMax,
    rotationY: Math.PI,
    interactRadius: 2.8,
  };
  stations.push(elevatorStation);

  // Guardian door station at north wall
  const guardianStation: StationSpec = {
    id: `floor-${floor.floor}::guardian`,
    kind: 'guardian',
    roomId: null,
    floor: floor.floor,
    titleHe: 'שער שומר הקומה',
    subtitleHe: `${floor.guardian.challenge_ids.length} אתגרי סימולציה`,
    itemIds: [...floor.guardian.challenge_ids],
    x: 0,
    y: 0,
    z: corridorZMin + 0.65,
    rotationY: 0,
    interactRadius: 3.0,
  };
  stations.push(guardianStation);

  // Guardian gate collider (stays closed until guardian cleared or opened via stub)
  doorColliders.push({
    id: `guardian-door-${floor.floor}`,
    xMin: -DOOR_WIDTH / 2 - 0.15,
    xMax: DOOR_WIDTH / 2 + 0.15,
    zMin: corridorZMin - 0.35,
    zMax: corridorZMin + 0.05,
    height: DOOR_HEIGHT,
    isGuardianGate: true,
  });

  // Track doorway openings per side (+1 right, -1 left) so corridor side walls have clean gaps
  const sideOpenings: Record<1 | -1, {zMin: number; zMax: number}[]> = {1: [], [-1]: []};

  floor.rooms.forEach((room, index) => {
    const row = Math.floor(index / 2);
    // RTL-friendly layout: Room 0 on right (+X), Room 1 on left (-X), Room 2 on right (+X)
    const side: 1 | -1 = index % 2 === 0 ? 1 : -1;
    const centerZ = firstRowCenterZ - row * rowSpacing;
    const zMin = centerZ - ROOM_DEPTH / 2;
    const zMax = centerZ + ROOM_DEPTH / 2;
    const xMin = side === 1 ? halfCorr : -halfCorr - ROOM_WIDTH;
    const xMax = side === 1 ? halfCorr + ROOM_WIDTH : -halfCorr;
    const doorZ = centerZ;

    sideOpenings[side].push({zMin: doorZ - DOOR_WIDTH / 2, zMax: doorZ + DOOR_WIDTH / 2});

    // Room outer back wall
    const backWallXMin = side === 1 ? xMax : xMin - WALL_THICKNESS;
    const backWallXMax = side === 1 ? xMax + WALL_THICKNESS : xMin;
    addWall(wallColliders, wallMeshes, `room-${room.room_id}-back`, backWallXMin, backWallXMax, zMin - WALL_THICKNESS, zMax + WALL_THICKNESS);

    // Room north wall (-Z)
    addWall(wallColliders, wallMeshes, `room-${room.room_id}-north`, xMin, xMax, zMin - WALL_THICKNESS, zMin);

    // Room south wall (+Z)
    addWall(wallColliders, wallMeshes, `room-${room.room_id}-south`, xMin, xMax, zMax, zMax + WALL_THICKNESS);

    // Room doorway collider
    const doorXMin = side === 1 ? halfCorr - 0.14 : -halfCorr - 0.14;
    const doorXMax = side === 1 ? halfCorr + 0.14 : -halfCorr + 0.14;
    doorColliders.push({
      id: `door-${room.room_id}`,
      xMin: doorXMin,
      xMax: doorXMax,
      zMin: doorZ - DOOR_WIDTH / 2,
      zMax: doorZ + DOOR_WIDTH / 2,
      height: DOOR_HEIGHT,
      doorRoomId: room.room_id,
    });

    const doorSpec: RoomDoorSpec = {
      roomId: room.room_id,
      titleHe: room.title_he,
      side,
      centerX: side === 1 ? halfCorr : -halfCorr,
      centerZ: doorZ,
      width: DOOR_WIDTH,
      height: DOOR_HEIGHT,
      slideDirZ: -1,
    };
    doors.push(doorSpec);

    // Room sign mounted above doorway facing the corridor
    signs.push({
      id: `sign-room-${room.room_id}`,
      titleHe: `חדר ${index + 1}`,
      subtitleHe: room.title_he,
      badgeEn: room.room_id.split('.').pop() ?? room.room_id,
      x: side === 1 ? halfCorr - 0.22 : -halfCorr + 0.22,
      y: DOOR_HEIGHT + 0.52,
      z: doorZ,
      rotationY: side === 1 ? -Math.PI / 2 : Math.PI / 2,
      width: 2.9,
      height: 0.72,
    });

    const roomStations = createRoomStations(floor.floor, room, xMin, xMax, zMin, zMax, side, doorZ);
    stations.push(...roomStations);

    rooms.push({
      room,
      index,
      side,
      xMin,
      xMax,
      zMin,
      zMax,
      centerX: (xMin + xMax) / 2,
      centerZ,
      door: doorSpec,
      stations: roomStations,
    });
  });

  // Build corridor side walls split cleanly around doorway openings
  for (const side of [1, -1] as const) {
    const openings = sideOpenings[side].sort((a, b) => b.zMax - a.zMax); // descending from corridorZMax down to corridorZMin
    const wxMin = side === 1 ? halfCorr - WALL_THICKNESS / 2 : -halfCorr - WALL_THICKNESS / 2;
    const wxMax = side === 1 ? halfCorr + WALL_THICKNESS / 2 : -halfCorr + WALL_THICKNESS / 2;

    let cursorZ = corridorZMax;
    openings.forEach((op, idx) => {
      if (cursorZ > op.zMax + 0.05) {
        addWall(
          wallColliders,
          wallMeshes,
          `corr-${floor.floor}-${side}-seg-${idx}`,
          wxMin,
          wxMax,
          op.zMax,
          cursorZ,
        );
      }
      // Solid lintel above doorway so no sky leak
      wallMeshes.push({
        x: (wxMin + wxMax) / 2,
        y: DOOR_HEIGHT + (WALL_HEIGHT - DOOR_HEIGHT) / 2,
        z: (op.zMin + op.zMax) / 2,
        w: WALL_THICKNESS,
        h: WALL_HEIGHT - DOOR_HEIGHT,
        d: op.zMax - op.zMin,
        kind: 'wall',
      });
      cursorZ = op.zMin;
    });

    if (cursorZ > corridorZMin + 0.05) {
      addWall(
        wallColliders,
        wallMeshes,
        `corr-${floor.floor}-${side}-end`,
        wxMin,
        wxMax,
        corridorZMin,
        cursorZ,
      );
    }
  }

  // Opposite-side orientation plaque for floors with odd room count (e.g., 3 rooms)
  if (floor.rooms.length % 2 === 1) {
    const lastRow = Math.floor((floor.rooms.length - 1) / 2);
    const oppSide: 1 | -1 = floor.rooms.length % 2 === 1 ? -1 : 1;
    const plazaZ = firstRowCenterZ - lastRow * rowSpacing;
    signs.push({
      id: `sign-plaque-${floor.floor}`,
      titleHe: floor.place_he,
      subtitleHe: floor.title_he,
      badgeEn: floor.title_en,
      x: oppSide === 1 ? halfCorr - 0.22 : -halfCorr + 0.22,
      y: 2.1,
      z: plazaZ,
      rotationY: oppSide === 1 ? -Math.PI / 2 : Math.PI / 2,
      width: 3.4,
      height: 1.0,
    });
  }

  const allXMin = Math.min(-halfCorr - WALL_THICKNESS, ...rooms.map((r) => r.xMin - WALL_THICKNESS));
  const allXMax = Math.max(halfCorr + WALL_THICKNESS, ...rooms.map((r) => r.xMax + WALL_THICKNESS));

  return {
    floor: floor.floor,
    isPenthouse: false,
    titleHe: floor.title_he,
    titleEn: floor.title_en,
    placeHe: floor.place_he,
    zoneId: floor.zone_id,
    ambientTheme: floor.ambient_theme,
    corridorXMin: -halfCorr,
    corridorXMax: halfCorr,
    corridorZMin,
    corridorZMax,
    spawn: {x: 0, z: -0.6, yaw: 0},
    elevatorStation,
    guardianStation,
    penthouseGate: null,
    rooms,
    stations,
    doors,
    signs,
    wallColliders,
    doorColliders,
    wallMeshes,
    bounds: {
      xMin: allXMin,
      xMax: allXMax,
      zMin: corridorZMin - WALL_THICKNESS - 0.9,
      zMax: corridorZMax + elevCabinDepth + WALL_THICKNESS,
    },
  };
}

export function generatePenthouseLayout(examFloor: ExamFloor): FloorLayout {
  const halfW = 6.2;
  const zMax = 4.6;
  const zMin = -13.5;
  const gateZ = -1.6;
  const wallColliders: AABB[] = [];
  const doorColliders: AABB[] = [];
  const wallMeshes: FloorLayout['wallMeshes'] = [];
  const stations: StationSpec[] = [];
  const signs: SignSpec[] = [];

  const phElevHalfDoor = DOOR_WIDTH / 2;
  const phElevHalfW = 1.85;
  const phElevDepth = 3.2;
  addWall(wallColliders, wallMeshes, 'ph-south-left', -halfW - WALL_THICKNESS, -phElevHalfDoor, zMax, zMax + WALL_THICKNESS);
  addWall(wallColliders, wallMeshes, 'ph-south-right', phElevHalfDoor, halfW + WALL_THICKNESS, zMax, zMax + WALL_THICKNESS);
  wallColliders.push(
    {
      id: 'ph-elev-west',
      xMin: -phElevHalfW - WALL_THICKNESS,
      xMax: -phElevHalfW,
      zMin: zMax,
      zMax: zMax + phElevDepth,
    },
    {
      id: 'ph-elev-east',
      xMin: phElevHalfW,
      xMax: phElevHalfW + WALL_THICKNESS,
      zMin: zMax,
      zMax: zMax + phElevDepth,
    },
    {
      id: 'ph-elev-south',
      xMin: -phElevHalfW - WALL_THICKNESS,
      xMax: phElevHalfW + WALL_THICKNESS,
      zMin: zMax + phElevDepth,
      zMax: zMax + phElevDepth + WALL_THICKNESS,
    },
  );
  doorColliders.push({
    id: 'ph-elev-door',
    xMin: -phElevHalfDoor,
    xMax: phElevHalfDoor,
    zMin: zMax - 0.1,
    zMax: zMax + 0.15,
    height: DOOR_HEIGHT,
    isElevatorDoor: true,
  });
  addWall(wallColliders, wallMeshes, 'ph-north', -halfW - WALL_THICKNESS, halfW + WALL_THICKNESS, zMin - WALL_THICKNESS, zMin);
  addWall(wallColliders, wallMeshes, 'ph-west', -halfW - WALL_THICKNESS, -halfW, zMin, zMax);
  addWall(wallColliders, wallMeshes, 'ph-east', halfW, halfW + WALL_THICKNESS, zMin, zMax);

  // Side wing pillars creating a clear security threshold gate
  addWall(wallColliders, wallMeshes, 'ph-gate-left', -halfW, -1.9, gateZ - 0.25, gateZ + 0.25, WALL_HEIGHT);
  addWall(wallColliders, wallMeshes, 'ph-gate-right', 1.9, halfW, gateZ - 0.25, gateZ + 0.25, WALL_HEIGHT);

  doorColliders.push({
    id: 'penthouse-security-gate',
    xMin: -1.95,
    xMax: 1.95,
    zMin: gateZ - 0.25,
    zMax: gateZ + 0.25,
    height: DOOR_HEIGHT + 0.3,
    isPenthouseGate: true,
  });

  const elevatorStation: StationSpec = {
    id: `floor-${examFloor.floor}::elevator`,
    kind: 'elevator',
    roomId: null,
    floor: examFloor.floor,
    titleHe: 'מעלית הבניין',
    subtitleHe: 'פתח דלתות והיכנס לקבינה',
    itemIds: [],
    x: 0,
    y: 0,
    z: zMax,
    rotationY: Math.PI,
    interactRadius: 3.0,
  };
  stations.push(elevatorStation);

  const wingPositions = [
    {x: 3.4, z: -7.6, rot: -0.35},
    {x: -3.4, z: -7.6, rot: 0.35},
    {x: 0, z: -10.8, rot: 0},
  ];
  examFloor.wings.forEach((wing, i) => {
    const pos = wingPositions[i] ?? {x: (i - 1) * 3.0, z: -9.5, rot: 0};
    stations.push({
      id: `exam::${wing.id}`,
      kind: 'exam_wing',
      roomId: null,
      floor: examFloor.floor,
      titleHe: wing.title_he,
      subtitleHe: wing.note_he,
      itemIds: wing.level_ids ?? wing.pool ?? wing.parts ?? [],
      x: pos.x,
      y: 0,
      z: pos.z,
      rotationY: pos.rot,
      interactRadius: 3.2,
    });
  });

  signs.push({
    id: 'sign-ph-north',
    titleHe: examFloor.title_he,
    subtitleHe: `קומה ${examFloor.floor} · ${examFloor.place_he}`,
    badgeEn: examFloor.requires,
    x: 0,
    y: 3.4,
    z: zMin + 0.16,
    rotationY: 0,
    width: 6.4,
    height: 1.15,
  });

  signs.push({
    id: 'sign-ph-gate',
    titleHe: 'אולם המבחנים',
    subtitleHe: 'נפתח לאחר הבסת כל השומרים',
    badgeEn: 'EXAM PENTHOUSE',
    x: 0,
    y: 3.25,
    z: gateZ + 0.3,
    rotationY: 0,
    width: 3.8,
    height: 0.85,
  });

  signs.push({
    id: `sign-floor-elevator-${examFloor.floor}`,
    titleHe: `מעלית · קומה ${examFloor.floor}`,
    subtitleHe: examFloor.place_he,
    badgeEn: 'ELEVATOR',
    x: 0,
    y: 4.62,
    z: zMax - 0.14,
    rotationY: Math.PI,
    width: 4.2,
    height: 0.96,
  });

  return {
    floor: examFloor.floor,
    isPenthouse: true,
    titleHe: examFloor.title_he,
    titleEn: 'Exam Penthouse',
    placeHe: examFloor.place_he,
    zoneId: 'zone_exam_penthouse',
    ambientTheme: 'penthouse_exam',
    corridorXMin: -halfW,
    corridorXMax: halfW,
    corridorZMin: zMin,
    corridorZMax: zMax,
    spawn: {x: 0, z: 1.9, yaw: 0},
    elevatorStation,
    guardianStation: null,
    penthouseGate: {x: 0, z: gateZ, width: 3.8, height: DOOR_HEIGHT + 0.3},
    rooms: [],
    stations,
    doors: [],
    signs,
    wallColliders,
    doorColliders,
    wallMeshes,
    bounds: {
      xMin: -halfW - WALL_THICKNESS,
      xMax: halfW + WALL_THICKNESS,
      zMin: zMin - WALL_THICKNESS,
      zMax: zMax + phElevDepth + WALL_THICKNESS,
    },
  };
}

export function getOpenDoorRoomIds(layout: FloorLayout, save: SaveState): Set<string> {
  const open = new Set<string>();
  for (const roomLayout of layout.rooms) {
    if (isRoomUnlocked(roomLayout.room, save)) {
      open.add(roomLayout.room.room_id);
    }
  }
  return open;
}

export function getActiveColliders(
  layout: FloorLayout,
  building: Building,
  save: SaveState,
  elevatorDoorsOpen = false,
): AABB[] {
  const openRooms = getOpenDoorRoomIds(layout, save);
  const guardianCleared = !layout.isPenthouse && isGuardianCleared(layout.floor, save);
  const penthouseOpen = layout.isPenthouse && isPenthouseUnlocked(building, save);

  const closedDoors = layout.doorColliders.filter((col) => {
    if (col.isElevatorDoor) {
      return !elevatorDoorsOpen;
    }
    if (col.doorRoomId) {
      return !openRooms.has(col.doorRoomId);
    }
    if (col.isGuardianGate) {
      return !guardianCleared;
    }
    if (col.isPenthouseGate) {
      return !penthouseOpen;
    }
    return true;
  });

  return [...layout.wallColliders, ...closedDoors];
}

export function resolveCircleVsAABBs(
  x: number,
  z: number,
  radius: number,
  colliders: AABB[],
  bounds?: FloorLayout['bounds'],
): {x: number; z: number; collided: boolean} {
  let nx = x;
  let nz = z;
  let collided = false;

  // Iterate twice so corner contacts settle cleanly without jitter or tunneling
  for (let pass = 0; pass < 2; pass++) {
    for (const box of colliders) {
      const closestX = Math.max(box.xMin, Math.min(nx, box.xMax));
      const closestZ = Math.max(box.zMin, Math.min(nz, box.zMax));
      const dx = nx - closestX;
      const dz = nz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        collided = true;
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          nx += (dx / dist) * overlap;
          nz += (dz / dist) * overlap;
        } else {
          // Center inside box — push out along shallowest penetration axis
          const penLeft = Math.abs(nx - box.xMin);
          const penRight = Math.abs(box.xMax - nx);
          const penNorth = Math.abs(nz - box.zMin);
          const penSouth = Math.abs(box.zMax - nz);
          const minPen = Math.min(penLeft, penRight, penNorth, penSouth);
          if (minPen === penLeft) nx = box.xMin - radius;
          else if (minPen === penRight) nx = box.xMax + radius;
          else if (minPen === penNorth) nz = box.zMin - radius;
          else nz = box.zMax + radius;
        }
      }
    }
  }

  if (bounds) {
    nx = Math.max(bounds.xMin + radius, Math.min(bounds.xMax - radius, nx));
    nz = Math.max(bounds.zMin + radius, Math.min(bounds.zMax - radius, nz));
  }

  return {x: nx, z: nz, collided};
}

export function getNextHintTarget(
  layout: FloorLayout,
  floorData: Floor | null,
  save: SaveState,
): HintTarget | null {
  if (!floorData || layout.isPenthouse) {
    return null;
  }

  for (const roomLayout of layout.rooms) {
    const room = roomLayout.room;
    if (isRoomCleared(room.room_id, save)) continue;
    if (!isRoomUnlocked(room, save)) continue;

    // 1. Lecture terminal (skip hint if returning learner opted to skip this room)
    const learnStation = roomLayout.stations.find((s) => s.kind === 'learn');
    const learnSkipped = save.skippedLearnRooms.includes(room.room_id);
    if (learnStation && !learnSkipped && !getLearnStatus(learnStation.itemIds, save).complete) {
      return {
        kind: 'learn',
        stationId: learnStation.id,
        roomId: room.room_id,
        floor: layout.floor,
        labelHe: `${room.title_he} · ${learnStation.titleHe}`,
        reasonHe: 'השלם את בלוקי ההוראה בחדר',
        x: learnStation.x,
        z: learnStation.z,
      };
    }

    // 2. First incomplete task bench
    for (const taskStation of roomLayout.stations.filter((s) => s.kind === 'task')) {
      if (!getTaskStatus(taskStation.itemIds[0] ?? '', save).complete) {
        return {
          kind: 'task',
          stationId: taskStation.id,
          roomId: room.room_id,
          floor: layout.floor,
          labelHe: `${room.title_he} · ${taskStation.titleHe}`,
          reasonHe: 'בצע את המשימה המעשית בעמדה',
          x: taskStation.x,
          z: taskStation.z,
        };
      }
    }

    // 3. Door riddle panel
    const riddleStation = roomLayout.stations.find((s) => s.kind === 'door_riddle');
    if (
      riddleStation &&
      !getDoorRiddleStatus(riddleStation.itemIds, room.door_rule.riddle_min_correct, save).complete
    ) {
      return {
        kind: 'door_riddle',
        stationId: riddleStation.id,
        roomId: room.room_id,
        floor: layout.floor,
        labelHe: `${room.title_he} · ${riddleStation.titleHe}`,
        reasonHe: 'ענה על חידת הדלת כדי לפתוח את החדר הבא',
        x: riddleStation.x,
        z: riddleStation.z,
      };
    }
  }

  // 4. Floor guardian
  if (
    layout.guardianStation &&
    isGuardianUnlocked(floorData, save) &&
    !isGuardianCleared(floorData.floor, save)
  ) {
    return {
      kind: 'guardian',
      stationId: layout.guardianStation.id,
      roomId: null,
      floor: layout.floor,
      labelHe: layout.guardianStation.titleHe,
      reasonHe: 'כל החדרים פתוחים — הבס את שומר הקומה כדי לשחרר את המעלית',
      x: layout.guardianStation.x,
      z: layout.guardianStation.z,
    };
  }

  // 5. All cleared on this floor -> elevator
  return {
    kind: 'elevator',
    stationId: layout.elevatorStation.id,
    roomId: null,
    floor: layout.floor,
    labelHe: layout.elevatorStation.titleHe,
    reasonHe: 'הקומה הושלמה — עלה במעלית לקומה הבאה',
    x: layout.elevatorStation.x,
    z: layout.elevatorStation.z,
  };
}
