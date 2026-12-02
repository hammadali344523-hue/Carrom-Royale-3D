import React, { useState } from 'react';
import { ArrowLeft, Check, Clock, Coins, Eye, Lock, Sparkles } from 'lucide-react';
import type { TranslationStrings } from '../data/i18n';
import { BACKGROUND_SKINS, BOARD_SKINS, STRIKER_SKINS } from '../data/skins';
import type { PlayerProfileState, SkinCategory } from '../types/carrom';
import {
  formatRemainingDuration,
  getActiveTemporaryUnlock,
  hasExpiredSkinNotice,
  isPermanentlyUnlocked,
} from '../utils/storage';
import { AdModal, type AdCompletionOutcome } from './AdModal';

interface ShopScreenProps {
  t: TranslationStrings;
  profile: PlayerProfileState;
  previewSelection: {
    boardId: string;
    strikerId: string;
    backgroundId: string;
  };
  onPreviewSkin: (category: SkinCategory, id: string) => void;
  onUnlockOrEquip: (category: SkinCategory, id: string, price: number) => void;
  onUnlockSkin24h: (category: SkinCategory, id: string) => void;
  onBack: () => void;
}

export const ShopScreen: React.FC<ShopScreenProps> = ({
  t,
  profile,
  previewSelection,
  onPreviewSkin,
  onUnlockOrEquip,
  onUnlockSkin24h,
  onBack,
}) => {
  const [tab, setTab] = useState<SkinCategory>('board');
  const [adTarget, setAdTarget] = useState<{
    category: SkinCategory;
    id: string;
    name: string;
    isRewatch: boolean;
  } | null>(null);
  const [adFeedback, setAdFeedback] = useState<string | null>(null);

  const nowMs = Date.now();

  const isEquipped = (cat: SkinCategory, id: string) => {
    if (cat === 'board') return profile.equippedBoard === id;
    if (cat === 'striker') return profile.equippedStriker === id;
    return profile.equippedBackground === id;
  };

  const isPreviewed = (cat: SkinCategory, id: string) => {
    if (cat === 'board') return previewSelection.boardId === id;
    if (cat === 'striker') return previewSelection.strikerId === id;
    return previewSelection.backgroundId === id;
  };

  const handleAdFinish = (outcome: AdCompletionOutcome) => {
    const target = adTarget;
    setAdTarget(null);
    setAdFeedback(outcome.statusMessage);
    if (outcome.confirmedByProvider && target) {
      onUnlockSkin24h(target.category, target.id);
    }
  };

  const renderSkinActions = (cat: SkinCategory, id: string, name: string, price: number) => {
    const perm = isPermanentlyUnlocked(profile, cat, id);
    const tempUnlock = getActiveTemporaryUnlock(profile, cat, id, nowMs);
    const expiredBefore = hasExpiredSkinNotice(profile, cat, id);
    const usable = perm || tempUnlock !== null;
    const equipped = isEquipped(cat, id);
    const affordable = profile.coins >= price;

    return (
      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onPreviewSkin(cat, id)}
            aria-label={`Preview ${name}`}
            className="min-h-[38px] px-2.5 rounded-xl bg-[#2E2722] text-xs font-semibold text-[#F7F1E5] hover:bg-[#3B322C] cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={!usable && !affordable}
            onClick={() => onUnlockOrEquip(cat, id, price)}
            className={`min-h-[38px] flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold cursor-pointer ${
              equipped
                ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40'
                : usable
                  ? 'bg-[#E5A93B] text-[#181411] hover:bg-[#F0B74A]'
                  : affordable
                    ? 'bg-[#332A22] text-[#E5A93B] border border-[#E5A93B]/40 hover:bg-[#3F342A]'
                    : 'bg-[#1A1614] text-[#F7F1E5]/35 cursor-not-allowed'
            }`}
          >
            {equipped ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>{t.equipped}</span>
              </>
            ) : usable ? (
              <span>{t.equip}</span>
            ) : (
              <>
                <Lock className="h-3 w-3" />
                <span className="font-mono tabular-nums">{price}</span>
              </>
            )}
          </button>
        </div>

        {!perm && tempUnlock === null && (
          <button
            type="button"
            onClick={() =>
              setAdTarget({
                category: cat,
                id,
                name,
                isRewatch: expiredBefore,
              })
            }
            aria-label={`Watch ad for 24h access to ${name}`}
            className="min-h-[36px] w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#26201C] border border-[#E5A93B]/35 px-2.5 text-[11px] font-semibold text-[#E5A93B] hover:bg-[#322923] cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="h-3 w-3 shrink-0" />
            <span>{expiredBefore ? t.reWatchAd24h : t.watchAd24h}</span>
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Bar: leaves center 3D board visible for live skin preview */}
      <div className="pointer-events-auto mx-auto w-full max-w-5xl space-y-2">
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#1B1613]/92 border border-[#F7F1E5]/15 px-4 py-2.5 shadow-xl">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-[#2A221D] px-3.5 py-2 text-sm font-semibold text-[#F7F1E5] hover:bg-[#372D26] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t.back}</span>
          </button>

          <div className="text-center">
            <h2 className="font-display text-lg font-bold text-[#F7F1E5]">{t.shop}</h2>
            <p className="text-[11px] text-[#F7F1E5]/65">
              Tap preview for 3D · Unlock with coins or watch ad for 24h
            </p>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl bg-[#26201C] border border-[#E5A93B]/35 px-3 py-1.5 text-sm font-bold text-[#E5A93B]">
            <Coins className="h-4 w-4" />
            <span className="font-mono tabular-nums">{profile.coins}</span>
          </div>
        </div>

        {adFeedback && (
          <div
            role="status"
            className="rounded-xl bg-[#1B1613]/95 border border-[#E5A93B]/35 px-4 py-2 text-xs text-[#F7F1E5]/90 flex items-center justify-between gap-3"
          >
            <span>{adFeedback}</span>
            <button
              type="button"
              onClick={() => setAdFeedback(null)}
              className="text-[#E5A93B] font-semibold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* Bottom Drawer with Tabs and Scrollable Skin Strip */}
      <div className="pointer-events-auto mx-auto w-full max-w-5xl rounded-3xl bg-[#1B1613]/95 border border-[#F7F1E5]/15 p-4 shadow-2xl space-y-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            { id: 'board' as SkinCategory, label: `Boards (${BOARD_SKINS.length})` },
            { id: 'striker' as SkinCategory, label: `Strikers (${STRIKER_SKINS.length})` },
            { id: 'background' as SkinCategory, label: `Backgrounds (${BACKGROUND_SKINS.length})` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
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
            BOARD_SKINS.map((skin) => {
              const perm = isPermanentlyUnlocked(profile, 'board', skin.id);
              const tempUnlock = getActiveTemporaryUnlock(profile, 'board', skin.id, nowMs);
              const expiredBefore = hasExpiredSkinNotice(profile, 'board', skin.id);
              const previewed = isPreviewed('board', skin.id);

              return (
                <div
                  key={skin.id}
                  className={`w-56 shrink-0 rounded-2xl border p-3 flex flex-col justify-between gap-2.5 ${
                    previewed ? 'bg-[#2A221B] border-[#E5A93B]' : 'bg-[#221D19] border-[#F7F1E5]/10'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#F7F1E5]/65">
                        {tempUnlock ? (
                          <>
                            <Clock className="h-3 w-3 text-[#E5A93B]" />
                            <span className="font-mono tabular-nums text-[#E5A93B]">
                              24h · {formatRemainingDuration(tempUnlock.expiresAt - nowMs)}
                            </span>
                          </>
                        ) : skin.price === 0 ? (
                          t.free
                        ) : perm ? (
                          t.unlocked
                        ) : expiredBefore ? (
                          '24h Expired'
                        ) : (
                          t.locked
                        )}
                      </span>
                      <div className="flex items-center gap-1">
                        <span className="h-3.5 w-3.5 rounded-full border border-white/20" style={{ backgroundColor: skin.surfaceHex }} />
                        <span className="h-3.5 w-3.5 rounded-full border border-white/20" style={{ backgroundColor: skin.frameHex }} />
                        <span className="h-3.5 w-3.5 rounded-full border border-white/20" style={{ backgroundColor: skin.inlayHex }} />
                      </div>
                    </div>
                    <h3 className="font-display text-sm font-bold text-[#F7F1E5] mt-1 truncate">{skin.name}</h3>
                    <p className="text-[11px] text-[#F7F1E5]/65 line-clamp-1">{skin.subtitle}</p>
                  </div>

                  {renderSkinActions('board', skin.id, skin.name, skin.price)}
                </div>
              );
            })}

          {tab === 'striker' &&
            STRIKER_SKINS.map((skin) => {
              const perm = isPermanentlyUnlocked(profile, 'striker', skin.id);
              const tempUnlock = getActiveTemporaryUnlock(profile, 'striker', skin.id, nowMs);
              const expiredBefore = hasExpiredSkinNotice(profile, 'striker', skin.id);
              const previewed = isPreviewed('striker', skin.id);

              return (
                <div
                  key={skin.id}
                  className={`w-56 shrink-0 rounded-2xl border p-3 flex flex-col justify-between gap-2.5 ${
                    previewed ? 'bg-[#2A221B] border-[#E5A93B]' : 'bg-[#221D19] border-[#F7F1E5]/10'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#F7F1E5]/65">
                        {tempUnlock ? (
                          <>
                            <Clock className="h-3 w-3 text-[#E5A93B]" />
                            <span className="font-mono tabular-nums text-[#E5A93B]">
                              24h · {formatRemainingDuration(tempUnlock.expiresAt - nowMs)}
                            </span>
                          </>
                        ) : skin.price === 0 ? (
                          t.free
                        ) : perm ? (
                          t.unlocked
                        ) : expiredBefore ? (
                          '24h Expired'
                        ) : (
                          t.locked
                        )}
                      </span>
                      <div
                        className="h-5 w-5 rounded-full border-2"
                        style={{ backgroundColor: skin.primaryHex, borderColor: skin.rimHex }}
                      />
                    </div>
                    <h3 className="font-display text-sm font-bold text-[#F7F1E5] mt-1 truncate">{skin.name}</h3>
                    <p className="text-[11px] text-[#F7F1E5]/65 truncate">{skin.title}</p>
                  </div>

                  {renderSkinActions('striker', skin.id, skin.name, skin.price)}
                </div>
              );
            })}

          {tab === 'background' &&
            BACKGROUND_SKINS.map((skin) => {
              const perm = isPermanentlyUnlocked(profile, 'background', skin.id);
              const tempUnlock = getActiveTemporaryUnlock(profile, 'background', skin.id, nowMs);
              const expiredBefore = hasExpiredSkinNotice(profile, 'background', skin.id);
              const previewed = isPreviewed('background', skin.id);

              return (
                <div
                  key={skin.id}
                  className={`w-56 shrink-0 rounded-2xl border p-3 flex flex-col justify-between gap-2.5 ${
                    previewed ? 'bg-[#2A221B] border-[#E5A93B]' : 'bg-[#221D19] border-[#F7F1E5]/10'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#F7F1E5]/65">
                        {tempUnlock ? (
                          <>
                            <Clock className="h-3 w-3 text-[#E5A93B]" />
                            <span className="font-mono tabular-nums text-[#E5A93B]">
                              24h · {formatRemainingDuration(tempUnlock.expiresAt - nowMs)}
                            </span>
                          </>
                        ) : skin.price === 0 ? (
                          t.free
                        ) : perm ? (
                          t.unlocked
                        ) : expiredBefore ? (
                          '24h Expired'
                        ) : (
                          t.locked
                        )}
                      </span>
                      <div className="flex items-center gap-1">
                        <span className="h-3.5 w-3.5 rounded-full border border-white/20" style={{ backgroundColor: skin.skyHex }} />
                        <span className="h-3.5 w-3.5 rounded-full border border-white/20" style={{ backgroundColor: skin.tableHex }} />
                      </div>
                    </div>
                    <h3 className="font-display text-sm font-bold text-[#F7F1E5] mt-1 truncate">{skin.name}</h3>
                    <p className="text-[11px] text-[#F7F1E5]/65 truncate">{skin.ambience}</p>
                  </div>

                  {renderSkinActions('background', skin.id, skin.name, skin.price)}
                </div>
              );
            })}
        </div>
      </div>

      <AdModal
        open={adTarget !== null}
        purpose="unlock_skin_24h"
        skinName={adTarget?.name}
        isRewatch={adTarget?.isRewatch}
        onFinish={handleAdFinish}
        onCancel={() => setAdTarget(null)}
      />
    </div>
  );
};
