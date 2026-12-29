/** Registry of the authored animated scenes, addressed as `${roomId}#${index}`. */
import {C, clamp, H, W, type MotionScene} from './kit';
import {ROOM_LESSONS} from './rooms';

export {H as MOTION_H, W as MOTION_W};
export type {Checkpoint, MotionScene} from './kit';

export function motionScene(sceneId: string): MotionScene | undefined {
  const [roomId, index] = sceneId.split('#');
  return ROOM_LESSONS[roomId ?? '']?.[Number(index)];
}

export const hasMotion = (sceneId: string) => Boolean(motionScene(sceneId));

export function drawMotion(ctx: CanvasRenderingContext2D, sceneId: string, t: number) {
  ctx.save();
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  motionScene(sceneId)?.draw(ctx, clamp(t));
  ctx.restore();
}

const last = <T extends {at: number}>(items: T[], t: number) => items.filter((i) => i.at <= t).pop() ?? items[0];

export const captionAt = (sceneId: string, t: number): string =>
  last(motionScene(sceneId)?.captions ?? [], t)?.he ?? '';

export const rulesAt = (sceneId: string, t: number): string[] =>
  (motionScene(sceneId)?.rules ?? []).filter((r) => r.at <= t).map((r) => r.he);
