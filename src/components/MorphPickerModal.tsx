import React from 'react';
import { Sparkles, X } from 'lucide-react';
import { SuitColor } from '../game/types';

interface MorphTarget {
  id: string;
  name: string;
  color: SuitColor;
  alive: boolean;
  isPlayer: boolean;
}

interface MorphPickerModalProps {
  targets: MorphTarget[];
  onSelect: (targetId: string) => void;
  onClose: () => void;
}

export const MorphPickerModal: React.FC<MorphPickerModalProps> = ({
  targets,
  onSelect,
  onClose,
}) => {
  const validTargets = targets.filter((t) => t.alive && !t.isPlayer);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-4">
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-fuchsia-500/60 bg-[#120b1f] shadow-2xl">
        <div className="flex items-center justify-between border-b border-fuchsia-500/30 bg-fuchsia-950/40 px-4 py-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-fuchsia-300" />
            <div>
              <h3 className="font-display text-base font-bold text-fuchsia-50">
                Choose Morph Target
              </h3>
              <p className="text-[11px] text-fuchsia-200/75">
                Pick a player to transform into inside the cocoon
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-fuchsia-500/35 bg-slate-900/70 p-1.5 text-fuchsia-200 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4">
          {validTargets.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">
              No living players available to morph into.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 max-h-72 overflow-y-auto thin-scroll">
              {validTargets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelect(t.id)}
                  className="flex items-center gap-2.5 rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 py-2.5 text-left transition-colors hover:border-fuchsia-400 hover:bg-fuchsia-950/45"
                >
                  <span
                    className="h-9 w-9 shrink-0 rounded-xl border border-white/20 flex items-center justify-center shadow"
                    style={{ backgroundColor: t.color.hex }}
                  >
                    <span className="h-2.5 w-4.5 rounded-full bg-sky-100/90 translate-x-0.5 -translate-y-0.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-slate-100">
                      {t.name}
                    </div>
                    <div className="text-[10px] font-semibold text-fuchsia-300">
                      Morph into {t.color.name}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="mt-3 w-full rounded-lg border border-slate-700 bg-slate-900 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
