import React, { useState } from 'react';
import {
  Check,
  Coins,
  Crown,
  Lock,
  Palette,
  PawPrint,
  Rotate3d,
  Shirt,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import {
  getLevelProgress,
  isOutfitOwned,
  isPetOwned,
  purchaseOutfit,
  purchasePet,
} from '../game/profile';
import {
  HATS,
  HatId,
  OUTFITS,
  OutfitId,
  PETS,
  PetId,
  PlayerProfile,
  SUIT_COLORS,
} from '../game/types';
import { CharacterPreview3D } from './CharacterPreview3D';

interface WardrobeModalProps {
  colorId: string;
  hatId: HatId;
  outfitId: OutfitId;
  petId: PetId;
  profile: PlayerProfile;
  onProfileUpdate: (next: PlayerProfile) => void;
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
  profile,
  onProfileUpdate,
  onChangeAppearance,
  onClose,
}) => {
  const [tab, setTab] = useState<'clothes' | 'pets' | 'hats' | 'color'>('clothes');
  const [previewOutfit, setPreviewOutfit] = useState<OutfitId | null>(null);
  const [previewPet, setPreviewPet] = useState<PetId | null>(null);
  const [shopNotice, setShopNotice] = useState<string | null>(null);

  const levelInfo = getLevelProgress(profile.exp);

  const activePreviewOutfit = previewOutfit ?? outfitId;
  const activePreviewPet = previewPet ?? petId;

  const suitName = SUIT_COLORS.find((s) => s.id === colorId)?.name ?? 'Crimson';
  const hatName = HATS.find((h) => h.id === hatId)?.name ?? 'No Hat';
  const outfitObj = OUTFITS.find((o) => o.id === activePreviewOutfit) ?? OUTFITS[0];
  const petObj = PETS.find((p) => p.id === activePreviewPet) ?? PETS[0];

  const isPreviewOutfitLocked = !isOutfitOwned(activePreviewOutfit, profile);
  const isPreviewPetLocked = !isPetOwned(activePreviewPet, profile);

  const handleBuyOutfit = (id: OutfitId) => {
    const res = purchaseOutfit(id);
    if (!res.ok) {
      setShopNotice(res.error ?? 'Not enough Credits!');
      window.setTimeout(() => setShopNotice(null), 2600);
      return;
    }
    soundEngine.playPurchase();
    onProfileUpdate(res.nextProfile);
    setPreviewOutfit(null);
    onChangeAppearance(colorId, hatId, id, petId);
    setShopNotice(`Purchased & equipped ${OUTFITS.find((o) => o.id === id)?.name}!`);
    window.setTimeout(() => setShopNotice(null), 2600);
  };

  const handleBuyPet = (id: PetId) => {
    const res = purchasePet(id);
    if (!res.ok) {
      setShopNotice(res.error ?? 'Not enough Credits!');
      window.setTimeout(() => setShopNotice(null), 2600);
      return;
    }
    soundEngine.playPurchase();
    onProfileUpdate(res.nextProfile);
    setPreviewPet(null);
    onChangeAppearance(colorId, hatId, outfitId, id);
    setShopNotice(`Purchased & equipped ${PETS.find((p) => p.id === id)?.name}!`);
    window.setTimeout(() => setShopNotice(null), 2600);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-3 md:p-6">
      <div className="flex w-full max-w-3xl flex-col md:flex-row overflow-hidden rounded-xl border border-slate-700 bg-[#0b111e] shadow-2xl max-h-[92vh]">
        {/* Left Side: Live 3D Player Look Preview */}
        <div className="relative flex flex-col justify-between md:w-[44%] shrink-0 border-b md:border-b-0 md:border-r border-slate-800 bg-[radial-gradient(circle_at_50%_40%,#172540_0%,#070c16_72%)]">
          <div className="absolute left-3 top-3 z-10 flex items-center gap-1.5 rounded-md border border-cyan-500/30 bg-slate-950/80 px-2.5 py-1 text-[11px] font-semibold text-cyan-200">
            <Rotate3d className="h-3.5 w-3.5 text-cyan-400" />
            <span>Drag to rotate</span>
          </div>

          <div className="flex-1">
            <CharacterPreview3D
              colorId={colorId}
              hatId={hatId}
              outfitId={activePreviewOutfit}
              petId={activePreviewPet}
            />
          </div>

          <div className="border-t border-slate-800/80 bg-slate-950/85 px-4 py-2.5 text-center space-y-2">
            <div>
              <div className="text-xs font-bold text-slate-100">
                {suitName} · {outfitObj.name}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {hatName} · {petObj.name}
              </div>
            </div>

            {isPreviewOutfitLocked && (
              <button
                type="button"
                disabled={profile.credits < outfitObj.price}
                onClick={() => handleBuyOutfit(outfitObj.id)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-3 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-400 disabled:cursor-not-allowed"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>
                  {profile.credits >= outfitObj.price
                    ? `Buy ${outfitObj.name} · ${outfitObj.price} Cr`
                    : `Need ${outfitObj.price - profile.credits} more Cr`}
                </span>
              </button>
            )}

            {isPreviewPetLocked && (
              <button
                type="button"
                disabled={profile.credits < petObj.price}
                onClick={() => handleBuyPet(petObj.id)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-3 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-400 disabled:cursor-not-allowed"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>
                  {profile.credits >= petObj.price
                    ? `Buy ${petObj.name} · ${petObj.price} Cr`
                    : `Need ${petObj.price - profile.credits} more Cr`}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Right Side: Shop & Wardrobe Controls */}
        <div className="flex flex-1 flex-col p-5 overflow-y-auto thin-scroll">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-100">
                Wardrobe & Pet Shop
              </h2>
              <p className="text-xs text-slate-400">
                Earn Credits in matches to unlock outfits & pets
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

          {/* Credits Balance & Level Bar */}
          <div className="mb-3 grid grid-cols-2 gap-2">
            <div className="flex items-center justify-between rounded-lg border border-amber-500/40 bg-amber-950/25 px-3 py-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <Coins className="h-4 w-4 text-amber-400" />
                <span>Credits</span>
              </span>
              <span className="font-mono-num text-sm font-extrabold text-amber-200">
                {profile.credits}
              </span>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-1.5">
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="flex items-center gap-1 font-semibold text-cyan-300">
                  <Sparkles className="h-3 w-3" />
                  <span>Lv.{levelInfo.level}</span>
                </span>
                <span className="font-mono-num text-[10px] text-slate-400">
                  {levelInfo.currentLevelExp}/{levelInfo.neededForNext} XP
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-cyan-400 transition-all"
                  style={{ width: `${levelInfo.pct}%` }}
                />
              </div>
            </div>
          </div>

          {shopNotice && (
            <div className="mb-3 rounded-lg border border-emerald-500/40 bg-emerald-950/35 px-3 py-1.5 text-center text-xs font-semibold text-emerald-200">
              {shopNotice}
            </div>
          )}

          {/* Category Tabs */}
          <div className="grid grid-cols-4 gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1 mb-3.5">
            {(
              [
                { id: 'clothes', label: 'Clothes', Icon: Shirt },
                { id: 'pets', label: 'Pets', Icon: PawPrint },
                { id: 'hats', label: 'Hats', Icon: Crown },
                { id: 'color', label: 'Suit', Icon: Palette },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setTab(id);
                  setPreviewOutfit(null);
                  setPreviewPet(null);
                }}
                className={`flex items-center justify-center gap-1 rounded-md py-2 text-xs font-semibold transition-colors ${
                  tab === id
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="flex-1">
            {/* Clothes / Outfits Shop Grid */}
            {tab === 'clothes' && (
              <div className="grid grid-cols-2 gap-2">
                {OUTFITS.map((o) => {
                  const owned = isOutfitOwned(o.id, profile);
                  const equipped = outfitId === o.id;
                  const previewing = activePreviewOutfit === o.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        if (owned) {
                          setPreviewOutfit(null);
                          onChangeAppearance(colorId, hatId, o.id, petId);
                        } else {
                          setPreviewOutfit(o.id);
                        }
                      }}
                      className={`flex items-center justify-between rounded-lg border px-2.5 py-2.5 text-xs font-semibold transition-colors ${
                        equipped
                          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                          : previewing
                            ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                            : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-3 w-3 shrink-0 rounded-sm"
                          style={{ backgroundColor: o.accent }}
                        />
                        <span className="truncate">{o.name}</span>
                      </span>
                      {equipped ? (
                        <Check className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                      ) : !owned ? (
                        <span className="flex items-center gap-1 shrink-0 font-mono-num text-[10px] text-amber-300">
                          <Lock className="h-3 w-3" />
                          <span>{o.price}</span>
                        </span>
                      ) : (
                        <span className="text-[10px] text-emerald-400 shrink-0">Owned</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Pets Shop Grid */}
            {tab === 'pets' && (
              <div className="grid grid-cols-2 gap-2">
                {PETS.map((pet) => {
                  const owned = isPetOwned(pet.id, profile);
                  const equipped = petId === pet.id;
                  const previewing = activePreviewPet === pet.id;
                  return (
                    <button
                      key={pet.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        if (owned) {
                          setPreviewPet(null);
                          onChangeAppearance(colorId, hatId, outfitId, pet.id);
                        } else {
                          setPreviewPet(pet.id);
                        }
                      }}
                      className={`flex items-center justify-between rounded-lg border px-2.5 py-2.5 text-xs font-semibold transition-colors ${
                        equipped
                          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                          : previewing
                            ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                            : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{ backgroundColor: pet.accent }}
                        />
                        <span className="truncate">{pet.name}</span>
                      </span>
                      {equipped ? (
                        <Check className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                      ) : !owned ? (
                        <span className="flex items-center gap-1 shrink-0 font-mono-num text-[10px] text-amber-300">
                          <Lock className="h-3 w-3" />
                          <span>{pet.price}</span>
                        </span>
                      ) : (
                        <span className="text-[10px] text-emerald-400 shrink-0">Owned</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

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
          </div>

          <button
            type="button"
            onClick={onClose}
            className="mt-4 w-full rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
