import type {Building, Floor, Room} from '../content/types';
import type {SaveState} from '../state/saveStore';

export type StationKind =
  | 'learn'
  | 'task'
  | 'door_riddle'
  | 'workshop'
  | 'guardian'
  | 'elevator'
  | 'exam_wing'
  | 'mastery_wall'
  | 'review_room'
  | 'past_exams';

export interface StationStatus {
  done: number;
  total: number;
  complete: boolean;
  labelHe: string;
  minRequired?: number;
}

export interface FloorProgress {
  floor: number;
  totalRooms: number;
  clearedRooms: number;
  totalStations: number;
  clearedStations: number;
  guardianUnlocked: boolean;
  guardianCleared: boolean;
  isUnlocked: boolean;
}

export interface HintTarget {
  kind: StationKind;
  stationId: string;
  roomId: string | null;
  floor: number;
  labelHe: string;
  reasonHe: string;
  x: number;
  z: number;
}

export function isRoomCleared(roomId: string, save: SaveState): boolean {
  return save.clearedRooms.includes(roomId);
}

export function isRoomUnlocked(room: Room, save: SaveState): boolean {
  return room.enter_requires.every((reqRoomId) => save.clearedRooms.includes(reqRoomId));
}

export function isGuardianCleared(floorNumber: number, save: SaveState): boolean {
  return save.clearedGuardians.includes(floorNumber);
}

export function isGuardianUnlocked(floor: Floor, save: SaveState): boolean {
  return floor.rooms.every((room) => isRoomCleared(room.room_id, save));
}

export function isPenthouseUnlocked(building: Building, save: SaveState): boolean {
  return building.floors.every((floor) => isGuardianCleared(floor.floor, save));
}

export function isFloorUnlocked(floorNumber: number, building: Building, save: SaveState): boolean {
  if (floorNumber === building.exam_floor.floor) {
    return isPenthouseUnlocked(building, save);
  }
  const sorted = [...building.floors].sort((a, b) => a.floor - b.floor);
  const idx = sorted.findIndex((f) => f.floor === floorNumber);
  if (idx === -1) return false;
  if (idx === 0) return true;
  const prevFloor = sorted[idx - 1];
  if (prevFloor.elevator_unlocks_after === 'guardian') {
    return isGuardianCleared(prevFloor.floor, save);
  }
  return prevFloor.rooms.every((r) => isRoomCleared(r.room_id, save));
}

export function getUnlockedFloors(building: Building, save: SaveState): number[] {
  const numbers = building.floors
    .map((f) => f.floor)
    .sort((a, b) => a - b)
    .filter((f) => isFloorUnlocked(f, building, save));
  if (isPenthouseUnlocked(building, save)) {
    numbers.push(building.exam_floor.floor);
  }
  return numbers;
}

export function isRoomDoorRuleSatisfied(room: Room, save: SaveState): boolean {
  const tasksOk = !room.door_rule.all_tasks_cleared
    ? true
    : room.stations.tasks.every((levelId) => Boolean(save.levelResults[levelId]?.cleared));
  const passedRiddles = room.stations.door_riddle.filter(
    (chId) => Boolean(save.challengeAttempts[chId]?.passed),
  ).length;
  const riddlesOk = passedRiddles >= room.door_rule.riddle_min_correct;
  return tasksOk && riddlesOk;
}

export function getLearnStatus(learnIds: string[], save: SaveState): StationStatus {
  const total = learnIds.length;
  const done = learnIds.filter((id) => save.completedTeachingBlocks.includes(id)).length;
  const complete = total === 0 || done >= total;
  return {
    done,
    total,
    complete,
    labelHe: complete ? `הושלם (${done}/${total})` : `בהתקדמות (${done}/${total})`,
  };
}

export function getTaskStatus(levelId: string, save: SaveState): StationStatus {
  const result = save.levelResults[levelId];
  const complete = Boolean(result?.cleared);
  return {
    done: complete ? 1 : 0,
    total: 1,
    complete,
    labelHe: complete ? 'הושלם' : 'טרם הושלם',
  };
}

export function getDoorRiddleStatus(
  riddleIds: string[],
  minCorrect: number,
  save: SaveState,
): StationStatus {
  const total = riddleIds.length;
  const done = riddleIds.filter((id) => Boolean(save.challengeAttempts[id]?.passed)).length;
  const complete = done >= minCorrect;
  return {
    done,
    total,
    minRequired: minCorrect,
    complete,
    labelHe: complete
      ? `נפתרה (${done}/${minCorrect} נדרש)`
      : `ממתינה (${done}/${minCorrect} נדרש)`,
  };
}

export function getGuardianStatus(floor: Floor, save: SaveState): StationStatus {
  const total = floor.guardian.challenge_ids.length;
  const done = floor.guardian.challenge_ids.filter(
    (id) => Boolean(save.challengeAttempts[id]?.passed),
  ).length;
  const cleared = isGuardianCleared(floor.floor, save);
  const complete = cleared || (floor.guardian.pass_rule === 'all' ? done >= total : done > 0);
  return {
    done: cleared ? total : done,
    total,
    complete,
    labelHe: complete ? 'השומר הובס' : `אתגרי שומר (${done}/${total})`,
  };
}

export function getFloorProgress(floor: Floor, building: Building, save: SaveState): FloorProgress {
  let totalStations = 0;
  let clearedStations = 0;

  for (const room of floor.rooms) {
    totalStations += 1; // learn terminal
    if (getLearnStatus(room.stations.learn, save).complete) clearedStations += 1;

    for (const taskId of room.stations.tasks) {
      totalStations += 1;
      if (getTaskStatus(taskId, save).complete) clearedStations += 1;
    }

    totalStations += 1; // door riddle panel
    if (
      getDoorRiddleStatus(room.stations.door_riddle, room.door_rule.riddle_min_correct, save)
        .complete
    ) {
      clearedStations += 1;
    }
  }

  return {
    floor: floor.floor,
    totalRooms: floor.rooms.length,
    clearedRooms: floor.rooms.filter((r) => isRoomCleared(r.room_id, save)).length,
    totalStations,
    clearedStations,
    guardianUnlocked: isGuardianUnlocked(floor, save),
    guardianCleared: isGuardianCleared(floor.floor, save),
    isUnlocked: isFloorUnlocked(floor.floor, building, save),
  };
}

export function getAllReachableRoomIds(building: Building): string[] {
  return building.floors.flatMap((floor) => floor.rooms.map((room) => room.room_id));
}
