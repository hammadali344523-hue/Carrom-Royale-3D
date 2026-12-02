import React, { useState } from 'react';
import { Coins, Crown, Home, Play, Sparkles, Trophy } from 'lucide-react';
import type { TranslationStrings } from '../data/i18n';
import type { MatchResultSummary } from '../types/carrom';
import { AdModal, type AdCompletionOutcome } from './AdModal';

interface ResultsScreenProps {
  t: TranslationStrings;
  result: MatchResultSummary;
  onDoubleCoinsConfirmed: (bonusCoins: number, statusMessage: string) => void;
  onAdSkippedOrUnavailable: (statusMessage: string) => void;
  onPlayAgain: () => void;
  onReturnHome: () => void;
}

export const ResultsScreen: React.FC<ResultsScreenProps> = ({
  t,
  result,
  onDoubleCoinsConfirmed,
  onAdSkippedOrUnavailable,
  onPlayAgain,
  onReturnHome,
}) => {
  const [adModalOpen, setAdModalOpen] = useState(false);

  const handleAdFinish = (outcome: AdCompletionOutcome) => {
    setAdModalOpen(false);
    if (outcome.confirmedByProvider) {
      onDoubleCoinsConfirmed(result.baseCoinsEarned, outcome.statusMessage);
    } else {
      onAdSkippedOrUnavailable(outcome.statusMessage);
    }
  };

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center overflow-y-auto bg-[#131110]/94 p-4 sm:p-6">
      <div className="w-full max-w-lg rounded-3xl bg-[#1D1916] border border-[#F7F1E5]/15 p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E5A93B]/15 text-[#E5A93B]">
            <Trophy className="h-8 w-8" />
          </div>
          <h2 className="font-display text-3xl font-bold text-[#F7F1E5]">
            {result.playerWon ? t.victory : t.defeat}
          </h2>
          <p className="text-sm text-[#F7F1E5]/70">
            {result.winnerTeam === 0
              ? 'White Team claimed the match'
              : result.winnerTeam === 1
                ? 'Black Team claimed the match'
                : 'Practice Session Complete'}
          </p>
        </div>

        {/* Score & Queen Summary */}
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-2xl bg-[#25201C] border border-[#F7F1E5]/10 p-3">
            <p className="text-xs text-[#F7F1E5]/60">{t.whiteTeam}</p>
            <p className="font-mono text-2xl font-bold tabular-nums text-[#F7F1E5] mt-1">
              {result.scores[0]}
            </p>
          </div>
          <div className="rounded-2xl bg-[#25201C] border border-[#F7F1E5]/10 p-3">
            <p className="text-xs text-[#F7F1E5]/60">{t.queen}</p>
            <div className="mt-1.5 flex items-center justify-center">
              <Crown
                className={`h-6 w-6 ${
                  result.queenCapturedByPlayer ? 'text-[#D63A49]' : 'text-[#F7F1E5]/30'
                }`}
              />
            </div>
          </div>
          <div className="rounded-2xl bg-[#25201C] border border-[#F7F1E5]/10 p-3">
            <p className="text-xs text-[#F7F1E5]/60">{t.blackTeam}</p>
            <p className="font-mono text-2xl font-bold tabular-nums text-[#F7F1E5] mt-1">
              {result.scores[1]}
            </p>
          </div>
        </div>

        {/* Reward Breakdown */}
        <div className="rounded-2xl bg-[#161311] border border-[#E5A93B]/30 p-4 space-y-2">
          <div className="flex items-center justify-between text-sm text-[#F7F1E5]/80">
            <span>Match Reward</span>
            <span className="font-mono font-semibold tabular-nums">+{result.baseCoinsEarned}</span>
          </div>
          {result.adDoubled && (
            <div className="flex items-center justify-between text-sm text-emerald-400">
              <span>Sponsored Ad Bonus (2×)</span>
              <span className="font-mono font-semibold tabular-nums">+{result.bonusCoinsEarned}</span>
            </div>
          )}
          <div className="border-t border-[#F7F1E5]/10 pt-2 flex items-center justify-between">
            <span className="text-sm font-bold text-[#F7F1E5]">Total Coins Awarded</span>
            <span className="inline-flex items-center gap-1.5 font-mono text-xl font-bold tabular-nums text-[#E5A93B]">
              <Coins className="h-5 w-5" />
              +{result.totalCoinsAwarded}
            </span>
          </div>
        </div>

        {result.adStatusMessage && (
          <p className="rounded-xl bg-[#26201C] border border-[#F7F1E5]/10 px-4 py-2.5 text-xs text-[#F7F1E5]/80">
            {result.adStatusMessage}
          </p>
        )}

        {/* Optional Rewarded Ad Button */}
        {!result.adDoubled && !result.adAttempted && (
          <button
            type="button"
            onClick={() => setAdModalOpen(true)}
            className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#2A221B] border border-[#E5A93B]/50 px-5 py-3 text-sm font-bold text-[#E5A93B] hover:bg-[#342A21] cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            <span>{t.watchAdDouble}</span>
          </button>
        )}

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onReturnHome}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#26201C] border border-[#F7F1E5]/12 px-4 py-3 text-sm font-semibold text-[#F7F1E5] hover:bg-[#322A25] cursor-pointer"
          >
            <Home className="h-4 w-4" />
            <span>{t.returnHome}</span>
          </button>
          <button
            type="button"
            onClick={onPlayAgain}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#E5A93B] px-4 py-3 text-sm font-bold text-[#181411] hover:bg-[#F0B74A] cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>{t.playAgain}</span>
          </button>
        </div>
      </div>

      <AdModal
        open={adModalOpen}
        purpose="double_reward"
        onFinish={handleAdFinish}
        onCancel={() => setAdModalOpen(false)}
      />
    </div>
  );
};
