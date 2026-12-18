import React from 'react';
import { ROOM_ZONES, SABOTAGE_FIX_PANELS, TASK_STATIONS } from '../game/mapData';
import { Role, SabotageType, isCrewRole } from '../game/types';

interface MiniMapProps {
  playerPos: { x: number; z: number; rotY: number };
  playerTasks: { id: string; done: boolean }[];
  playerRole: Role;
  sabotageType: SabotageType;
  onExpandMap: () => void;
}

export const MiniMap: React.FC<MiniMapProps> = ({
  playerPos,
  playerTasks,
  playerRole,
  sabotageType,
  onExpandMap,
}) => {
  const minX = -37;
  const maxX = 36;
  const minZ = -24;
  const maxZ = 27;
  const width = maxX - minX;
  const height = maxZ - minZ;

  const isCrew = isCrewRole(playerRole);
  const unfinishedIds = new Set(playerTasks.filter((t) => !t.done).map((t) => t.id));

  return (
    <button
      type="button"
      onClick={onExpandMap}
      title="Open Full Station Map [Tab]"
      className="group relative rounded-xl border border-slate-800 bg-[#090e1a]/92 p-2.5 shadow-xl transition-colors hover:border-cyan-400/70 text-left"
    >
      <svg
        viewBox={`${minX} ${minZ} ${width} ${height}`}
        className="h-32 w-44 md:h-36 md:w-52 block"
      >
        {/* Walkable Rooms & Corridors */}
        {ROOM_ZONES.map((z, idx) => (
          <rect
            key={`${z.id}-${idx}`}
            x={z.minX}
            y={z.minZ}
            width={z.maxX - z.minX}
            height={z.maxZ - z.minZ}
            fill={z.isHallway ? '#1e293b' : '#253349'}
            stroke="#475569"
            strokeWidth={0.45}
            rx={0.5}
          />
        ))}

        {/* Cafeteria Center Table */}
        <circle cx={0} cy={0} r={2.4} fill="#0f172a" stroke="#64748b" strokeWidth={0.4} />

        {/* Cafeteria Wardrobe Booth */}
        <rect x={-7.8} y={-7.8} width={2.1} height={2.1} rx={0.35} fill="#38bdf8" opacity={0.85} />

        {/* Room Labels */}
        {ROOM_ZONES.filter((z) => !z.isHallway).map((z) => (
          <text
            key={`lbl-${z.id}`}
            x={(z.minX + z.maxX) / 2}
            y={(z.minZ + z.maxZ) / 2 + 0.9}
            textAnchor="middle"
            fill="#cbd5e1"
            fontSize="2.2"
            fontWeight="700"
          >
            {z.name.split(' ')[0]}
          </text>
        ))}

        {/* Player Unfinished Task Markers */}
        {isCrew &&
          TASK_STATIONS.filter((t) => unfinishedIds.has(t.id)).map((t) => (
            <g key={t.id} transform={`translate(${t.x}, ${t.z})`}>
              <circle r={1.45} fill="#facc15" stroke="#0f172a" strokeWidth={0.35} />
            </g>
          ))}

        {/* Sabotage Target Marker */}
        {sabotageType && (
          <g
            transform={`translate(${SABOTAGE_FIX_PANELS[sabotageType].x}, ${SABOTAGE_FIX_PANELS[sabotageType].z})`}
          >
            <circle r={2.1} fill="none" stroke="#ef4444" strokeWidth={0.8} />
            <circle r={0.9} fill="#ef4444" />
          </g>
        )}

        {/* Player Indicator */}
        <g transform={`translate(${playerPos.x}, ${playerPos.z})`}>
          <circle
            r={1.7}
            fill={isCrew ? '#22d3ee' : '#f43f5e'}
            stroke="#ffffff"
            strokeWidth={0.5}
          />
        </g>
      </svg>

      <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
        <span className="group-hover:text-cyan-300 transition-colors">Full Map [Tab]</span>
        <span className="text-yellow-300/90">● Task</span>
      </div>
    </button>
  );
};
