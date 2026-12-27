import fs from 'node:fs';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import type {Building} from '../content/types';
import {
  completeTeachingBlock,
  createDefaultSave,
  markGuardianCleared,
  markNarrativeSeen,
  markRoomCleared,
  recordChallengeAttempt,
  recordLevelResult,
} from '../state/saveStore';
import {
  getAllReachableRoomIds,
  getFloorProgress,
  getUnlockedFloors,
  isFloorUnlocked,
  isGuardianCleared,
  isGuardianUnlocked,
  isPenthouseUnlocked,
  isRoomDoorRuleSatisfied,
  isRoomUnlocked,
} from './locks';

const buildingPath = path.resolve(process.cwd(), 'public/game/building.json');
const building = JSON.parse(fs.readFileSync(buildingPath, 'utf-8')) as Building;

describe('game lock logic', () => {
  it('enforces room enter_requires dependencies', () => {
    const floor0 = building.floors[0];
    const [room0, room1] = floor0.rooms;
    let save = createDefaultSave();

    expect(isRoomUnlocked(room0, save)).toBe(true);
    expect(isRoomUnlocked(room1, save)).toBe(false);

    save = markRoomCleared(save, room0.room_id);
    expect(isRoomUnlocked(room1, save)).toBe(true);
  });

  it('validates door_rule (all_tasks_cleared + riddle_min_correct)', () => {
    const room = building.floors[0].rooms[1]; // has 2 tasks and riddle_min_correct: 2
    let save = createDefaultSave();
    expect(isRoomDoorRuleSatisfied(room, save)).toBe(false);

    // Clear only tasks -> still blocked by riddle
    for (const taskId of room.stations.tasks) {
      save = recordLevelResult(save, taskId, {stars: 2, mistakes: 0, cleared: true});
    }
    expect(isRoomDoorRuleSatisfied(room, save)).toBe(false);

    // Pass 1 riddle -> still below min_correct (2)
    save = recordChallengeAttempt(save, room.stations.door_riddle[0], {score: 100, passed: true});
    expect(isRoomDoorRuleSatisfied(room, save)).toBe(false);

    // Pass 2nd riddle -> satisfied!
    save = recordChallengeAttempt(save, room.stations.door_riddle[1], {score: 100, passed: true});
    expect(isRoomDoorRuleSatisfied(room, save)).toBe(true);
  });

  it('unlocks guardian only after every room on the floor is cleared', () => {
    const floor1 = building.floors[1];
    let save = createDefaultSave();
    expect(isGuardianUnlocked(floor1, save)).toBe(false);

    for (let i = 0; i < floor1.rooms.length - 1; i++) {
      save = markRoomCleared(save, floor1.rooms[i].room_id);
      expect(isGuardianUnlocked(floor1, save)).toBe(false);
    }

    save = markRoomCleared(save, floor1.rooms[floor1.rooms.length - 1].room_id);
    expect(isGuardianUnlocked(floor1, save)).toBe(true);
    expect(isGuardianCleared(floor1.floor, save)).toBe(false);
  });

  it('unlocks elevator floors sequentially via guardian clear', () => {
    let save = createDefaultSave();
    expect(isFloorUnlocked(0, building, save)).toBe(true);
    expect(isFloorUnlocked(1, building, save)).toBe(false);
    expect(getUnlockedFloors(building, save)).toEqual([0]);

    save = markGuardianCleared(save, 0);
    expect(isFloorUnlocked(1, building, save)).toBe(true);
    expect(isFloorUnlocked(2, building, save)).toBe(false);
    expect(getUnlockedFloors(building, save)).toEqual([0, 1]);

    save = markGuardianCleared(save, 1);
    save = markGuardianCleared(save, 2);
    expect(getUnlockedFloors(building, save)).toEqual([0, 1, 2, 3]);
  });

  it('keeps exam penthouse locked until ALL 11 floor guardians are cleared', () => {
    let save = createDefaultSave();
    expect(isPenthouseUnlocked(building, save)).toBe(false);
    expect(isFloorUnlocked(building.exam_floor.floor, building, save)).toBe(false);

    // Clear 10 of 11 guardians
    for (let i = 0; i < building.floors.length - 1; i++) {
      save = markGuardianCleared(save, building.floors[i].floor);
    }
    expect(isPenthouseUnlocked(building, save)).toBe(false);
    expect(isFloorUnlocked(building.exam_floor.floor, building, save)).toBe(false);

    // Clear final guardian (floor 10)
    save = markGuardianCleared(save, building.floors[building.floors.length - 1].floor);
    expect(isPenthouseUnlocked(building, save)).toBe(true);
    expect(isFloorUnlocked(building.exam_floor.floor, building, save)).toBe(true);
    expect(getUnlockedFloors(building, save)).toContain(building.exam_floor.floor);
  });

  it('tracks floor progress and seenNarratives accurately', () => {
    const floor0 = building.floors[0];
    const room0 = floor0.rooms[0];
    let save = createDefaultSave();

    const initial = getFloorProgress(floor0, building, save);
    expect(initial.totalRooms).toBe(2);
    expect(initial.clearedRooms).toBe(0);
    expect(initial.clearedStations).toBe(0);

    for (const tbId of room0.stations.learn) {
      save = completeTeachingBlock(save, tbId);
    }
    save = markNarrativeSeen(save, 0);
    expect(save.seenNarratives).toEqual([0]);

    const updated = getFloorProgress(floor0, building, save);
    expect(updated.clearedStations).toBe(1);
    expect(getAllReachableRoomIds(building)).toHaveLength(32);
  });
});
