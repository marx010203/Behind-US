import React from 'react';
import { Map as MapIcon, X } from 'lucide-react';
import {
  ROOM_ZONES,
  SABOTAGE_FIX_PANELS,
  TASK_STATIONS,
  VENTS,
} from '../game/mapData';
import { Role, SabotageType, isCrewRole, isImpostorRole } from '../game/types';

interface StationMapModalProps {
  playerRoomName: string;
  playerPos: { x: number; z: number; rotY: number };
  playerRole: Role;
  playerTasks: { id: string; title: string; roomName: string; done: boolean }[];
  sabotageType: SabotageType;
  onClose: () => void;
}

export const StationMapModal: React.FC<StationMapModalProps> = ({
  playerRoomName,
  playerPos,
  playerRole,
  playerTasks,
  sabotageType,
  onClose,
}) => {
  const minX = -38;
  const maxX = 37;
  const minZ = -25;
  const maxZ = 28;
  const width = maxX - minX;
  const height = maxZ - minZ;

  const isCrew = isCrewRole(playerRole);
  const canVent = isImpostorRole(playerRole) || playerRole === 'engineer';
  const taskStatusMap = new Map(playerTasks.map((t) => [t.id, t.done]));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 md:p-6">
      <div className="flex w-full max-w-4xl flex-col rounded-xl border border-slate-700 bg-[#090f1d] shadow-2xl overflow-hidden max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <MapIcon className="h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="font-display text-base md:text-lg font-bold text-slate-50">
                Orbit Station Skeld-9 · Tactical Map
              </h2>
              <p className="text-xs text-slate-400">
                Current Sector: <span className="text-cyan-300 font-semibold">{playerRoomName}</span>
                <span className="mx-2">·</span>
                <span>Press Tab or Esc to close</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Interactive Map Blueprint */}
        <div className="p-3 md:p-5 bg-[#060a14] flex-1 flex items-center justify-center overflow-auto">
          <svg
            viewBox={`${minX} ${minZ} ${width} ${height}`}
            className="w-full max-h-[64vh] rounded-lg border border-slate-800 bg-[#070d1a]"
          >
            {/* Grid Lines */}
            <defs>
              <pattern id="mapGrid" width="4" height="4" patternUnits="userSpaceOnUse">
                <path
                  d="M 4 0 L 0 0 0 4"
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="0.12"
                />
              </pattern>
            </defs>
            <rect x={minX} y={minZ} width={width} height={height} fill="url(#mapGrid)" />

            {/* Rooms & Corridors */}
            {ROOM_ZONES.map((z, idx) => (
              <rect
                key={`${z.id}-${idx}`}
                x={z.minX}
                y={z.minZ}
                width={z.maxX - z.minX}
                height={z.maxZ - z.minZ}
                fill={z.isHallway ? '#182235' : '#223149'}
                stroke={z.isHallway ? '#334155' : '#475569'}
                strokeWidth={0.35}
                rx={0.5}
              />
            ))}

            {/* Cafeteria Center Table + Emergency Button */}
            <circle cx={0} cy={0} r={2.4} fill="#0f172a" stroke="#64748b" strokeWidth={0.35} />
            <circle cx={0} cy={0} r={0.65} fill="#ef4444" />

            {/* Cafeteria Wardrobe Booth */}
            <rect x={-7.8} y={-7.8} width={2.1} height={2.1} rx={0.3} fill="#38bdf8" opacity={0.85} />
            <text x={-6.75} y={-4.6} textAnchor="middle" fill="#7dd3fc" fontSize="1.35" fontWeight="600">
              Wardrobe
            </text>

            {/* Full Sector Names */}
            {ROOM_ZONES.filter((z) => !z.isHallway).map((z) => (
              <text
                key={`map-lbl-${z.id}`}
                x={(z.minX + z.maxX) / 2}
                y={z.minZ + 2.2}
                textAnchor="middle"
                fill="#e2e8f0"
                fontSize="1.85"
                fontWeight="700"
              >
                {z.name}
              </text>
            ))}

            {/* Vent Network Icons (Impostor, Shapeshifter & Engineer) */}
            {canVent &&
              VENTS.map((v) => (
                <g key={v.id} transform={`translate(${v.x}, ${v.z})`}>
                  <rect
                    x={-0.8}
                    y={-0.8}
                    width={1.6}
                    height={1.6}
                    rx={0.25}
                    fill="#334155"
                    stroke="#38bdf8"
                    strokeWidth={0.25}
                  />
                  <line x1={-0.45} y1={-0.25} x2={0.45} y2={-0.25} stroke="#94a3b8" strokeWidth={0.18} />
                  <line x1={-0.45} y1={0.25} x2={0.45} y2={0.25} stroke="#94a3b8" strokeWidth={0.18} />
                </g>
              ))}

            {/* Task Locations with Labels */}
            {TASK_STATIONS.map((t) => {
              const hasTask = taskStatusMap.has(t.id);
              const done = taskStatusMap.get(t.id) ?? false;
              if (!hasTask && isCrew) {
                return (
                  <g key={t.id} transform={`translate(${t.x}, ${t.z})`} opacity={0.35}>
                    <rect x={-0.55} y={-0.55} width={1.1} height={1.1} rx={0.2} fill="#64748b" />
                  </g>
                );
              }
              if (!hasTask && !isCrew) return null;
              return (
                <g key={t.id} transform={`translate(${t.x}, ${t.z})`}>
                  <circle
                    r={1.4}
                    fill={done ? '#10b981' : '#facc15'}
                    stroke="#0f172a"
                    strokeWidth={0.35}
                  />
                  <text
                    y={-2.0}
                    textAnchor="middle"
                    fill={done ? '#6ee7b7' : '#fef08a'}
                    fontSize="1.35"
                    fontWeight="700"
                  >
                    {t.title}
                  </text>
                </g>
              );
            })}

            {/* Sabotage Alert Marker */}
            {sabotageType && (
              <g
                transform={`translate(${SABOTAGE_FIX_PANELS[sabotageType].x}, ${SABOTAGE_FIX_PANELS[sabotageType].z})`}
              >
                <circle r={2.5} fill="none" stroke="#ef4444" strokeWidth={0.65} />
                <circle r={1.0} fill="#ef4444" />
                <text y={-3.1} textAnchor="middle" fill="#fda4af" fontSize="1.5" fontWeight="800">
                  FIX {sabotageType.toUpperCase()}!
                </text>
              </g>
            )}

            {/* Player Location Marker */}
            <g transform={`translate(${playerPos.x}, ${playerPos.z})`}>
              <circle
                r={1.65}
                fill={isCrew ? '#22d3ee' : '#f43f5e'}
                stroke="#ffffff"
                strokeWidth={0.45}
              />
              <text y={3.1} textAnchor="middle" fill="#ffffff" fontSize="1.45" fontWeight="800">
                YOU
              </text>
            </g>
          </svg>
        </div>

        {/* Map Legend */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-[#0b111e] px-5 py-3 text-xs text-slate-300">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-cyan-400 border border-white" />
              <span>Your Position</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-yellow-400" />
              <span>Active Task</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-emerald-500" />
              <span>Completed Task</span>
            </span>
            {canVent && (
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-sm border border-cyan-400 bg-slate-700" />
                <span>Station Vent</span>
              </span>
            )}
          </div>
          <span className="text-slate-400">10 Sectors · 9 Task Stations</span>
        </div>
      </div>
    </div>
  );
};
