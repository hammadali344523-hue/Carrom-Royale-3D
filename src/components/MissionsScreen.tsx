import React from 'react';
import { ArrowLeft, CheckCircle2, Coins, Target } from 'lucide-react';
import type { TranslationStrings } from '../data/i18n';
import type { DailyMissionId, PlayerProfileState } from '../types/carrom';

interface MissionsScreenProps {
  t: TranslationStrings;
  profile: PlayerProfileState;
  onClaimMission: (missionId: DailyMissionId) => void;
  onPlayNow: () => void;
  onBack: () => void;
}

export const MissionsScreen: React.FC<MissionsScreenProps> = ({
  t,
  profile,
  onClaimMission,
  onPlayNow,
  onBack,
}) => {
  const { dailyMissions } = profile;

  return (
    <div className="fixed inset-0 z-20 overflow-y-auto bg-[#131110]/95 p-4 sm:p-6 md:p-8">
      <div className="mx-auto max-w-3xl space-y-6 pb-10">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#241F1B] border border-[#F7F1E5]/12 px-4 py-2 text-sm font-semibold text-[#F7F1E5] hover:bg-[#302822] cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t.back}</span>
          </button>
          <div className="text-center">
            <h2 className="font-display text-2xl font-bold text-[#F7F1E5]">{t.dailyMissions}</h2>
            <p className="text-xs text-[#F7F1E5]/60 font-mono tabular-nums">{dailyMissions.dateKey}</p>
          </div>
          <div className="flex items-center gap-1.5 rounded-xl bg-[#26201C] border border-[#E5A93B]/35 px-3 py-1.5 text-sm font-bold text-[#E5A93B] shrink-0">
            <Coins className="h-4 w-4" />
            <span className="font-mono tabular-nums">{profile.coins}</span>
          </div>
        </div>

        <div className="space-y-3.5">
          {dailyMissions.items.map((mission) => {
            const completed = mission.progress >= mission.target;
            const pct = Math.min(100, Math.round((mission.progress / mission.target) * 100));
            return (
              <div
                key={mission.id}
                className="rounded-2xl bg-[#1D1916] border border-[#F7F1E5]/12 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E5A93B]/15 text-[#E5A93B]">
                      {mission.claimed ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                      ) : (
                        <Target className="h-5 w-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-bold text-[#F7F1E5] truncate">
                        {mission.title}
                      </h3>
                      <p className="text-xs text-[#F7F1E5]/70">{mission.description}</p>
                    </div>
                  </div>

                  <div className="space-y-1 pt-1">
                    <div className="flex items-center justify-between text-xs text-[#F7F1E5]/65">
                      <span className="font-mono tabular-nums">
                        Progress: {mission.progress} / {mission.target}
                      </span>
                      <span className="font-mono tabular-nums text-[#E5A93B]">
                        +{mission.rewardCoins} {t.coins}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#2A221D] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#E5A93B] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="shrink-0">
                  {mission.claimed ? (
                    <span className="inline-flex min-h-[44px] items-center justify-center px-5 rounded-xl bg-emerald-600/20 border border-emerald-500/30 text-xs font-bold text-emerald-300">
                      Claimed
                    </span>
                  ) : completed ? (
                    <button
                      type="button"
                      onClick={() => onClaimMission(mission.id)}
                      className="min-h-[44px] w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#E5A93B] text-sm font-bold text-[#181411] hover:bg-[#F0B74A] cursor-pointer whitespace-nowrap"
                    >
                      Claim +{mission.rewardCoins}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onPlayNow}
                      className="min-h-[44px] w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#2A221D] text-xs font-semibold text-[#F7F1E5] hover:bg-[#362C26] cursor-pointer whitespace-nowrap"
                    >
                      Play Match
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
