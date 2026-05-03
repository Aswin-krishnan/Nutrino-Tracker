import React, { useRef, useEffect, useMemo } from 'react';
import { Animated, View, Easing } from 'react-native';

/**
 * Segmented circular progress ring — pure RN, no native deps (OTA-shippable).
 *
 * Renders N tangential bars positioned around a circle. The first
 * (progress × N) bars are filled with `color`; the rest stay at `trackColor`.
 * Each bar smoothly fades in as the progress sweeps past it, giving the
 * illusion of a continuous arc.
 *
 * Why segments and not a single SVG arc: react-native-svg isn't in our
 * native binary and adding it requires a full rebuild. The segment approach
 * is OTA-friendly, fast, and looks deliberately premium (like a hi-fi
 * dashboard tachometer).
 */

interface Props {
  /** 0..1 — values >1 are clamped to 1 for the visual sweep. */
  progress: number;
  /** Outer diameter in px. */
  size: number;
  /** Bar thickness (radial). */
  stroke: number;
  /** Active color for filled segments. */
  color: string;
  /** Color for empty segments. */
  trackColor: string;
  /** Animate from 0 → progress on mount / when progress changes. */
  animate?: boolean;
  duration?: number;
  /** Number of bars (default 60 → smooth-looking arc). */
  segments?: number;
}

export const AnimatedRing: React.FC<Props> = ({
  progress,
  size,
  stroke,
  color,
  trackColor,
  animate = true,
  duration = 900,
  segments = 60,
}) => {
  const target = Math.max(0, Math.min(1, progress));
  const anim = useRef(new Animated.Value(animate ? 0 : target)).current;

  useEffect(() => {
    if (animate) {
      Animated.timing(anim, {
        toValue: target,
        duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();
    } else {
      anim.setValue(target);
    }
  }, [target]);

  // Pre-compute static positions for each segment — these don't change.
  const positions = useMemo(() => {
    const r = size / 2 - stroke / 2;
    const cx = size / 2;
    const cy = size / 2;
    const arcArr: { left: number; top: number; rotate: string; index: number }[] = [];
    for (let i = 0; i < segments; i++) {
      // Start from top (-90°) so 0% rests at 12 o'clock
      const angleDeg = (i / segments) * 360 - 90;
      const rad = (angleDeg * Math.PI) / 180;
      const segLen = (Math.PI * 2 * r) / segments * 0.7; // 70% fill, 30% gap
      const x = cx + r * Math.cos(rad) - segLen / 2;
      const y = cy + r * Math.sin(rad) - stroke / 2;
      arcArr.push({
        left: x,
        top: y,
        rotate: `${angleDeg + 90}deg`,
        index: i,
      });
    }
    return arcArr;
  }, [size, stroke, segments]);

  return (
    <View style={{ width: size, height: size }}>
      {positions.map(({ left, top, rotate, index }) => {
        const fillThreshold = (index + 1) / segments;
        // Each segment fades in as anim crosses its threshold.
        // Smooth band: full transparent until 1/segments before threshold,
        // full opaque at threshold.
        const opacity = anim.interpolate({
          inputRange: [Math.max(0, fillThreshold - 1 / segments), fillThreshold],
          outputRange: [0, 1],
          extrapolate: 'clamp',
        });
        const segLen = (Math.PI * 2 * (size / 2 - stroke / 2)) / segments * 0.7;
        return (
          <View
            key={index}
            style={{
              position: 'absolute',
              left,
              top,
              width: segLen,
              height: stroke,
              transform: [{ rotate }],
            }}
            pointerEvents="none"
          >
            {/* Track segment (always visible) */}
            <View
              style={{
                position: 'absolute',
                width: segLen,
                height: stroke,
                borderRadius: stroke / 2,
                backgroundColor: trackColor,
              }}
            />
            {/* Filled segment (fades in based on progress) */}
            <Animated.View
              style={{
                position: 'absolute',
                width: segLen,
                height: stroke,
                borderRadius: stroke / 2,
                backgroundColor: color,
                opacity,
              }}
            />
          </View>
        );
      })}
    </View>
  );
};
