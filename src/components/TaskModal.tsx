import React, { useEffect, useRef, useState } from 'react';
import { X, CheckCircle2, Fingerprint, Radio, Compass, Fuel } from 'lucide-react';
import { TaskStation } from '../game/types';
import { soundEngine } from '../game/audio';

interface TaskModalProps {
  task: TaskStation;
  onComplete: (taskId: string) => void;
  onCancel: () => void;
}

const WIRE_COLORS = [
  { id: 'red', hex: '#ef4444', label: 'Red' },
  { id: 'blue', hex: '#3b82f6', label: 'Blue' },
  { id: 'yellow', hex: '#eab308', label: 'Amber' },
  { id: 'cyan', hex: '#06b6d4', label: 'Cyan' },
];

export const TaskModal: React.FC<TaskModalProps> = ({
  task,
  onComplete,
  onCancel,
}) => {
  const completedRef = useRef(false);
  const finishTask = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    window.setTimeout(() => onComplete(task.id), 250);
  };

  // 1. Wires State
  const [rightOrder] = useState(() =>
    [...WIRE_COLORS].sort(() => Math.random() - 0.5)
  );
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [matchedWires, setMatchedWires] = useState<string[]>([]);

  // 2. MedScan / Download / Fuel Progress State
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);

  // 3. Reactor Keypad State
  const [sequence] = useState(() =>
    Array.from({ length: 4 }, () => Math.floor(Math.random() * 9) + 1)
  );
  const [showingSeq, setShowingSeq] = useState(true);
  const [activePad, setActivePad] = useState<number | null>(null);
  const [userSeq, setUserSeq] = useState<number[]>([]);
  const [keypadError, setKeypadError] = useState(false);

  // 4. Steering State
  const [targetOffset, setTargetOffset] = useState({ x: 34, y: -26 });

  // Keypad playback sequence
  useEffect(() => {
    if (task.kind !== 'keypad' || !showingSeq) return;
    let step = 0;
    const interval = window.setInterval(() => {
      if (step < sequence.length) {
        setActivePad(sequence[step]);
        soundEngine.playClick();
        window.setTimeout(() => setActivePad(null), 320);
        step++;
      } else {
        setShowingSeq(false);
        clearInterval(interval);
      }
    }, 520);
    return () => clearInterval(interval);
  }, [task.kind, showingSeq, sequence]);

  // Hold timer for MedScan / Fuel
  useEffect(() => {
    if (!holding) return;
    const id = window.setInterval(() => {
      setProgress((prev) => {
        const next = Math.min(100, prev + (task.kind === 'fuel' ? 4 : 3.2));
        if (next >= 100) {
          clearInterval(id);
          finishTask();
        }
        return next;
      });
    }, 60);
    return () => clearInterval(id);
  });

  // Download auto-progress once started
  const [downloading, setDownloading] = useState(false);
  useEffect(() => {
    if (task.kind !== 'download' || !downloading) return;
    const id = window.setInterval(() => {
      setProgress((prev) => {
        const next = Math.min(100, prev + 3.5);
        if (next >= 100) {
          clearInterval(id);
          finishTask();
        }
        return next;
      });
    }, 75);
    return () => clearInterval(id);
  });

  const handleRightWireClick = (colorId: string) => {
    if (!selectedLeft) return;
    if (selectedLeft === colorId) {
      soundEngine.playClick();
      const updated = [...matchedWires, colorId];
      setMatchedWires(updated);
      setSelectedLeft(null);
      if (updated.length === WIRE_COLORS.length) {
        window.setTimeout(() => onComplete(task.id), 260);
      }
    } else {
      setSelectedLeft(null);
    }
  };

  const handleKeypadPress = (num: number) => {
    if (showingSeq) return;
    soundEngine.playClick();
    const next = [...userSeq, num];
    const idx = next.length - 1;
    if (sequence[idx] !== num) {
      setKeypadError(true);
      setUserSeq([]);
      window.setTimeout(() => {
        setKeypadError(false);
        setShowingSeq(true);
      }, 650);
      return;
    }
    setUserSeq(next);
    if (next.length === sequence.length) {
      window.setTimeout(() => onComplete(task.id), 250);
    }
  };

  const handleSteeringClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = e.clientX - (rect.left + rect.width / 2);
    const cy = e.clientY - (rect.top + rect.height / 2);
    if (Math.hypot(cx, cy) < 28) {
      soundEngine.playClick();
      setTargetOffset({ x: 0, y: 0 });
      window.setTimeout(() => onComplete(task.id), 250);
    } else {
      setTargetOffset({ x: cx * 0.35, y: cy * 0.35 });
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-700 bg-[#0b111e] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-100">
              {task.title}
            </h2>
            <p className="text-xs text-slate-400">{task.roomName}</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 1. Fix Wiring */}
        {task.kind === 'wires' && (
          <div>
            <p className="text-xs text-slate-400 mb-3">
              Select a left terminal, then click its matching color on the right.
            </p>
            <div className="grid grid-cols-2 gap-12">
              <div className="space-y-3">
                {WIRE_COLORS.map((w) => {
                  const done = matchedWires.includes(w.id);
                  const active = selectedLeft === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      disabled={done}
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedLeft(w.id);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-xs font-semibold transition-all ${
                        done
                          ? 'border-emerald-500/60 bg-emerald-950/40 text-emerald-300'
                          : active
                            ? 'border-white ring-2 ring-cyan-400'
                            : 'border-slate-700 bg-slate-900 text-slate-200'
                      }`}
                    >
                      <span>{w.label}</span>
                      <span
                        className="h-3.5 w-3.5 rounded-full"
                        style={{ backgroundColor: w.hex }}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="space-y-3">
                {rightOrder.map((w) => {
                  const done = matchedWires.includes(w.id);
                  return (
                    <button
                      key={w.id}
                      type="button"
                      disabled={done}
                      onClick={() => handleRightWireClick(w.id)}
                      className={`flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-xs font-semibold transition-all ${
                        done
                          ? 'border-emerald-500/60 bg-emerald-950/40 text-emerald-300'
                          : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full"
                        style={{ backgroundColor: w.hex }}
                      />
                      <span>{done ? 'Linked' : w.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 2. MedBay Bio-Scan */}
        {task.kind === 'medscan' && (
          <div className="flex flex-col items-center py-4">
            <Fingerprint className="h-14 w-14 text-emerald-400 mb-3" />
            <p className="text-xs text-slate-400 mb-4 text-center">
              Hold the biometric scanner until crew identity verification reaches 100%.
            </p>
            <div className="w-full h-3 rounded-full bg-slate-800 overflow-hidden mb-4">
              <div
                className="h-full bg-emerald-500 transition-all duration-75"
                style={{ width: `${progress}%` }}
              />
            </div>
            <button
              type="button"
              onPointerDown={() => setHolding(true)}
              onPointerUp={() => setHolding(false)}
              onPointerLeave={() => setHolding(false)}
              className="rounded-lg bg-emerald-500 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-emerald-400 active:scale-95"
            >
              {progress >= 100 ? 'Scan Verified' : holding ? 'Scanning...' : 'Hold to Scan'}
            </button>
          </div>
        )}

        {/* 3. Reactor Keypad */}
        {task.kind === 'keypad' && (
          <div className="flex flex-col items-center">
            <p className="text-xs text-slate-400 mb-3">
              {showingSeq
                ? 'Memorize the containment sequence...'
                : keypadError
                  ? 'Incorrect input — replaying sequence...'
                  : `Repeat sequence (${userSeq.length}/${sequence.length})`}
            </p>
            <div className="grid grid-cols-3 gap-2.5 w-52">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => {
                const lit = activePad === num;
                return (
                  <button
                    key={num}
                    type="button"
                    disabled={showingSeq}
                    onClick={() => handleKeypadPress(num)}
                    className={`h-14 rounded-lg border font-mono-num text-lg font-bold transition-colors ${
                      lit
                        ? 'border-cyan-300 bg-cyan-400 text-slate-950'
                        : keypadError
                          ? 'border-rose-500 bg-rose-950 text-rose-200'
                          : 'border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800'
                    }`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. Download / Upload Telemetry */}
        {task.kind === 'download' && (
          <div className="flex flex-col items-center py-4">
            <Radio className="h-12 w-12 text-cyan-400 mb-3" />
            <p className="text-xs text-slate-400 mb-4 text-center">
              Transmit station telemetry packets to central command.
            </p>
            <div className="w-full h-3 rounded-full bg-slate-800 overflow-hidden mb-3">
              <div
                className="h-full bg-cyan-400 transition-all duration-75"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="font-mono-num text-xs text-slate-300 mb-4">
              {Math.round(progress)}%
            </div>
            <button
              type="button"
              disabled={downloading}
              onClick={() => {
                soundEngine.playClick();
                setDownloading(true);
              }}
              className="rounded-lg bg-cyan-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
            >
              {downloading ? 'Transmitting...' : 'Start Upload'}
            </button>
          </div>
        )}

        {/* 5. Navigation / Defense Steering */}
        {task.kind === 'steering' && (
          <div className="flex flex-col items-center">
            <div className="flex items-center gap-2 text-xs text-slate-400 mb-3">
              <Compass className="h-4 w-4 text-cyan-400" />
              <span>Click the center bullseye crosshair to lock course.</span>
            </div>
            <div
              onClick={handleSteeringClick}
              className="relative h-52 w-52 rounded-full border-2 border-cyan-500/40 bg-slate-950 cursor-crosshair flex items-center justify-center overflow-hidden"
            >
              <div className="absolute inset-x-0 top-1/2 h-px bg-cyan-500/25" />
              <div className="absolute inset-y-0 left-1/2 w-px bg-cyan-500/25" />
              <div className="h-12 w-12 rounded-full border border-emerald-400/70 flex items-center justify-center">
                <div className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              </div>
              <div
                className="absolute h-5 w-5 rounded-full border-2 border-amber-400 transition-transform"
                style={{
                  transform: `translate(${targetOffset.x}px, ${targetOffset.y}px)`,
                }}
              />
            </div>
          </div>
        )}

        {/* 6. Refuel Thrusters */}
        {task.kind === 'fuel' && (
          <div className="flex flex-col items-center py-4">
            <Fuel className="h-12 w-12 text-amber-400 mb-3" />
            <p className="text-xs text-slate-400 mb-4 text-center">
              Hold valve release until auxiliary thruster tank reaches capacity.
            </p>
            <div className="w-24 h-36 rounded-lg border-2 border-slate-700 bg-slate-950 overflow-hidden flex flex-col justify-end mb-4">
              <div
                className="w-full bg-amber-500 transition-all duration-75"
                style={{ height: `${progress}%` }}
              />
            </div>
            <button
              type="button"
              onPointerDown={() => setHolding(true)}
              onPointerUp={() => setHolding(false)}
              onPointerLeave={() => setHolding(false)}
              className="rounded-lg bg-amber-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
            >
              {progress >= 100 ? (
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4" /> Full
                </span>
              ) : holding ? (
                'Fueling...'
              ) : (
                'Hold to Refuel'
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
