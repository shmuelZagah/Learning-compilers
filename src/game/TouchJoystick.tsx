import {useRef, useState, type PointerEvent} from 'react';

export function TouchJoystick({
  onChange,
}: {
  onChange: (vec: {x: number; y: number}) => void;
}) {
  const padRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({x: 0, y: 0});
  const activeId = useRef<number | null>(null);
  const radius = 38;

  const updateFromClient = (clientX: number, clientY: number) => {
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > radius) {
      dx = (dx / dist) * radius;
      dy = (dy / dist) * radius;
    }
    setKnob({x: dx, y: dy});
    onChange({x: dx / radius, y: dy / radius});
  };

  const handleDown = (e: PointerEvent<HTMLDivElement>) => {
    activeId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClient(e.clientX, e.clientY);
  };

  const handleMove = (e: PointerEvent<HTMLDivElement>) => {
    if (activeId.current !== e.pointerId) return;
    updateFromClient(e.clientX, e.clientY);
  };

  const handleUp = (e: PointerEvent<HTMLDivElement>) => {
    if (activeId.current !== e.pointerId) return;
    activeId.current = null;
    setKnob({x: 0, y: 0});
    onChange({x: 0, y: 0});
  };

  return (
    <div
      ref={padRef}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      aria-label="ג'ויסטיק תנועה"
      className="relative flex h-24 w-24 touch-none items-center justify-center rounded-full border border-white/25 bg-slate-950/65"
    >
      <div
        className="h-10 w-10 rounded-full border border-sky-300/80 bg-sky-400/50 transition-transform duration-75"
        style={{transform: `translate(${knob.x}px, ${knob.y}px)`}}
      />
    </div>
  );
}
