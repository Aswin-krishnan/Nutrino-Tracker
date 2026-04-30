import React, { useEffect, useRef, useState } from 'react';
import { Animated, Text, StyleProp, TextStyle, Easing } from 'react-native';

/**
 * Smoothly animates a numeric value when it changes — e.g. the calorie hero
 * counter ticking up from 1234 → 1456 instead of snapping. Subtle but the
 * single thing that makes the dashboard feel "alive" rather than static.
 *
 * Note: animates a JS-side state value rather than using the native driver,
 * because we need to render the integer in a <Text>. The cost is negligible
 * for a single number on screen.
 */
interface AnimatedNumberProps {
  value: number;
  duration?: number;
  style?: StyleProp<TextStyle>;
  formatter?: (n: number) => string;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  duration = 600,
  style,
  formatter = (n) => Math.round(n).toString(),
}) => {
  const anim = useRef(new Animated.Value(value)).current;
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const id = anim.addListener(({ value: v }) => setDisplay(v));
    return () => anim.removeListener(id);
  }, []);

  useEffect(() => {
    Animated.timing(anim, {
      toValue: value,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [value]);

  return <Text style={style}>{formatter(display)}</Text>;
};
