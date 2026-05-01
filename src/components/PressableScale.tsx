import React, { useRef } from 'react';
import { Animated, Pressable, StyleProp, ViewStyle, GestureResponderEvent } from 'react-native';

/**
 * A button-like wrapper that scales down on press and fades slightly,
 * giving the "Apple-feel" tactile response without needing native haptics.
 *
 * Usage:
 *   <PressableScale onPress={...} style={styles.cta}>
 *     <Text>Add to log</Text>
 *   </PressableScale>
 *
 * Drop-in replacement for TouchableOpacity in high-traffic CTAs.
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
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled}
      onPressIn={() => press(scaleTo, fadeTo)}
      onPressOut={() => press(1, 1)}
      hitSlop={hitSlop}
    >
      <Animated.View style={[style, { transform: [{ scale }], opacity: disabled ? 0.5 : opacity }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
};
