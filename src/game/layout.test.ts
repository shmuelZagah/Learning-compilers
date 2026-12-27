import fs from 'node:fs';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import type {Building} from '../content/types';
import {
  completeTeachingBlock,
  createDefaultSave,
  markGuardianCleared,
  markRoomCleared,
  recordChallengeAttempt,
  recordLevelResult,
} from '../state/saveStore';
import {
  PLAYER_RADIUS,
  generateFloorLayout,
  generatePenthouseLayout,
  getActiveColliders,
  getNextHintTarget,
  resolveCircleVsAABBs,
} from './layout';
import {getAllReachableRoomIds} from './locks';
import {FLOOR_THEMES} from './themes';

const buildingPath = path.resolve(process.cwd(), 'public/game/building.json');
const building = JSON.parse(fs.readFileSync(buildingPath, 'utf-8')) as Building;

describe('procedural floor layout & reachability', () => {
  it('has a distinct theme entry for every ambient_theme in building.json', () => {
    for (const floor of building.floors) {
      expect(FLOOR_THEMES[floor.ambient_theme]).toBeDefined();
    }
    expect(FLOOR_THEMES.penthouse_exam).toBeDefined();
  });

  it('reaches every single room_id (32/32) across all floors in procedural 3D/2D layouts', () => {
    const expectedIds = getAllReachableRoomIds(building);
    const layoutRoomIds: string[] = [];

    for (const floor of building.floors) {
      const layout = generateFloorLayout(floor);
      expect(layout.elevatorStation.kind).toBe('elevator');
      expect(layout.guardianStation?.kind).toBe('guardian');
      expect(layout.signs.length).toBeGreaterThanOrEqual(2);

      // Verify consistent 3 station types inside every room:
      // 1 lecture terminal, 1 bench per tasks[], 1 door riddle panel
      for (const rl of layout.rooms) {
        layoutRoomIds.push(rl.room.room_id);
        const learnStations = rl.stations.filter((s) => s.kind === 'learn');
        const taskStations = rl.stations.filter((s) => s.kind === 'task');
        const riddleStations = rl.stations.filter((s) => s.kind === 'door_riddle');
        expect(learnStations).toHaveLength(1);
        expect(taskStations).toHaveLength(rl.room.stations.tasks.length);
        expect(riddleStations).toHaveLength(1);
      }

      // Every room door exists for every room in order
      expect(layout.doors.map((d) => d.roomId)).toEqual(floor.rooms.map((r) => r.room_id));
    }

    expect(layoutRoomIds.sort()).toEqual(expectedIds.sort());

    // Penthouse layout exposes all 3 exam wings + security gate
    const ph = generatePenthouseLayout(building.exam_floor);
    expect(ph.isPenthouse).toBe(true);
    expect(ph.penthouseGate).not.toBeNull();
    expect(ph.stations.filter((s) => s.kind === 'exam_wing')).toHaveLength(
      building.exam_floor.wings.length,
    );
  });

  it('blocks locked room doors and map bounds, then allows passage when unlocked', () => {
    const floor0 = building.floors[0];
    const layout = generateFloorLayout(floor0);
    const [room0, room1] = layout.rooms;
    let save = createDefaultSave();

    // Try walking from the corridor (+X) straight into Room 1's locked door (side = -1 -> -X)
    const collidersLocked = getActiveColliders(layout, building, save);
    const attemptLocked = resolveCircleVsAABBs(
      room1.door.centerX + 0.15,
      room1.door.centerZ,
      PLAYER_RADIUS,
      collidersLocked,
      layout.bounds,
    );
    expect(attemptLocked.collided).toBe(true);
    expect(attemptLocked.x).toBeGreaterThan(room1.door.centerX);

    // Try walking out of map north/south bounds
    const oob = resolveCircleVsAABBs(0, layout.bounds.zMax + 10, PLAYER_RADIUS, collidersLocked, layout.bounds);
    expect(oob.z).toBeLessThanOrEqual(layout.bounds.zMax - PLAYER_RADIUS);

    // Unlock Room 1 by clearing Room 0 -> doorway opens cleanly!
    save = markRoomCleared(save, room0.room.room_id);
    const collidersOpen = getActiveColliders(layout, building, save);
    const passThrough = resolveCircleVsAABBs(
      room1.door.centerX,
      room1.door.centerZ,
      PLAYER_RADIUS,
      collidersOpen,
      layout.bounds,
    );
    expect(passThrough.collided).toBe(false);
  });

  it('points the hint arrow sequentially: learn -> task -> door_riddle -> guardian -> elevator', () => {
    const floor0 = building.floors[0];
    const layout = generateFloorLayout(floor0);
    const room0 = floor0.rooms[0];
    let save = createDefaultSave();

    // 1. Starts pointing to Room 0 learn terminal
    expect(getNextHintTarget(layout, floor0, save)?.kind).toBe('learn');

    // 2. Complete all learn blocks -> points to task bench
    for (const tbId of room0.stations.learn) {
      save = completeTeachingBlock(save, tbId);
    }
    expect(getNextHintTarget(layout, floor0, save)?.kind).toBe('task');

    // 3. Complete all tasks -> points to door_riddle
    for (const taskId of room0.stations.tasks) {
      save = recordLevelResult(save, taskId, {stars: 3, mistakes: 0, cleared: true});
    }
    expect(getNextHintTarget(layout, floor0, save)?.kind).toBe('door_riddle');

    // 4. Pass door riddle & mark both rooms cleared -> points to guardian
    for (const chId of room0.stations.door_riddle) {
      save = recordChallengeAttempt(save, chId, {score: 100, passed: true});
    }
    save = markRoomCleared(save, room0.room_id);
    save = markRoomCleared(save, floor0.rooms[1].room_id);
    expect(getNextHintTarget(layout, floor0, save)?.kind).toBe('guardian');

    // 5. Clear guardian -> points to elevator
    save = markGuardianCleared(save, floor0.floor);
    expect(getNextHintTarget(layout, floor0, save)?.kind).toBe('elevator');
  });
});
