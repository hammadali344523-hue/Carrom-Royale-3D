import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Globe, Loader2, Square, Volume2 } from 'lucide-react';
import { LANGUAGE_LABELS, type TranslationStrings } from '../data/i18n';
import { startGenieArenaWorld, type GenieSessionController } from '../services/genieWorld';
import type { GraphicsQuality, LanguageCode, PlayerProfileState, SettingsState } from '../types/carrom';

interface SettingsScreenProps {
  t: TranslationStrings;
  profile: PlayerProfileState;
  onUpdatePlayerName: (name: string) => void;
  onUpdateSettings: (patch: Partial<SettingsState>) => void;
  onBack: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  t,
  profile,
  onUpdatePlayerName,
  onUpdateSettings,
  onBack,
}) => {
  const { settings } = profile;
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const genieRef = useRef<GenieSessionController | null>(null);
  const [genieStatus, setGenieStatus] = useState<'idle' | 'connecting' | 'active' | 'error'>('idle');
  const [genieError, setGenieError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (genieRef.current) {
        void genieRef.current.stop();
        genieRef.current = null;
      }
    };
  }, []);

  const handleLaunchGenieWorld = async () => {
    if (!videoRef.current) return;
    setGenieStatus('connecting');
    setGenieError(null);
    try {
      const ctrl = await startGenieArenaWorld(
        videoRef.current,
        'First-person view walking inside a warm sunlit carved teakwood Carrom championship parlor overlooking a calm courtyard fountain, natural wooden footsteps and soft fountain water.',
        (errMsg) => {
          setGenieStatus('error');
          setGenieError(errMsg);
        },
        () => {
          setGenieStatus('idle');
        },
      );
      genieRef.current = ctrl;
      setGenieStatus('active');
    } catch (err) {
      setGenieStatus('error');
      setGenieError(err instanceof Error ? err.message : 'Unable to start Genie 4 world.');
    }
  };

  const handleStopGenieWorld = async () => {
    if (genieRef.current) {
      await genieRef.current.stop();
      genieRef.current = null;
    }
    setGenieStatus('idle');
  };

  return (
    <div className="fixed inset-0 z-20 overflow-y-auto bg-[#131110]/95 p-4 sm:p-6 md:p-8">
      <div className="mx-auto max-w-2xl space-y-5 pb-10">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#241F1B] border border-[#F7F1E5]/12 px-4 py-2 text-sm font-semibold text-[#F7F1E5] hover:bg-[#302822] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t.back}</span>
          </button>
          <h2 className="font-display text-2xl font-bold text-[#F7F1E5]">{t.settings}</h2>
          <div className="w-20" />
        </div>

        {/* Profile Name */}
        <section className="rounded-2xl bg-[#1D1916] border border-[#F7F1E5]/12 p-5 space-y-3">
          <label htmlFor="player-name-input" className="block text-xs font-semibold text-[#F7F1E5]/70">
            Player Name
          </label>
          <input
            id="player-name-input"
            type="text"
            maxLength={20}
            value={profile.playerName}
            onChange={(e) => onUpdatePlayerName(e.target.value)}
            className="w-full min-h-[44px] rounded-xl bg-[#14110F] border border-[#F7F1E5]/15 px-4 py-2 text-sm font-semibold text-[#F7F1E5] focus:outline-none focus:border-[#E5A93B]"
          />
        </section>

        {/* Audio & Haptics */}
        <section className="rounded-2xl bg-[#1D1916] border border-[#F7F1E5]/12 p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#F7F1E5]">
            <Volume2 className="h-4 w-4 text-[#E5A93B]" />
            <span>Audio &amp; Feedback</span>
          </div>

          <div>
            <div className="flex justify-between text-xs text-[#F7F1E5]/75 mb-1.5">
              <label htmlFor="music-vol">{t.musicVolume}</label>
              <span className="font-mono tabular-nums">{Math.round(settings.musicVolume * 100)}%</span>
            </div>
            <input
              id="music-vol"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) => onUpdateSettings({ musicVolume: Number(e.target.value) })}
              className="w-full accent-[#E5A93B]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-[#F7F1E5]/75 mb-1.5">
              <label htmlFor="sfx-vol">{t.sfxVolume}</label>
              <span className="font-mono tabular-nums">{Math.round(settings.sfxVolume * 100)}%</span>
            </div>
            <input
              id="sfx-vol"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => onUpdateSettings({ sfxVolume: Number(e.target.value) })}
              className="w-full accent-[#E5A93B]"
            />
          </div>

          <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
            <span className="text-sm text-[#F7F1E5]/90">{t.haptics}</span>
            <input
              type="checkbox"
              checked={settings.hapticsEnabled}
              onChange={(e) => onUpdateSettings({ hapticsEnabled: e.target.checked })}
              className="h-5 w-5 accent-[#E5A93B]"
            />
          </label>
        </section>

        {/* Language, Graphics & Gameplay */}
        <section className="rounded-2xl bg-[#1D1916] border border-[#F7F1E5]/12 p-5 space-y-4">
          <div>
            <label htmlFor="language-select" className="block text-xs font-semibold text-[#F7F1E5]/70 mb-1.5">
              {t.language}
            </label>
            <select
              id="language-select"
              value={settings.language}
              onChange={(e) => onUpdateSettings({ language: e.target.value as LanguageCode })}
              className="w-full min-h-[44px] rounded-xl bg-[#14110F] border border-[#F7F1E5]/15 px-3.5 py-2 text-sm text-[#F7F1E5]"
            >
              {LANGUAGE_LABELS.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#F7F1E5]/70 mb-2">{t.graphicsQuality}</p>
            <div className="grid grid-cols-3 gap-2">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onUpdateSettings({ graphicsQuality: q })}
                  className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-semibold capitalize border cursor-pointer ${
                    settings.graphicsQuality === q
                      ? 'bg-[#E5A93B] text-[#181411] border-[#E5A93B]'
                      : 'bg-[#26201C] text-[#F7F1E5] border-[#F7F1E5]/10'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#F7F1E5]/70 mb-2">{t.cameraView}</p>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'angled' as const, label: '3D Angled' },
                { id: 'topdown' as const, label: 'Top-Down Pro' },
              ].map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => onUpdateSettings({ cameraPreset: cam.id })}
                  className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-semibold border cursor-pointer ${
                    settings.cameraPreset === cam.id
                      ? 'bg-[#E5A93B] text-[#181411] border-[#E5A93B]'
                      : 'bg-[#26201C] text-[#F7F1E5] border-[#F7F1E5]/10'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
            <span className="text-sm text-[#F7F1E5]/90">{t.aimingGuide}</span>
            <input
              type="checkbox"
              checked={settings.aimGuideEnabled}
              onChange={(e) => onUpdateSettings({ aimGuideEnabled: e.target.checked })}
              className="h-5 w-5 accent-[#E5A93B]"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-sm text-[#F7F1E5]/90">
              Show optional sponsored ad after confirming Quit/Restart
            </span>
            <input
              type="checkbox"
              checked={settings.confirmExitAdEnabled}
              onChange={(e) => onUpdateSettings({ confirmExitAdEnabled: e.target.checked })}
              className="h-5 w-5 accent-[#E5A93B]"
            />
          </label>
        </section>

        {/* Genie 4 Interactive World Explorer (requires paid key) */}
        <section className="rounded-2xl bg-[#1D1916] border border-[#F7F1E5]/12 p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[#E5A93B]" />
              <h3 className="font-display text-base font-bold text-[#F7F1E5]">
                Interactive Clubroom World (Genie 4)
              </h3>
            </div>
            {genieStatus === 'active' ? (
              <button
                type="button"
                onClick={handleStopGenieWorld}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#D63A49] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Stop World</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={genieStatus === 'connecting'}
                onClick={handleLaunchGenieWorld}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#2E2722] px-3.5 py-1.5 text-xs font-semibold text-[#F7F1E5] hover:bg-[#3A312B] cursor-pointer"
              >
                {genieStatus === 'connecting' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Explore Live World</span>
              </button>
            )}
          </div>

          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted={false}
            className={`w-full rounded-xl bg-[#120F0D] aspect-video ${
              genieStatus === 'active' ? 'block' : 'hidden'
            }`}
          />

          {genieError && (
            <p className="rounded-xl bg-[#2B1B1D] border border-[#D63A49]/40 px-3.5 py-2.5 text-xs text-[#FDE8E8]">
              {genieError}
            </p>
          )}
        </section>
      </div>
    </div>
  );
};
