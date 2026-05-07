import { Vibration, AccessibilityInfo, Platform } from 'react-native';

/**
 * Tactile feedback wrapper — uses RN's built-in `Vibration` API so we don't
 * need a native rebuild for `expo-haptics`. Subtle, short pulses for
 * confirming key actions; longer for celebrations.
 *
 * Respects the system "Reduce Motion" preference — users who've turned
 * that on get silent calls, no vibration. Same flag also gates animations
 * elsewhere via `useReduceMotion()`.
 */

let _reduceMotionCache: boolean | null = null;
let _reduceMotionFetched = false;

async function isReduceMotionEnabled(): Promise<boolean> {
  if (_reduceMotionFetched) return _reduceMotionCache ?? false;
  try {
    _reduceMotionCache = await AccessibilityInfo.isReduceMotionEnabled();
  } catch {
    _reduceMotionCache = false;
  }
  _reduceMotionFetched = true;
  return _reduceMotionCache ?? false;
}

/** Light tap — confirms a tap or selection (e.g., picking a meal type). */
export const tapFeedback = async () => {
  if (await isReduceMotionEnabled()) return;
  if (Platform.OS === 'android') Vibration.vibrate(8);
  // iOS: no Vibration.vibrate(N) — needs Haptics. Silent on iOS for now;
  // when expo-haptics is added in a rebuild, this is the swap point.
};

/** Medium tap — for "Add to log" / "Save" / commit-style actions. */
export const successFeedback = async () => {
  if (await isReduceMotionEnabled()) return;
  if (Platform.OS === 'android') Vibration.vibrate(20);
};

/** Triple-pulse celebration — for streak milestones, goal hits. */
export const celebrationFeedback = async () => {
  if (await isReduceMotionEnabled()) return;
  if (Platform.OS === 'android') Vibration.vibrate([0, 40, 60, 40, 60, 40]);
};

/** Error / wrong-action — short double-tap. */
export const errorFeedback = async () => {
  if (await isReduceMotionEnabled()) return;
  if (Platform.OS === 'android') Vibration.vibrate([0, 30, 80, 30]);
};

/**
 * React hook for components that want to gate animations on reduce-motion.
 * Returns `true` if user has reduce-motion enabled — components should
 * skip elaborate entrances/loops in that case.
 */
import { useEffect, useState } from 'react';

export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then(v => { if (alive) setReduce(!!v); })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', v => {
      if (alive) setReduce(!!v);
    });
    return () => { alive = false; sub.remove(); };
  }, []);
  return reduce;
}
