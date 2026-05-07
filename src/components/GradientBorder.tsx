import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

interface Props {
  /** Gradient stops for the 1-2px border. */
  colors: readonly [string, string, ...string[]];
  /** Border thickness in px (default 1). */
  thickness?: number;
  /** Outer corner radius. */
  radius?: number;
  /** Inner background — typically `c.surface`. */
  innerColor: string;
  /** Children render inside the inner padding. */
  children: React.ReactNode;
  /** Outer container style overrides (margin, shadow, etc). */
  style?: ViewStyle | ViewStyle[];
  /** Optional extra padding inside the inner view. */
  padding?: number;
}

/**
 * Card with a gradient-colored border. Used for hero cards / featured
 * elements where a solid 1px border feels flat. Achieves the gradient
 * border by layering: outer gradient view (the "border") + inner solid
 * view (the "fill") inset by `thickness`.
 *
 * Costs nothing extra over a plain View — just one LinearGradient + one
 * inner View. Works on light + dark themes since `innerColor` is always
 * passed in from the active palette's surface.
 */
export const GradientBorder: React.FC<Props> = ({
  colors, thickness = 1, radius = 18, innerColor, children, style, padding = 0,
}) => (
  <LinearGradient
    colors={colors}
    start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
    style={[
      { borderRadius: radius, padding: thickness },
      style,
    ]}
  >
    <View style={{
      flex: 1,
      backgroundColor: innerColor,
      borderRadius: Math.max(0, radius - thickness),
      padding,
    }}>
      {children}
    </View>
  </LinearGradient>
);
