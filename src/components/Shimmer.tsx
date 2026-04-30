import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View, StyleProp, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

/**
 * Animated shimmer placeholder used as a skeleton-loader element. Renders a
 * solid base block with a soft highlight band sliding across it on a 1.6s
 * loop. Pair with `style={{ width, height, borderRadius }}` to size each
 * placeholder to match the final layout it stands in for.
 */
interface ShimmerProps {
  style?: StyleProp<ViewStyle>;
  baseColor?: string;       // base block color
  highlightColor?: string;  // moving stripe color
}

export const Shimmer: React.FC<ShimmerProps> = ({
  style,
  baseColor = 'rgba(148, 163, 184, 0.18)',
  highlightColor = 'rgba(255, 255, 255, 0.14)',
}) => {
  const x = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(x, {
        toValue: 1,
        duration: 1600,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, []);

  return (
    <View style={[{ overflow: 'hidden', backgroundColor: baseColor }, style]}>
      <Animated.View
        style={{
          ...StyleSheetAbsoluteFill,
          transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [-200, 600] }) }],
        }}
      >
        <LinearGradient
          colors={['transparent', highlightColor, 'transparent']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{ width: 220, height: '100%' }}
        />
      </Animated.View>
    </View>
  );
};

// Inline version of StyleSheet.absoluteFillObject so we don't need to import it.
const StyleSheetAbsoluteFill = {
  position: 'absolute' as const,
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
};
