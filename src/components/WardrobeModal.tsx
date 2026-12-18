import React, { useState } from 'react';
import { Check, Crown, Lock, Palette, PawPrint, Shirt, Sparkles, X } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { getLevelProgress, isPetUnlocked } from '../game/profile';
import {
  HATS,
  HatId,
  OUTFITS,
  OutfitId,
  PETS,
  PetId,
  SUIT_COLORS,
} from '../game/types';

interface WardrobeModalProps {
  colorId: string;
  hatId: HatId;
  outfitId: OutfitId;
  petId: PetId;
  playerExp: number;
  onChangeAppearance: (
    colorId: string,
    hatId: HatId,
    outfitId: OutfitId,
    petId: PetId
  ) => void;
  onClose: () => void;
}

export const WardrobeModal: React.FC<WardrobeModalProps> = ({
  colorId,
  hatId,
  outfitId,
  petId,
  playerExp,
  onChangeAppearance,
  onClose,
}) => {
  const [tab, setTab] = useState<'hats' | 'clothes' | 'pets' | 'color'>('hats');
  const levelInfo = getLevelProgress(playerExp);

  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-end p-4 md:p-8">
      <div className="pointer-events-auto w-full max-w-md rounded-xl border border-slate-700 bg-[#0b111e]/95 p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-100">
              Crew Wardrobe & Pets
            </h2>
            <p className="text-xs text-slate-400">
              Customize clothes, hats, 3D companion pets, and EVA suit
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

        {/* Player Level & EXP Banner */}
        <div className="mb-3.5 rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-2">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="flex items-center gap-1.5 font-semibold text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Level {levelInfo.level} Crewmate</span>
            </span>
            <span className="font-mono-num text-[11px] text-slate-400">
              {levelInfo.currentLevelExp} / {levelInfo.neededForNext} EXP
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-amber-400 transition-all"
              style={{ width: `${levelInfo.pct}%` }}
            />
          </div>
        </div>

        {/* Category Tabs */}
        <div className="grid grid-cols-4 gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1 mb-4">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setTab('hats');
            }}
            className={`flex items-center justify-center gap-1 rounded-md py-2 text-xs font-semibold transition-colors ${
              tab === 'hats'
                ? 'bg-cyan-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Crown className="h-3.5 w-3.5" />
            <span>Hats</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setTab('clothes');
            }}
            className={`flex items-center justify-center gap-1 rounded-md py-2 text-xs font-semibold transition-colors ${
              tab === 'clothes'
                ? 'bg-cyan-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Shirt className="h-3.5 w-3.5" />
            <span>Clothes</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setTab('pets');
            }}
            className={`flex items-center justify-center gap-1 rounded-md py-2 text-xs font-semibold transition-colors ${
              tab === 'pets'
                ? 'bg-cyan-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <PawPrint className="h-3.5 w-3.5" />
            <span>Pets</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setTab('color');
            }}
            className={`flex items-center justify-center gap-1 rounded-md py-2 text-xs font-semibold transition-colors ${
              tab === 'color'
                ? 'bg-cyan-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Palette className="h-3.5 w-3.5" />
            <span>Suit</span>
          </button>
        </div>

        {/* Hats Grid */}
        {tab === 'hats' && (
          <div className="grid grid-cols-2 gap-2">
            {HATS.map((h) => {
              const active = hatId === h.id;
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onChangeAppearance(colorId, h.id, outfitId, petId);
                  }}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                      : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-sm"
                      style={{ backgroundColor: h.accent }}
                    />
                    <span>{h.name}</span>
                  </span>
                  {active && <Check className="h-3.5 w-3.5 text-cyan-400" />}
                </button>
              );
            })}
          </div>
        )}

        {/* Clothes / Outfits Grid */}
        {tab === 'clothes' && (
          <div className="grid grid-cols-2 gap-2">
            {OUTFITS.map((o) => {
              const active = outfitId === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onChangeAppearance(colorId, hatId, o.id, petId);
                  }}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                      : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-sm"
                      style={{ backgroundColor: o.accent }}
                    />
                    <span>{o.name}</span>
                  </span>
                  {active && <Check className="h-3.5 w-3.5 text-cyan-400" />}
                </button>
              );
            })}
          </div>
        )}

        {/* 3D Pets Collection Grid */}
        {tab === 'pets' && (
          <div className="grid grid-cols-2 gap-2">
            {PETS.map((pet) => {
              const unlocked = isPetUnlocked(pet.id, levelInfo.level);
              const active = petId === pet.id;
              return (
                <button
                  key={pet.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => {
                    if (!unlocked) return;
                    soundEngine.playClick();
                    onChangeAppearance(colorId, hatId, outfitId, pet.id);
                  }}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors ${
                    !unlocked
                      ? 'border-slate-800/60 bg-slate-900/50 text-slate-500 cursor-not-allowed'
                      : active
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                        : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: pet.accent }}
                    />
                    <span>{pet.name}</span>
                  </span>
                  {!unlocked ? (
                    <span className="flex items-center gap-1 text-[10px] text-amber-400/90">
                      <Lock className="h-3 w-3" />
                      <span>Lv.{pet.unlockLevel}</span>
                    </span>
                  ) : (
                    active && <Check className="h-3.5 w-3.5 text-cyan-400" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Suit Color Swatches */}
        {tab === 'color' && (
          <div className="grid grid-cols-5 gap-2.5">
            {SUIT_COLORS.map((suit) => {
              const active = colorId === suit.id;
              return (
                <button
                  key={suit.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onChangeAppearance(suit.id, hatId, outfitId, petId);
                  }}
                  title={suit.name}
                  className={`h-11 rounded-lg border transition-transform flex items-center justify-center ${
                    active
                      ? 'border-white scale-105 ring-2 ring-cyan-400/60'
                      : 'border-slate-700 hover:border-slate-500'
                  }`}
                  style={{ backgroundColor: suit.hex }}
                >
                  {active && <Check className="h-4 w-4 text-white drop-shadow" />}
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
        >
          Done
        </button>
      </div>
    </div>
  );
};
