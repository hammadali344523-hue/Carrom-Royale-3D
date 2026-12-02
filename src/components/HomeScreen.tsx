import React from 'react';
import {
  Award,
  Bot,
  Coins,
  GraduationCap,
  Layers,
  Play,
  Settings,
  ShoppingBag,
  Target,
  Users,
  Wifi,
} from 'lucide-react';
import type { TranslationStrings } from '../data/i18n';
import { countClaimableMissions } from '../game/missions';
import type { PlayerProfileState, ScreenId } from '../types/carrom';

interface HomeScreenProps {
  profile: PlayerProfileState;
  t: TranslationStrings;
  onQuickPlayAI: () => void;
  onNavigate: (screen: ScreenId) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  profile,
  t,
  onQuickPlayAI,
  onNavigate,
}) => {
  const claimableCount = countClaimableMissions(profile.dailyMissions);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-6 md:p-8">
      {/* Top Safe Bar: Brand crest + Coin balance + Settings */}
      <div className="flex items-center justify-between gap-4">
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-[#1B1613]/90 border border-[#F7F1E5]/12 px-4 py-2.5 shadow-lg">
          <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0" aria-hidden="true">
            <rect x="2" y="2" width="32" height="32" rx="6" fill="#3B2316" stroke="#E5A93B" strokeWidth="2" />
            <rect x="6" y="6" width="24" height="24" rx="2" fill="#EED9B7" />
            <circle cx="18" cy="18" r="6" fill="none" stroke="#2A1A12" strokeWidth="1.5" />
            <circle cx="18" cy="18" r="2.6" fill="#D63A49" />
            <circle cx="9.5" cy="9.5" r="2" fill="#18120F" />
            <circle cx="26.5" cy="9.5" r="2" fill="#18120F" />
            <circle cx="9.5" cy="26.5" r="2" fill="#18120F" />
            <circle cx="26.5" cy="26.5" r="2" fill="#18120F" />
          </svg>
          <div>
            <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#F7F1E5] leading-none">
              {t.appTitle}
            </h1>
            <p className="mt-0.5 text-xs text-[#F7F1E5]/65">
              {profile.playerName} · {profile.matchesWon}W / {profile.matchesPlayed}M
            </p>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2.5">
          <div
            className="flex items-center gap-2 rounded-2xl bg-[#1B1613]/90 border border-[#E5A93B]/35 px-3.5 py-2 text-sm font-semibold text-[#F7F1E5]"
            aria-label={`${t.coins}: ${profile.coins}`}
          >
            <Coins className="h-4 w-4 text-[#E5A93B]" />
            <span className="font-mono tabular-nums">{profile.coins}</span>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('settings')}
            aria-label={t.settings}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-[#1B1613]/90 border border-[#F7F1E5]/15 text-[#F7F1E5] hover:bg-[#2A221D] transition-colors cursor-pointer"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Bottom Dock: Keeps center 3D Carrom board 100% unobstructed */}
      <div className="mx-auto w-full max-w-5xl">
        <div className="pointer-events-auto rounded-3xl bg-[#1B1613]/92 border border-[#F7F1E5]/15 p-4 sm:p-5 shadow-2xl">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <button
              type="button"
              data-start="true"
              onClick={onQuickPlayAI}
              className="min-h-[52px] flex-1 flex items-center justify-center gap-2.5 rounded-2xl bg-[#E5A93B] px-6 py-3 text-base font-bold text-[#181411] hover:bg-[#F0B74A] active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>{t.playNow}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('modes')}
              className="min-h-[52px] flex items-center justify-center gap-2 rounded-2xl bg-[#2A221D] border border-[#F7F1E5]/12 px-5 py-3 text-sm font-semibold text-[#F7F1E5] hover:bg-[#362C26] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Bot className="h-4 w-4 text-[#E5A93B]" />
              <span>{t.playAI}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('lobby')}
              className="min-h-[52px] flex items-center justify-center gap-2 rounded-2xl bg-[#2A221D] border border-[#F7F1E5]/12 px-5 py-3 text-sm font-semibold text-[#F7F1E5] hover:bg-[#362C26] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Wifi className="h-4 w-4 text-[#38BDF8]" />
              <span>{t.onlineFriends}</span>
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            <button
              type="button"
              onClick={() => onNavigate('modes')}
              className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-[#241D19] px-3 py-2 text-xs sm:text-sm font-medium text-[#F7F1E5]/90 hover:bg-[#302722] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Users className="h-4 w-4 shrink-0 text-[#E5A93B]" />
              <span>{t.localPassPlay}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('shop')}
              className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-[#241D19] px-3 py-2 text-xs sm:text-sm font-medium text-[#F7F1E5]/90 hover:bg-[#302722] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="h-4 w-4 shrink-0 text-[#E5A93B]" />
              <span>{t.shop} (54)</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-[#241D19] px-3 py-2 text-xs sm:text-sm font-medium text-[#F7F1E5]/90 hover:bg-[#302722] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Layers className="h-4 w-4 shrink-0 text-[#E5A93B]" />
              <span>{t.inventory}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('leaderboard')}
              className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-[#241D19] px-3 py-2 text-xs sm:text-sm font-medium text-[#F7F1E5]/90 hover:bg-[#302722] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Award className="h-4 w-4 shrink-0 text-[#E5A93B]" />
              <span>{t.leaderboard}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('missions')}
              className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-[#241D19] px-3 py-2 text-xs sm:text-sm font-medium text-[#F7F1E5]/90 hover:bg-[#302722] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Target className="h-4 w-4 shrink-0 text-[#E5A93B]" />
              <span>
                {t.dailyMissions}
                {claimableCount > 0 ? ` (${claimableCount})` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('tutorial')}
              className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-[#241D19] px-3 py-2 text-xs sm:text-sm font-medium text-[#F7F1E5]/90 hover:bg-[#302722] transition-colors cursor-pointer whitespace-nowrap"
            >
              <GraduationCap className="h-4 w-4 shrink-0 text-[#E5A93B]" />
              <span>{t.tutorial}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
