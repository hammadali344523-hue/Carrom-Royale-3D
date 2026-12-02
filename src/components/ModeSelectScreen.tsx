import React, { useState } from 'react';
import { ArrowLeft, Bot, Compass, Play, Users, Wifi } from 'lucide-react';
import type { TranslationStrings } from '../data/i18n';
import type { AIDifficulty, GameMode, MatchConfig, MatchFormat, MatchLength } from '../types/carrom';

interface ModeSelectScreenProps {
  t: TranslationStrings;
  onBack: () => void;
  onStartMatch: (config: MatchConfig) => void;
  onOpenOnlineLobby: () => void;
  onOpenTutorial: () => void;
}

export const ModeSelectScreen: React.FC<ModeSelectScreenProps> = ({
  t,
  onBack,
  onStartMatch,
  onOpenOnlineLobby,
  onOpenTutorial,
}) => {
  const [selectedMode, setSelectedMode] = useState<GameMode>('ai');
  const [format, setFormat] = useState<MatchFormat>('1v1');
  const [difficulty, setDifficulty] = useState<AIDifficulty>('medium');
  const [matchLength, setMatchLength] = useState<MatchLength>('1-board');

  const handleLaunch = () => {
    if (selectedMode === 'online') {
      onOpenOnlineLobby();
      return;
    }
    if (selectedMode === 'tutorial') {
      onOpenTutorial();
      return;
    }
    onStartMatch({
      mode: selectedMode,
      format: selectedMode === 'practice' ? '1v1' : format,
      difficulty,
      matchLength: selectedMode === 'practice' ? '1-board' : matchLength,
    });
  };

  return (
    <div className="fixed inset-0 z-20 overflow-y-auto bg-[#131110]/94 p-4 sm:p-6 md:p-8">
      <div className="mx-auto max-w-3xl space-y-6 pb-8">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#241F1B] border border-[#F7F1E5]/12 px-4 py-2 text-sm font-semibold text-[#F7F1E5] hover:bg-[#302822] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t.back}</span>
          </button>
          <h2 className="font-display text-2xl font-bold text-[#F7F1E5]">Match Setup</h2>
          <div className="w-20" />
        </div>

        {/* Mode Grid */}
        <section aria-label="Game Modes" className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            {
              id: 'ai' as GameMode,
              title: t.playAI,
              desc: 'Solo 1v1 or 2v2 with AI teammates & opponents',
              icon: Bot,
            },
            {
              id: 'local' as GameMode,
              title: t.localPassPlay,
              desc: 'Play with friends on the same phone or tablet',
              icon: Users,
            },
            {
              id: 'online' as GameMode,
              title: t.onlineFriends,
              desc: 'Create or join private rooms via code & invite link',
              icon: Wifi,
            },
            {
              id: 'practice' as GameMode,
              title: 'Free Practice',
              desc: 'Solo board to sharpen break shots and cuts',
              icon: Compass,
            },
          ].map((item) => {
            const Icon = item.icon;
            const active = selectedMode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedMode(item.id)}
                className={`text-left rounded-2xl p-4 border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#2B221A] border-[#E5A93B] shadow-lg'
                    : 'bg-[#1D1916] border-[#F7F1E5]/10 hover:border-[#F7F1E5]/25'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                      active ? 'bg-[#E5A93B] text-[#181411]' : 'bg-[#2B241F] text-[#E5A93B]'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-display text-base font-bold text-[#F7F1E5]">{item.title}</p>
                    <p className="text-xs text-[#F7F1E5]/65 mt-0.5">{item.desc}</p>
                  </div>
                </div>
              </button>
            );
          })}
        </section>

        {/* Format, Difficulty, Match Length */}
        {selectedMode !== 'practice' && selectedMode !== 'online' && (
          <div className="space-y-5 rounded-2xl bg-[#1D1916] border border-[#F7F1E5]/10 p-5">
            <div>
              <p className="text-xs font-semibold text-[#F7F1E5]/65 mb-2">Match Format</p>
              <div className="grid grid-cols-2 gap-2.5">
                {(['1v1', '2v2'] as MatchFormat[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFormat(f)}
                    className={`min-h-[44px] rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                      format === f
                        ? 'bg-[#E5A93B] text-[#181411] border-[#E5A93B]'
                        : 'bg-[#26201C] text-[#F7F1E5] border-[#F7F1E5]/10 hover:bg-[#312923]'
                    }`}
                  >
                    {f === '1v1' ? '1v1 Classic Singles' : '2v2 Team Doubles'}
                  </button>
                ))}
              </div>
            </div>

            {selectedMode === 'ai' && (
              <div>
                <p className="text-xs font-semibold text-[#F7F1E5]/65 mb-2">AI Difficulty</p>
                <div className="grid grid-cols-3 gap-2.5">
                  {(['easy', 'medium', 'hard'] as AIDifficulty[]).map((diff) => (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => setDifficulty(diff)}
                      className={`min-h-[44px] rounded-xl text-sm font-semibold capitalize border transition-colors cursor-pointer ${
                        difficulty === diff
                          ? 'bg-[#E5A93B] text-[#181411] border-[#E5A93B]'
                          : 'bg-[#26201C] text-[#F7F1E5] border-[#F7F1E5]/10 hover:bg-[#312923]'
                      }`}
                    >
                      {diff}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className="text-xs font-semibold text-[#F7F1E5]/65 mb-2">Match Rules</p>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { id: '1-board' as MatchLength, label: '1 Board' },
                  { id: '3-boards' as MatchLength, label: 'Best of 3' },
                  { id: '25-points' as MatchLength, label: '25 Points' },
                ].map((ml) => (
                  <button
                    key={ml.id}
                    type="button"
                    onClick={() => setMatchLength(ml.id)}
                    className={`min-h-[44px] rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                      matchLength === ml.id
                        ? 'bg-[#E5A93B] text-[#181411] border-[#E5A93B]'
                        : 'bg-[#26201C] text-[#F7F1E5] border-[#F7F1E5]/10 hover:bg-[#312923]'
                    }`}
                  >
                    {ml.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={handleLaunch}
            className="min-h-[52px] flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#E5A93B] px-6 py-3 text-base font-bold text-[#181411] hover:bg-[#F0B74A] cursor-pointer"
          >
            <Play className="h-5 w-5 fill-current" />
            <span>{selectedMode === 'online' ? 'Open Friend Lobby' : t.startMatch}</span>
          </button>
          <button
            type="button"
            onClick={onOpenTutorial}
            className="min-h-[52px] px-6 py-3 rounded-2xl bg-[#241F1B] border border-[#F7F1E5]/12 text-sm font-semibold text-[#F7F1E5] hover:bg-[#302822] cursor-pointer"
          >
            Learn Rules ({t.tutorial})
          </button>
        </div>
      </div>
    </div>
  );
};
