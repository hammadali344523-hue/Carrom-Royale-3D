import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, ShieldAlert, Sparkles, X } from 'lucide-react';
import { AD_CONFIG, getNextAdLink, isTrustedAdOrigin } from '../config/ads';

export interface AdCompletionOutcome {
  confirmedByProvider: boolean;
  statusMessage: string;
}

interface AdModalProps {
  open: boolean;
  purpose: 'double_reward' | 'post_confirm' | 'unlock_skin_24h';
  skinName?: string;
  isRewatch?: boolean;
  onFinish: (outcome: AdCompletionOutcome) => void;
  onCancel: () => void;
}

export const AdModal: React.FC<AdModalProps> = ({
  open,
  purpose,
  skinName,
  isRewatch = false,
  onFinish,
  onCancel,
}) => {
  const [phase, setPhase] = useState<'disclosure' | 'loading' | 'unavailable'>('disclosure');
  const [adUrl, setAdUrl] = useState<string>('');
  const [statusNote, setStatusNote] = useState<string>('');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setPhase('disclosure');
      setStatusNote('');
      return;
    }

    const { url } = getNextAdLink();
    setAdUrl(url);
    if (!AD_CONFIG.enabled || !url) {
      setPhase('unavailable');
      setStatusNote('No ad provider links are currently active.');
    } else {
      setPhase('disclosure');
      setStatusNote('');
    }
  }, [open]);

  useEffect(() => {
    if (!open || phase !== 'loading') return;

    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedAdOrigin(event.origin)) return;
      const data = event.data as { type?: string; rewarded?: boolean } | null;
      if (data && (data.type === 'ad_completed' || data.rewarded === true)) {
        if (timerRef.current !== null) {
          window.clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        onFinish({
          confirmedByProvider: true,
          statusMessage:
            purpose === 'unlock_skin_24h'
              ? `Ad confirmed! ${skinName ?? 'Skin'} is unlocked and equipped for 24 hours.`
              : 'Ad provider confirmed completion. Match coins doubled!',
        });
      }
    };

    window.addEventListener('message', handleMessage);

    timerRef.current = window.setTimeout(() => {
      setPhase('unavailable');
      setStatusNote(
        purpose === 'double_reward'
          ? 'Ad completion could not be confirmed by the provider. Normal match reward awarded.'
          : purpose === 'unlock_skin_24h'
            ? 'Ad completion could not be confirmed by the provider. Skin remains locked.'
            : 'Sponsored ad is unavailable right now. You may continue.',
      );
    }, AD_CONFIG.loadTimeoutMs);

    return () => {
      window.removeEventListener('message', handleMessage);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [open, phase, purpose, skinName, onFinish]);

  if (!open) return null;

  const handleOpenSponsor = () => {
    setPhase('loading');
    setStatusNote('Waiting for ad provider completion confirmation...');
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ad-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#201B18] border border-[#F7F1E5]/15 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E5A93B]/15 text-[#E5A93B]">
              {phase === 'unavailable' ? <ShieldAlert className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
            </div>
            <div>
              <h2 id="ad-modal-title" className="font-display text-lg font-bold text-[#F7F1E5]">
                {purpose === 'double_reward'
                  ? 'Sponsored Rewarded Ad'
                  : purpose === 'unlock_skin_24h'
                    ? isRewatch
                      ? 'Watch Ad Again · 24h Skin'
                      : 'Unlock Skin for 24 Hours'
                    : 'Sponsored Break'}
              </h2>
              <p className="text-xs text-[#F7F1E5]/60">Optional · Provider-Verified</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close ad dialog"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#F7F1E5]/70 hover:bg-[#2E2722] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {phase === 'disclosure' && (
          <div className="mt-4 space-y-4">
            <p className="text-sm leading-relaxed text-[#F7F1E5]/85">
              {purpose === 'double_reward'
                ? 'Opening the sponsored ad link lets you attempt a rewarded view. Your match coins will only be doubled if the ad provider confirms full completion. Skipping or closing early awards your normal match reward only.'
                : purpose === 'unlock_skin_24h'
                  ? `Watch this sponsored ad to unlock and equip "${skinName ?? 'this skin'}" for 24 hours. After 24 hours expire, you can watch another ad to re-equip it or buy it permanently with coins.`
                  : 'A sponsored link is ready to open. You can skip at any time and continue immediately.'}
            </p>
            <div className="rounded-xl bg-[#161311] border border-[#F7F1E5]/10 p-3 text-xs text-[#F7F1E5]/65 break-all">
              Sponsored link: <span className="font-mono text-[#F7F1E5]/90">{adUrl}</span>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() =>
                  onFinish({
                    confirmedByProvider: false,
                    statusMessage:
                      purpose === 'double_reward'
                        ? 'Ad skipped. Normal match reward awarded.'
                        : purpose === 'unlock_skin_24h'
                          ? 'Ad skipped. Skin remains locked.'
                          : 'Ad skipped.',
                  })
                }
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2E2722] text-sm font-semibold text-[#F7F1E5] hover:bg-[#3A312B] cursor-pointer"
              >
                {purpose === 'double_reward' ? 'Take Normal Reward' : purpose === 'unlock_skin_24h' ? 'Cancel' : 'Continue'}
              </button>
              <a
                href={adUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleOpenSponsor}
                className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E5A93B] text-sm font-semibold text-[#181411] hover:bg-[#F0B74A]"
              >
                <span>Open Sponsored Ad</span>
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </div>
        )}

        {phase === 'loading' && (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl bg-[#161311] border border-[#F7F1E5]/10 p-4 text-center">
              <div className="mx-auto mb-3 h-7 w-7 animate-spin rounded-full border-2 border-[#E5A93B] border-t-transparent" />
              <p className="text-sm font-medium text-[#F7F1E5]">Checking Provider Confirmation</p>
              <p className="mt-1 text-xs text-[#F7F1E5]/65">{statusNote}</p>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() =>
                  onFinish({
                    confirmedByProvider: false,
                    statusMessage:
                      purpose === 'double_reward'
                        ? 'Ad skipped before provider confirmation. Normal match reward awarded.'
                        : purpose === 'unlock_skin_24h'
                          ? 'Ad skipped before provider confirmation. Skin remains locked.'
                          : 'Skipped.',
                  })
                }
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2E2722] text-sm font-semibold text-[#F7F1E5] hover:bg-[#3A312B] cursor-pointer"
              >
                Skip &amp; Continue
              </button>
            </div>
          </div>
        )}

        {phase === 'unavailable' && (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl bg-[#2B1B1D] border border-[#D63A49]/40 p-4">
              <p className="text-sm font-semibold text-[#F7F1E5]">Ad Unavailable / Unconfirmed</p>
              <p className="mt-1 text-xs leading-relaxed text-[#F7F1E5]/80">{statusNote}</p>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() =>
                  onFinish({
                    confirmedByProvider: false,
                    statusMessage: statusNote,
                  })
                }
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#E5A93B] text-sm font-semibold text-[#181411] hover:bg-[#F0B74A] cursor-pointer"
              >
                Continue
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
