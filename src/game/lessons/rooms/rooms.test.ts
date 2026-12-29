import {describe, expect, it} from 'vitest';
import {ROOM_LESSONS} from '.';
import building from '../../../../public/game/building.json';

/** A canvas context that accepts every call, to run scenes without a browser. */
const fakeCtx = () =>
  new Proxy({} as Record<string | symbol, unknown>, {
    get: (target, key) =>
      key in target ? target[key] : key === 'measureText' ? () => ({width: 10}) : () => undefined,
    set: (target, key, value) => ((target[key] = value), true),
  }) as unknown as CanvasRenderingContext2D;

describe('authored animated lessons', () => {
  it('covers every room in the building', () => {
    const rooms = JSON.stringify(building).match(/"\d\d-[a-z0-9-]+\.[a-z0-9-]+"/g) ?? [];
    expect(rooms.length).toBeGreaterThan(0);
    for (const id of rooms) expect(ROOM_LESSONS[id.slice(1, -1)], id).toBeDefined();
  });

  it('every scene is well formed and draws at any moment', () => {
    for (const [room, scenes] of Object.entries(ROOM_LESSONS)) {
      expect(scenes.length, room).toBeGreaterThan(0);
      for (const scene of scenes) {
        const where = `${room} · ${scene.titleHe}`;
        expect(scene.durationSec, where).toBeGreaterThanOrEqual(8);
        expect(scene.captions[0]?.at, where).toBe(0);
        expect(scene.rules.length, where).toBeGreaterThan(0);
        const q = scene.checkpoint;
        if (q) {
          expect(q.options[q.correct], where).toBeDefined();
          expect(new Set(q.options).size, where).toBe(q.options.length);
        }
        const ctx = fakeCtx();
        for (let i = 0; i <= 20; i++) expect(() => scene.draw(ctx, i / 20), where).not.toThrow();
      }
    }
  });
});
