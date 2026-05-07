import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking, Share, Platform } from 'react-native';
import { APP_VERSION } from './version';

/**
 * Growth helpers — rate-this-app prompt, share button, "what's new"
 * changelog tracking. All OTA-shippable (no native modules).
 *
 * Strategy: ask for ratings only after the user has shown clear signal
 * they like the app (a 14-day streak, a hit goal). Never on cold start,
 * never after a frustrating event. Once dismissed, don't ask again for
 * 30 days.
 */

const RATE_PROMPT_KEY  = '@nutrino_rate_prompt_state';
const WHATS_NEW_KEY    = '@nutrino_whats_new_seen_version';

interface RatePromptState {
  /** Last time the user was asked. */
  lastShownAt?: string;
  /** User said "Rate" → opened store URL. Stop asking forever. */
  done?: boolean;
  /** User said "Not now" → ask again in 30 days. */
  snoozedUntil?: string;
}

const STORE_URL = Platform.select({
  ios: 'https://apps.apple.com/app/idTBD',         // TODO: real iOS App Store ID
  android: 'market://details?id=com.nutrino.app',  // TODO: real Android package
  default: 'https://nutrino.app',
}) as string;

/** Should we show the rate prompt right now? */
export const shouldShowRatePrompt = async (signal: 'streak' | 'goal' | 'milestone'): Promise<boolean> => {
  try {
    const v = await AsyncStorage.getItem(RATE_PROMPT_KEY);
    const state: RatePromptState = v ? JSON.parse(v) : {};
    if (state.done) return false;
    if (state.snoozedUntil && new Date(state.snoozedUntil) > new Date()) return false;
    return true;
  } catch { return false; }
};

export const markRatePromptShown = async (response: 'rated' | 'snoozed' | 'no'): Promise<void> => {
  const state: RatePromptState = { lastShownAt: new Date().toISOString() };
  if (response === 'rated') state.done = true;
  if (response === 'snoozed' || response === 'no') {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    state.snoozedUntil = d.toISOString();
  }
  await AsyncStorage.setItem(RATE_PROMPT_KEY, JSON.stringify(state));
};

export const openStoreReview = async () => {
  try { await Linking.openURL(STORE_URL); }
  catch { /* fall back gracefully */ }
};

/** Native share sheet — generic message + app URL. */
export const shareApp = async () => {
  try {
    await Share.share({
      title: 'Nutrino — track what you eat',
      message: 'I\'ve been using Nutrino to track my meals — give it a try: https://nutrino.app',
    });
  } catch (e) {
    console.warn('shareApp failed', e);
  }
};

/** Has the user seen the "what's new" notes for the current app version? */
export const hasSeenWhatsNew = async (): Promise<boolean> => {
  try {
    const v = await AsyncStorage.getItem(WHATS_NEW_KEY);
    return v === APP_VERSION;
  } catch { return true; }
};

export const markWhatsNewSeen = async (): Promise<void> => {
  try { await AsyncStorage.setItem(WHATS_NEW_KEY, APP_VERSION); } catch {}
};
