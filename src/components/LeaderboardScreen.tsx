import React, { useState } from 'react';
import { ArrowLeft, Coins, Trophy, UserPlus } from 'lucide-react';
import type { TranslationStrings } from '../data/i18n';
import { makeProfileEntryId, sortLeaderboardTop10 } from '../game/leaderboard';
import type { LeaderboardEntry, PlayerProfileState } from '../types/carrom';

interface LeaderboardScreenProps {
  t: TranslationStrings;
  profile: PlayerProfileState;
  entries: LeaderboardEntry[];
  onSwitchOrAddProfile: (playerName: string) => void;
  onBack: () => void;
}

export const LeaderboardScreen: React.FC<LeaderboardScreenProps> = ({
  t,
  profile,
  entries,
  onSwitchOrAddProfile,
  onBack,
}) => {
  const [newProfileName, setNewProfileName] = useState('');
  const top10 = sortLeaderboardTop10(entries);
  const activeEntryId = makeProfileEntryId(profile.playerName);
  const activeRankIndex = top10.findIndex((e) => e.id === activeEntryId);

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newProfileName.trim();
    if (!trimmed) return;
    onSwitchOrAddProfile(trimmed);
    setNewProfileName('');
  };

  return (
    <div className="fixed inset-0 z-20 overflow-y-auto bg-[#131110]/95 p-4 sm:p-6 md:p-8">
      <div className="mx-auto max-w-4xl space-y-6 pb-10">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#241F1B] border border-[#F7F1E5]/12 px-4 py-2 text-sm font-semibold text-[#F7F1E5] hover:bg-[#302822] cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t.back}</span>
          </button>
          <h2 className="font-display text-2xl font-bold text-[#F7F1E5]">{t.leaderboard}</h2>
          <div className="flex items-center gap-1.5 rounded-xl bg-[#26201C] border border-[#E5A93B]/35 px-3 py-1.5 text-sm font-bold text-[#E5A93B] shrink-0">
            <Coins className="h-4 w-4" />
            <span className="font-mono tabular-nums">{profile.coins}</span>
          </div>
        </div>

        {/* Active Player Summary & Local Profile Switcher */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <section className="rounded-2xl bg-[#1D1916] border border-[#F7F1E5]/12 p-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#F7F1E5]/60">Active Local Profile</p>
              <h3 className="font-display text-lg font-bold text-[#F7F1E5] mt-0.5">
                {profile.playerName}
              </h3>
              <p className="mt-1 text-xs text-[#F7F1E5]/70 font-mono tabular-nums">
                {activeRankIndex >= 0 ? `Rank #${activeRankIndex + 1}` : 'Outside Top 10'} · {profile.matchesWon} Wins · {profile.totalEarnings} Total Coins
              </p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#E5A93B]/15 text-[#E5A93B]">
              <Trophy className="h-6 w-6" />
            </div>
          </section>

          <form
            onSubmit={handleProfileSubmit}
            className="rounded-2xl bg-[#1D1916] border border-[#F7F1E5]/12 p-5 flex flex-col justify-between gap-3"
          >
            <label htmlFor="local-profile-input" className="text-xs font-semibold text-[#F7F1E5]/70">
              Switch or Add Local Player Profile
            </label>
            <div className="flex items-center gap-2">
              <input
                id="local-profile-input"
                type="text"
                maxLength={20}
                value={newProfileName}
                onChange={(e) => setNewProfileName(e.target.value)}
                placeholder="Enter player name..."
                className="min-h-[44px] flex-1 rounded-xl bg-[#14110F] border border-[#F7F1E5]/15 px-3.5 py-2 text-sm text-[#F7F1E5] placeholder:text-[#F7F1E5]/40 focus:outline-none focus:border-[#E5A93B]"
              />
              <button
                type="submit"
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#E5A93B] px-4 py-2 text-sm font-bold text-[#181411] hover:bg-[#F0B74A] cursor-pointer whitespace-nowrap shrink-0"
              >
                <UserPlus className="h-4 w-4" />
                <span>Switch</span>
              </button>
            </div>
          </form>
        </div>

        {/* Top 10 Local Standings Table */}
        <section className="rounded-2xl bg-[#1D1916] border border-[#F7F1E5]/12 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#F7F1E5]/10">
            <h3 className="font-display text-lg font-bold text-[#F7F1E5]">
              Top 10 Local Standings
            </h3>
            <span className="text-xs text-[#F7F1E5]/60">Ranked by Wins · Total Earnings</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F7F1E5]/10 text-xs text-[#F7F1E5]/60">
                  <th className="py-3 px-4 font-semibold">Rank</th>
                  <th className="py-3 px-4 font-semibold">Player</th>
                  <th className="py-3 px-4 font-semibold text-right">Wins</th>
                  <th className="py-3 px-4 font-semibold text-right hidden sm:table-cell">Matches</th>
                  <th className="py-3 px-4 font-semibold text-right">Total Earnings</th>
                </tr>
              </thead>
              <tbody>
                {top10.map((entry, idx) => {
                  const isMe = entry.id === activeEntryId;
                  return (
                    <tr
                      key={entry.id}
                      className={`border-b border-[#F7F1E5]/8 last:border-none ${
                        isMe ? 'bg-[#E5A93B]/10' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4 font-mono text-sm font-bold tabular-nums text-[#E5A93B]">
                        #{idx + 1}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#F7F1E5]">
                            {entry.playerName}
                          </span>
                          {isMe && (
                            <span className="text-xs font-medium text-[#E5A93B]">· Active</span>
                          )}
                          {!isMe && entry.isLocalPlayer && (
                            <span className="text-xs text-[#F7F1E5]/55">· Local</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-sm font-bold tabular-nums text-[#F7F1E5]">
                        {entry.wins}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-sm tabular-nums text-[#F7F1E5]/70 hidden sm:table-cell">
                        {entry.matchesPlayed}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-sm font-semibold tabular-nums text-[#E5A93B]">
                        {entry.totalEarnings}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
