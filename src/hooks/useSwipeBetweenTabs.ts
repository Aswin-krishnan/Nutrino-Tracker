import { useRef } from 'react';
import { PanResponder } from 'react-native';
import { useRouter } from 'expo-router';

/**
 * Swipe-between-bottom-tabs gesture.
 *
 * React Navigation's bottom-tabs doesn't ship with horizontal-swipe support,
 * so we attach a PanResponder to each tab's root view. Horizontal swipes
 * past a small velocity threshold navigate to the next/previous tab; the
 * navigator's `animation: 'shift'` then handles the visual transition.
 *
 * The gesture only claims itself when |dx| dominates |dy| by 2x — otherwise
 * vertical scrolling and pull-to-refresh stay snappy.
 *
 * Usage:
 *   const swipe = useSwipeBetweenTabs(0); // 0 = Dashboard
 *   <View {...swipe}>...</View>
 */
const TABS = [
  '/(tabs)',
  '/(tabs)/add-food',
  '/(tabs)/profile',
  '/(tabs)/reminders',
  '/(tabs)/studio',
] as const;

export function useSwipeBetweenTabs(currentIndex: number) {
  const router = useRouter();

  const panResponder = useRef(
    PanResponder.create({
      // Don't claim the gesture on touch start — let scroll views own it
      // until we see a clearly horizontal motion.
      onStartShouldSetPanResponder: () => false,
      onStartShouldSetPanResponderCapture: () => false,
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
      onMoveShouldSetPanResponderCapture: () => false,
      onPanResponderTerminationRequest: () => true,
      onPanResponderRelease: (_, g) => {
        const SWIPE_THRESHOLD = 40;
        const VELOCITY_THRESHOLD = 0.25;
        const fastEnough = Math.abs(g.vx) > VELOCITY_THRESHOLD;
        const farEnough = Math.abs(g.dx) > SWIPE_THRESHOLD;
        if (!fastEnough && !farEnough) return;

        if (g.dx < 0 && currentIndex < TABS.length - 1) {
          router.navigate(TABS[currentIndex + 1] as any);
        } else if (g.dx > 0 && currentIndex > 0) {
          router.navigate(TABS[currentIndex - 1] as any);
        }
      },
    })
  ).current;

  return panResponder.panHandlers;
}
