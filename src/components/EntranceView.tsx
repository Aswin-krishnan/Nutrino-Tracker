import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleProp, ViewStyle } from 'react-native';

/**
 * Wraps children in a fade + slide-up mount animation.
 *
 * Use across the dashboard with staggered `delay` values (e.g. 0, 60, 120, ...)
 * to get the polished "Linear / Notion" feeling where cards compose into view
 * instead of just snapping in.
 *
 * Uses native driver, so it stays smooth even while data is loading.
 */
interface EntranceViewProps {
  children: React.ReactNode;
  delay?: number;        // ms before the animation starts
  duration?: number;     // ms for the animation itself
  offsetY?: number;      // px the child rises from
  style?: StyleProp<ViewStyle>;
}

export const EntranceView: React.FC<EntranceViewProps> = ({
  children,
  delay = 0,
  duration = 420,
  offsetY = 16,
  style,
}) => {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(offsetY)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration,
        delay,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
};
