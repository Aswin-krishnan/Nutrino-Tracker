import React, { useRef } from 'react';
import { Animated, Pressable, StyleSheet, StyleProp, ViewStyle, GestureResponderEvent } from 'react-native';

/**
 * Button-like wrapper that scales down on press and fades slightly.
 *
 * Layout is preserved by putting the user's `style` on the OUTER Animated.View
 * (which participates in flex layout normally), and overlaying an absolutely-
 * filled Pressable AFTER the children so it captures all taps without
 * breaking the visual stacking. Earlier versions put `style` on Animated.View
 * inside Pressable, which broke `flex: 1` in flex rows because Pressable
 * itself shrunk to content size.
 */
interface PressableScaleProps {
  onPress?: (e: GestureResponderEvent) => void;
  onLongPress?: (e: GestureResponderEvent) => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  scaleTo?: number;
  fadeTo?: number;
  hitSlop?: number;
}

export const PressableScale: React.FC<PressableScaleProps> = ({
  onPress,
  onLongPress,
  disabled,
  style,
  children,
  scaleTo = 0.97,
  fadeTo = 0.85,
  hitSlop,
}) => {
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  const press = (toScale: number, toOpacity: number) => {
    Animated.parallel([
      Animated.spring(scale, { toValue: toScale, useNativeDriver: true, speed: 50, bounciness: 0 }),
      Animated.timing(opacity, { toValue: toOpacity, duration: 90, useNativeDriver: true }),
    ]).start();
  };

  return (
    <Animated.View style={[style, { transform: [{ scale }], opacity: disabled ? 0.5 : opacity }]}>
      {children}
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        disabled={disabled}
        onPressIn={() => press(scaleTo, fadeTo)}
        onPressOut={() => press(1, 1)}
        hitSlop={hitSlop}
        // Absolute overlay catches taps anywhere on the visible button area
        // without affecting children's layout. Rendering AFTER children means
        // it sits on top in the stacking order.
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
};
