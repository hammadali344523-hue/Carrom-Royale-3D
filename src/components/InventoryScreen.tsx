import React, { useState } from 'react';
import { ArrowLeft, Check, Clock, Eye } from 'lucide-react';
import type { TranslationStrings } from '../data/i18n';
import { BACKGROUND_SKINS, BOARD_SKINS, STRIKER_SKINS } from '../data/skins';
import type { PlayerProfileState, SkinCategory } from '../types/carrom';
import {
  formatRemainingDuration,
  getActiveTemporaryUnlock,
  isSkinUsable,
} from '../utils/storage';

interface InventoryScreenProps {
  t: TranslationStrings;
  profile: PlayerProfileState;
  previewSelection: {
    boardId: string;
    strikerId: string;
    backgroundId: string;
  };
  onPreviewSkin: (category: SkinCategory, id: string) => void;
  onEquipSkin: (category: SkinCategory, id: string) => void;
  onOpenShop: () => void;
  onBack: () => void;
}

export const InventoryScreen: React.FC<InventoryScreenProps> = ({
  t,
  profile,
  previewSelection,
  onPreviewSkin,
  onEquipSkin,
  onOpenShop,
  onBack,
}) => {
  const [tab, setTab] = useState<SkinCategory>('board');
  const nowMs = Date.now();

  const ownedBoards = BOARD_SKINS.filter((b) => isSkinUsable(profile, 'board', b.id, nowMs));
  const ownedStrikers = STRIKER_SKINS.filter((s) => isSkinUsable(profile, 'striker', s.id, nowMs));
  const ownedBackgrounds = BACKGROUND_SKINS.filter((bg) =>
    isSkinUsable(profile, 'background', bg.id, nowMs),
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      <div className="pointer-events-auto mx-auto w-full max-w-5xl flex items-center justify-between gap-3 rounded-2xl bg-[#1B1613]/92 border border-[#F7F1E5]/15 px-4 py-2.5 shadow-xl">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-[#2A221D] px-3.5 py-2 text-sm font-semibold text-[#F7F1E5] hover:bg-[#372D26] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.back}</span>
        </button>

        <h2 className="font-display text-lg font-bold text-[#F7F1E5]">{t.inventory}</h2>

        <button
          type="button"
          onClick={onOpenShop}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#E5A93B] text-xs sm:text-sm font-bold text-[#181411] hover:bg-[#F0B74A] cursor-pointer"
        >
          {t.shop}
        </button>
      </div>

      <div className="pointer-events-auto mx-auto w-full max-w-5xl rounded-3xl bg-[#1B1613]/95 border border-[#F7F1E5]/15 p-4 shadow-2xl space-y-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            { id: 'board' as SkinCategory, label: `Active Boards (${ownedBoards.length}/${BOARD_SKINS.length})` },
            { id: 'striker' as SkinCategory, label: `Active Strikers (${ownedStrikers.length}/${STRIKER_SKINS.length})` },
            { id: 'background' as SkinCategory, label: `Active Backgrounds (${ownedBackgrounds.length}/${BACKGROUND_SKINS.length})` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id
                  ? 'bg-[#E5A93B] text-[#181411]'
                  : 'bg-[#26201C] text-[#F7F1E5]/80 hover:bg-[#312924]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="custom-scroll flex gap-3 overflow-x-auto pb-2">
          {tab === 'board' &&
            ownedBoards.map((skin) => {
              const equipped = profile.equippedBoard === skin.id;
              const previewed = previewSelection.boardId === skin.id;
              const tempUnlock = getActiveTemporaryUnlock(profile, 'board', skin.id, nowMs);
              return (
                <div
                  key={skin.id}
                  className={`w-52 shrink-0 rounded-2xl border p-3 flex flex-col justify-between gap-2.5 ${
                    previewed ? 'bg-[#2A221B] border-[#E5A93B]' : 'bg-[#221D19] border-[#F7F1E5]/10'
                  }`}
                >
                  <div>
                    {tempUnlock && (
                      <p className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-[#E5A93B] mb-1">
                        <Clock className="h-3 w-3" />
                        <span>24h · {formatRemainingDuration(tempUnlock.expiresAt - nowMs)}</span>
                      </p>
                    )}
                    <h3 className="font-display text-sm font-bold text-[#F7F1E5] truncate">{skin.name}</h3>
                    <p className="text-[11px] text-[#F7F1E5]/65 line-clamp-1">{skin.subtitle}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onPreviewSkin('board', skin.id)}
                      aria-label={`Preview ${skin.name}`}
                      className="min-h-[38px] px-2.5 rounded-xl bg-[#2E2722] text-xs font-semibold text-[#F7F1E5] cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEquipSkin('board', skin.id)}
                      className={`min-h-[38px] flex-1 inline-flex items-center justify-center gap-1 rounded-xl px-3 text-xs font-bold cursor-pointer ${
                        equipped ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40' : 'bg-[#E5A93B] text-[#181411]'
                      }`}
                    >
                      {equipped && <Check className="h-3.5 w-3.5" />}
                      <span>{equipped ? t.equipped : t.equip}</span>
                    </button>
                  </div>
                </div>
              );
            })}

          {tab === 'striker' &&
            ownedStrikers.map((skin) => {
              const equipped = profile.equippedStriker === skin.id;
              const previewed = previewSelection.strikerId === skin.id;
              const tempUnlock = getActiveTemporaryUnlock(profile, 'striker', skin.id, nowMs);
              return (
                <div
                  key={skin.id}
                  className={`w-52 shrink-0 rounded-2xl border p-3 flex flex-col justify-between gap-2.5 ${
                    previewed ? 'bg-[#2A221B] border-[#E5A93B]' : 'bg-[#221D19] border-[#F7F1E5]/10'
                  }`}
                >
                  <div>
                    {tempUnlock && (
                      <p className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-[#E5A93B] mb-1">
                        <Clock className="h-3 w-3" />
                        <span>24h · {formatRemainingDuration(tempUnlock.expiresAt - nowMs)}</span>
                      </p>
                    )}
                    <h3 className="font-display text-sm font-bold text-[#F7F1E5] truncate">{skin.name}</h3>
                    <p className="text-[11px] text-[#F7F1E5]/65 truncate">{skin.title}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onPreviewSkin('striker', skin.id)}
                      aria-label={`Preview ${skin.name}`}
                      className="min-h-[38px] px-2.5 rounded-xl bg-[#2E2722] text-xs font-semibold text-[#F7F1E5] cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEquipSkin('striker', skin.id)}
                      className={`min-h-[38px] flex-1 inline-flex items-center justify-center gap-1 rounded-xl px-3 text-xs font-bold cursor-pointer ${
                        equipped ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40' : 'bg-[#E5A93B] text-[#181411]'
                      }`}
                    >
                      {equipped && <Check className="h-3.5 w-3.5" />}
                      <span>{equipped ? t.equipped : t.equip}</span>
                    </button>
                  </div>
                </div>
              );
            })}

          {tab === 'background' &&
            ownedBackgrounds.map((skin) => {
              const equipped = profile.equippedBackground === skin.id;
              const previewed = previewSelection.backgroundId === skin.id;
              const tempUnlock = getActiveTemporaryUnlock(profile, 'background', skin.id, nowMs);
              return (
                <div
                  key={skin.id}
                  className={`w-52 shrink-0 rounded-2xl border p-3 flex flex-col justify-between gap-2.5 ${
                    previewed ? 'bg-[#2A221B] border-[#E5A93B]' : 'bg-[#221D19] border-[#F7F1E5]/10'
                  }`}
                >
                  <div>
                    {tempUnlock && (
                      <p className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-[#E5A93B] mb-1">
                        <Clock className="h-3 w-3" />
                        <span>24h · {formatRemainingDuration(tempUnlock.expiresAt - nowMs)}</span>
                      </p>
                    )}
                    <h3 className="font-display text-sm font-bold text-[#F7F1E5] truncate">{skin.name}</h3>
                    <p className="text-[11px] text-[#F7F1E5]/65 truncate">{skin.ambience}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onPreviewSkin('background', skin.id)}
                      aria-label={`Preview ${skin.name}`}
                      className="min-h-[38px] px-2.5 rounded-xl bg-[#2E2722] text-xs font-semibold text-[#F7F1E5] cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEquipSkin('background', skin.id)}
                      className={`min-h-[38px] flex-1 inline-flex items-center justify-center gap-1 rounded-xl px-3 text-xs font-bold cursor-pointer ${
                        equipped ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40' : 'bg-[#E5A93B] text-[#181411]'
                      }`}
                    >
                      {equipped && <Check className="h-3.5 w-3.5" />}
                      <span>{equipped ? t.equipped : t.equip}</span>
                    </button>
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
};
