import React from 'react';
import { RotateCcw } from 'lucide-react';

interface QuitModalProps {
  onResume: () => void;
}

export const QuitModal: React.FC<QuitModalProps> = ({ onResume }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#04070e]/95 p-4">
      <div className="w-full max-w-sm rounded-xl border border-slate-800 bg-[#0b111e] p-6 text-center shadow-2xl">
        <h2 className="font-display text-xl font-bold text-slate-100">
          Session Paused
        </h2>
        <p className="mt-2 text-xs text-slate-400">
          Browser security prevents web tabs from closing themselves automatically. You can safely close this tab, or return to Orbit Breach.
        </p>
        <button
          type="button"
          onClick={onResume}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Return to Main Menu</span>
        </button>
      </div>
    </div>
  );
};
