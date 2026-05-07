import React, { useRef, useEffect, useMemo } from 'react';
import { View, StyleSheet, Animated, Dimensions, Easing } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { usePalette } from '../context/ThemeContext';
import { useReduceMotion } from '../utils/feedback';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

interface Props {
  /** When true, blobs drift slowly. False = static (good for low-power mode). */
  animate?: boolean;
}

/**
 * Animated multi-layer gradient "mesh" background. Three large semi-
 * transparent gradient blobs slowly drift across the screen, creating a
 * Linear/Vercel/Apple Music-style living surface beneath the content.
 *
 * Without `expo-blur` we can't render a true Gaussian mesh, but stacking
 * three big LinearGradient ovals at different positions and sizes
 * approximates the look closely enough — the eye reads it as a soft,
 * ambient backdrop.
 *
 * Colors derive from the active palette so each theme reads coherently.
 * Respects reduce-motion: when enabled, blobs render at center positions
 * and don't drift.
 */
export const MeshGradientBackground: React.FC<Props> = ({ animate = true }) => {
  const { palette, theme } = usePalette();
  const isDark = theme === 'dark';
  const reduceMotion = useReduceMotion();

  // Three drift values — each blob has its own slow loop with a different
  // period so the composition never repeats exactly within a session.
  const drift1 = useRef(new Animated.Value(0.5)).current;
  const drift2 = useRef(new Animated.Value(0.5)).current;
  const drift3 = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    if (!animate || reduceMotion) {
      drift1.setValue(0.5);
      drift2.setValue(0.5);
      drift3.setValue(0.5);
      return;
    }
    const driftLoop = (val: Animated.Value, duration: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(val, { toValue: 1, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.timing(val, { toValue: 0, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        ]),
      );
    const a = driftLoop(drift1, 14000);
    const b = driftLoop(drift2, 18000);
    const c = driftLoop(drift3, 22000);
    a.start(); b.start(); c.start();
    return () => { a.stop(); b.stop(); c.stop(); };
  }, [animate, reduceMotion]);

  const blobs = useMemo(() => {
    // Each blob picks a tone from the palette + a complementary accent
    // so dark mode stays moody and light mode stays soft.
    const primary    = palette.primary;
    const primaryDk  = palette.primaryDark;
    const accent2    = palette.macroProtein[1] || '#14b8a6';
    const accent3    = palette.macroFats[1]    || '#f59e0b';
    const baseAlpha  = isDark ? '40' : '26'; // hex alpha
    return [
      { color: primary  + baseAlpha, color2: primaryDk + '00', size: 0.95 },
      { color: accent2  + baseAlpha, color2: accent2   + '00', size: 0.85 },
      { color: accent3  + baseAlpha, color2: accent3   + '00', size: 0.80 },
    ];
  }, [palette, isDark]);

  // Each blob's interpolated translate — drifts within a window
  const interp = (val: Animated.Value, fromX: number, toX: number, fromY: number, toY: number) => ({
    transform: [
      { translateX: val.interpolate({ inputRange: [0, 1], outputRange: [fromX, toX] }) },
      { translateY: val.interpolate({ inputRange: [0, 1], outputRange: [fromY, toY] }) },
    ],
  });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Blob 1 — top-left → top-right drift */}
      <Animated.View
        style={[
          styles.blob,
          {
            width: SCREEN_W * blobs[0].size,
            height: SCREEN_W * blobs[0].size,
            top: -SCREEN_W * 0.3,
            left: -SCREEN_W * 0.2,
          },
          interp(drift1, 0, SCREEN_W * 0.4, 0, SCREEN_H * 0.1),
        ]}
      >
        <LinearGradient
          colors={[blobs[0].color, blobs[0].color2]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      {/* Blob 2 — middle-right → middle-left drift */}
      <Animated.View
        style={[
          styles.blob,
          {
            width: SCREEN_W * blobs[1].size,
            height: SCREEN_W * blobs[1].size,
            top: SCREEN_H * 0.25,
            right: -SCREEN_W * 0.3,
          },
          interp(drift2, 0, -SCREEN_W * 0.5, 0, -SCREEN_H * 0.05),
        ]}
      >
        <LinearGradient
          colors={[blobs[1].color, blobs[1].color2]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      {/* Blob 3 — bottom-left → top drift */}
      <Animated.View
        style={[
          styles.blob,
          {
            width: SCREEN_W * blobs[2].size,
            height: SCREEN_W * blobs[2].size,
            bottom: -SCREEN_W * 0.2,
            left: -SCREEN_W * 0.1,
          },
          interp(drift3, 0, SCREEN_W * 0.3, 0, -SCREEN_H * 0.15),
        ]}
      >
        <LinearGradient
          colors={[blobs[2].color, blobs[2].color2]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  blob: {
    position: 'absolute',
    borderRadius: 9999, // extreme radius → blob shape
    overflow: 'hidden',
    opacity: 0.85,
  },
});
