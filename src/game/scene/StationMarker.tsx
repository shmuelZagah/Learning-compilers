import {useEffect, useMemo} from 'react';
import * as THREE from 'three';
import type {StationSpec} from '../layout';

const LABELS: Partial<Record<StationSpec['kind'], string>> = {
  learn: 'שיעור',
  task: 'תרגול',
  door_riddle: 'יציאה',
};

function createMarkerTexture(step: number, label: string, done: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const color = done ? '#34d399' : '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(4, 4, 248, 88, 44);
    ctx.fillStyle = '#071226';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(204, 48, 34, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#071226';
    ctx.font = '800 40px "Heebo", system-ui, sans-serif';
    ctx.fillText(done ? '✓' : String(step), 204, 50);
    ctx.direction = 'rtl';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(label, 90, 50);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Floating "1 · lesson" badge above a station, always facing the player. */
export function StationMarker({station, step, done}: {station: StationSpec; step: number; done: boolean}) {
  const texture = useMemo(
    () => createMarkerTexture(step, LABELS[station.kind] ?? '', done),
    [step, station.kind, done],
  );
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <sprite position={[station.x, 4.35, station.z]} scale={[1.5, 0.56, 1]} raycast={() => null}>
      <spriteMaterial map={texture} depthWrite={false} />
    </sprite>
  );
}
