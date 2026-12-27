import type {SaveState} from '../state/saveStore';
import type {FloorLayout} from './layout';
import {isRoomCleared, isRoomUnlocked, type HintTarget} from './locks';

export function Minimap({
  layout,
  save,
  playerPose,
  hintTarget,
}: {
  layout: FloorLayout;
  save: SaveState;
  playerPose: {x: number; z: number; yaw: number};
  hintTarget: HintTarget | null;
}) {
  const pad = 1.6;
  const minX = layout.bounds.xMin - pad;
  const maxX = layout.bounds.xMax + pad;
  const minZ = layout.bounds.zMin - pad;
  const maxZ = layout.bounds.zMax + pad;
  const width = maxX - minX;
  const height = maxZ - minZ;

  // Facing cone vector from yaw (yaw 0 faces -Z)
  const fx = -Math.sin(playerPose.yaw);
  const fz = -Math.cos(playerPose.yaw);
  const coneLen = 2.0;
  const spread = 0.52;
  const lx = playerPose.x + (-Math.sin(playerPose.yaw + spread)) * coneLen;
  const lz = playerPose.z + (-Math.cos(playerPose.yaw + spread)) * coneLen;
  const rx = playerPose.x + (-Math.sin(playerPose.yaw - spread)) * coneLen;
  const rz = playerPose.z + (-Math.cos(playerPose.yaw - spread)) * coneLen;

  return (
    <div
      className="pointer-events-none w-36 rounded-xl border border-white/15 bg-slate-950/88 p-2 shadow-lg"
      aria-label="מפת קומה"
    >
      <svg
        viewBox={`${minX} ${minZ} ${width} ${height}`}
        className="h-28 w-full"
        role="img"
        aria-label={`מיני־מפה של קומה ${layout.floor}`}
      >
        {/* Corridor */}
        <rect
          x={layout.corridorXMin}
          y={layout.corridorZMin}
          width={layout.corridorXMax - layout.corridorXMin}
          height={layout.corridorZMax - layout.corridorZMin}
          fill="#1e293b"
          stroke="#475569"
          strokeWidth={0.22}
        />

        {/* Rooms */}
        {layout.rooms.map((rl) => {
          const cleared = isRoomCleared(rl.room.room_id, save);
          const unlocked = isRoomUnlocked(rl.room, save);
          const fill = cleared ? '#065f46' : unlocked ? '#1e3a5f' : '#334155';
          const stroke = cleared ? '#34d399' : unlocked ? '#60a5fa' : '#64748b';
          return (
            <rect
              key={rl.room.room_id}
              x={rl.xMin}
              y={rl.zMin}
              width={rl.xMax - rl.xMin}
              height={rl.zMax - rl.zMin}
              fill={fill}
              stroke={stroke}
              strokeWidth={0.24}
            />
          );
        })}

        {/* Elevator */}
        <rect
          x={layout.elevatorStation.x - 1.2}
          y={layout.elevatorStation.z - 0.5}
          width={2.4}
          height={1.1}
          fill="#0284c7"
        />

        {/* Guardian gate */}
        {layout.guardianStation && (
          <rect
            x={layout.guardianStation.x - 1.3}
            y={layout.guardianStation.z - 0.7}
            width={2.6}
            height={0.9}
            fill="#f59e0b"
          />
        )}

        {/* Hint target beacon */}
        {hintTarget && (
          <circle
            cx={hintTarget.x}
            cy={hintTarget.z}
            r={0.62}
            fill="#facc15"
            stroke="#fef9c3"
            strokeWidth={0.2}
          />
        )}

        {/* Facing wedge */}
        <polygon
          points={`${playerPose.x},${playerPose.z} ${lx},${lz} ${rx},${rz}`}
          fill="rgba(56, 189, 248, 0.35)"
        />
        {/* Player dot */}
        <circle
          cx={playerPose.x}
          cy={playerPose.z}
          r={0.55}
          fill="#38bdf8"
          stroke="#ffffff"
          strokeWidth={0.2}
        />
        {/* Heading line */}
        <line
          x1={playerPose.x}
          y1={playerPose.z}
          x2={playerPose.x + fx * 1.1}
          y2={playerPose.z + fz * 1.1}
          stroke="#ffffff"
          strokeWidth={0.2}
        />
      </svg>
    </div>
  );
}
