import React from 'react';
import { FolderSync, Volume2, VolumeX, X } from 'lucide-react';
import { GameOptions } from '../game/types';

interface OptionsModalProps {
  options: GameOptions;
  onChange: (next: GameOptions) => void;
  onOpenUpdates?: () => void;
  onClose: () => void;
}

export const OptionsModal: React.FC<OptionsModalProps> = ({
  options,
  onChange,
  onOpenUpdates,
  onClose,
}) => {
  const isDesktop = Boolean(window.orbitUpdater?.isDesktop);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4">
      <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-[#0b111e] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-5">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-100">
              Options
            </h2>
            <p className="text-xs text-slate-400">
              Audio, camera, graphics, and control preferences
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5">
          {/* Audio */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">
                Master Audio
              </span>
              <button
                type="button"
                onClick={() => onChange({ ...options, muted: !options.muted })}
                className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  options.muted
                    ? 'border-rose-500/50 bg-rose-500/20 text-rose-200'
                    : 'border-cyan-500/50 bg-cyan-500/20 text-cyan-100'
                }`}
              >
                {options.muted ? (
                  <>
                    <VolumeX className="h-3.5 w-3.5" />
                    <span>Muted</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Enabled</span>
                  </>
                )}
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                <span>SFX Volume</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {Math.round(options.volume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(options.volume * 100)}
                onChange={(e) =>
                  onChange({
                    ...options,
                    volume: Number(e.target.value) / 100,
                    muted: Number(e.target.value) === 0 ? true : options.muted,
                  })
                }
                className="w-full accent-cyan-400"
              />
            </div>
          </div>

          {/* Camera */}
          <div className="border-t border-slate-800 pt-4 space-y-3">
            <div>
              <div className="flex items-center justify-between text-xs text-slate-300 mb-1">
                <span>Camera Orbit Sensitivity</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {options.cameraSensitivity.toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={20}
                value={Math.round(options.cameraSensitivity * 10)}
                onChange={(e) =>
                  onChange({
                    ...options,
                    cameraSensitivity: Number(e.target.value) / 10,
                  })
                }
                className="w-full accent-cyan-400"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs text-slate-300 mb-1">
                <span>Field of View</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {options.cameraFov}°
                </span>
              </div>
              <input
                type="range"
                min={50}
                max={75}
                value={options.cameraFov}
                onChange={(e) =>
                  onChange({ ...options, cameraFov: Number(e.target.value) })
                }
                className="w-full accent-cyan-400"
              />
            </div>
          </div>

          {/* Graphics */}
          <div className="border-t border-slate-800 pt-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-slate-200">
                Graphics Quality
              </div>
              <div className="text-[11px] text-slate-400">
                High: PC shadows & reflections · Balanced: smooth 60 FPS on mobile
              </div>
            </div>
            <div className="flex gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1 shrink-0">
              {(['high', 'balanced'] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onChange({ ...options, graphicsQuality: q })}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                    options.graphicsQuality === q
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Controls Summary */}
          <div className="border-t border-slate-800 pt-4">
            <div className="text-xs font-semibold text-slate-200 mb-2">
              Controls Reference
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-400">
              <span>Move: WASD / Joystick</span>
              <span>Look: Drag Mouse / Touch</span>
              <span>Use / Wardrobe: E</span>
              <span>Report Body: R</span>
              <span>Kill (Impostor): F</span>
              <span>Vent (Impostor): V</span>
            </div>
          </div>

          {isDesktop && onOpenUpdates && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenUpdates();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-cyan-400"
            >
              <FolderSync className="h-4 w-4 text-cyan-400" />
              <span>Check Game Updates</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
        >
          Save & Close
        </button>
      </div>
    </div>
  );
};
