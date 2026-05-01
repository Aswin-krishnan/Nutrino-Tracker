import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View, StyleProp, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

/**
 * A progress bar whose width eases into the new value when `value` changes,
 * instead of snapping. Used on the dashboard macros card so the bars feel
 * like they "fill up" alongside the kcal counter ticking.
 */
interface AnimatedProgressBarProps {
  /** Current value (e.g., grams of protein consumed). */
  value: number;
  /** Target value (e.g., daily protein target). */
  target: number;
  /** Gradient stops for the fill. */
  colors: readonly [string, string, ...string[]];
  /** Track background. */
  trackColor: string;
  /** Visual height of the bar in pixels. */
  height?: number;
  /** Animation duration in ms. */
  duration?: number;
  style?: StyleProp<ViewStyle>;
}

export const AnimatedProgressBar: React.FC<AnimatedProgressBarProps> = ({
  value,
  target,
  colors,
  trackColor,
  height = 14,
  duration = 600,
  style,
}) => {
  const safeTarget = target > 0 ? target : 1;
  const targetPercent = Math.min((value / safeTarget) * 100, 100);

  const width = useRef(new Animated.Value(targetPercent)).current;

  useEffect(() => {
    Animated.timing(width, {
      toValue: targetPercent,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [targetPercent, duration]);

  const widthInterpolated = width.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
    extrapolate: 'clamp',
  });

  return (
    <View style={[{ height, borderRadius: height / 2, overflow: 'hidden', backgroundColor: trackColor }, style]}>
      <Animated.View style={{ height: '100%', width: widthInterpolated, borderRadius: height / 2 }}>
        <LinearGradient
          colors={colors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ flex: 1, borderRadius: height / 2 }}
        />
      </Animated.View>
    </View>
  );
};
