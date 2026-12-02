// Easy-to-update Rewarded & Interstitial Ad configuration.
// Links are only opened after explicit user choice/confirmation and never disguise game buttons.

export interface AdConfig {
  enabled: boolean;
  links: readonly string[];
  loadTimeoutMs: number;
}

export const AD_CONFIG: AdConfig = {
  enabled: true,
  links: [
    'https://uplcm.com/4/12299020',
    'https://uplcm.com/4/12305581',
    'https://uplcm.com/4/12305686',
  ],
  loadTimeoutMs: 6500,
};

const AD_ROTATION_KEY = 'carrom_royale_ad_rotation_idx';

export function getNextAdLink(): { url: string; index: number } {
  if (AD_CONFIG.links.length === 0) {
    return { url: '', index: -1 };
  }
  let idx = 0;
  try {
    const raw = window.localStorage.getItem(AD_ROTATION_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    if (!Number.isNaN(parsed) && parsed >= 0) {
      idx = parsed % AD_CONFIG.links.length;
    }
    window.localStorage.setItem(AD_ROTATION_KEY, String((idx + 1) % AD_CONFIG.links.length));
  } catch {
    idx = 0;
  }
  return { url: AD_CONFIG.links[idx], index: idx };
}

export interface AdProviderVerificationResult {
  completed: boolean;
  unavailable: boolean;
  reason: string;
}

// Strict policy: never claim an ad completed unless the ad provider sends a verified
// completion signal. Standard external ad links without a provider SDK callback cannot
// self-verify completion inside a browser sandbox, so this returns completed: false
// unless a genuine provider postMessage / verification token confirms it.
export function isTrustedAdOrigin(origin: string): boolean {
  try {
    const u = new URL(origin);
    return u.hostname === 'uplcm.com' || u.hostname.endsWith('.uplcm.com');
  } catch {
    return false;
  }
}
