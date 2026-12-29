import {useEffect, useRef} from 'react';
import {drawMotion, MOTION_H, MOTION_W} from './motion';

export function MotionStage({sceneId, progress}: {sceneId: string; progress: number}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (ctx) drawMotion(ctx, sceneId, progress);
  }, [sceneId, progress]);
  return <canvas ref={ref} width={MOTION_W} height={MOTION_H} className="block h-auto w-full" />;
}
