import React from 'react';
import { ArrowLeft, Compass, Crown, Play, ShieldAlert, Target } from 'lucide-react';
import type { TranslationStrings } from '../data/i18n';

interface TutorialScreenProps {
  t: TranslationStrings;
  onBack: () => void;
  onStartGuidedTutorial: () => void;
  onStartPractice: () => void;
}

export const TutorialScreen: React.FC<TutorialScreenProps> = ({
  t,
  onBack,
  onStartGuidedTutorial,
  onStartPractice,
}) => {
  const lessons = [
    {
      icon: Target,
      title: '1. Position & Strike',
      body: 'Slide your striker along your baseline using the slider or by tapping the baseline. Drag back from the striker like a slingshot—or use the aim & power controls—to shoot.',
    },
    {
      icon: Crown,
      title: '2. Pocketing & Covering the Queen',
      body: 'The Red Queen is worth 3 bonus points. After pocketing the Queen, you must pocket one of your own coins on the same shot or the very next shot to cover it—otherwise the Queen returns to the center.',
    },
    {
      icon: ShieldAlert,
      title: '3. Avoid Striker Fouls',
      body: 'If your striker falls into a pocket, your turn ends immediately and 1 of your pocketed coins is returned to the center of the board.',
    },
    {
      icon: Compass,
      title: '4. Winning 1v1 & 2v2 Boards',
      body: 'Bottom & Top seats play White coins; Right & Left seats play Black coins. The first team to pocket all 9 of its coins wins the board and scores 1 point per remaining opponent coin plus 3 for a covered Queen.',
    },
  ];

  return (
    <div className="fixed inset-0 z-20 overflow-y-auto bg-[#131110]/95 p-4 sm:p-6 md:p-8">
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
          <h2 className="font-display text-2xl font-bold text-[#F7F1E5]">{t.tutorial}</h2>
          <div className="w-20" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {lessons.map((lesson) => {
            const Icon = lesson.icon;
            return (
              <div
                key={lesson.title}
                className="rounded-2xl bg-[#1D1916] border border-[#F7F1E5]/10 p-5 space-y-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E5A93B]/15 text-[#E5A93B]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-display text-base font-bold text-[#F7F1E5]">{lesson.title}</h3>
                </div>
                <p className="text-sm leading-relaxed text-[#F7F1E5]/75">{lesson.body}</p>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onStartGuidedTutorial}
            className="min-h-[52px] flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#E5A93B] px-6 py-3 text-base font-bold text-[#181411] hover:bg-[#F0B74A] cursor-pointer"
          >
            <Play className="h-5 w-5 fill-current" />
            <span>Play Interactive Tutorial (+60 Coins)</span>
          </button>
          <button
            type="button"
            onClick={onStartPractice}
            className="min-h-[52px] px-6 py-3 rounded-2xl bg-[#241F1B] border border-[#F7F1E5]/12 text-sm font-semibold text-[#F7F1E5] hover:bg-[#302822] cursor-pointer"
          >
            Open Free Practice Board
          </button>
        </div>
      </div>
    </div>
  );
};
