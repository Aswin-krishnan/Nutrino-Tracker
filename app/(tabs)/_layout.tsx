import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { Tabs } from 'expo-router';
import { FontAwesome5 } from '@expo/vector-icons';
import { usePalette } from '../../src/context/ThemeContext';

const TabIcon = ({ name, color, focused, accent }: { name: any; color: string; focused: boolean; accent: string }) => (
  <View style={iconStyles.wrap}>
    {/* Active tab gets a subtle palette-tinted glow halo behind the icon
        — premium "this is the live page" cue without being shouty. */}
    <View
      style={[
        iconStyles.iconWrap,
        focused && {
          shadowColor: accent,
          shadowOffset: { width: 0, height: 0 },
          shadowOpacity: 0.7,
          shadowRadius: 10,
          elevation: 6,
        },
      ]}
    >
      <FontAwesome5 size={22} name={name} color={color} />
    </View>
    <View
      style={[
        iconStyles.dot,
        { backgroundColor: focused ? accent : 'transparent' },
      ]}
    />
  </View>
);

export default function RootLayout() {
  const { palette, theme, colors } = usePalette();
  const isDark = theme === 'dark';

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // No animation between tabs — both `shift` and `fade` left a perceptible
        // gap that flashed the underlying navigator background (especially in
        // light mode). Instant swap matches Instagram/Twitter bottom-tabs and
        // pairs perfectly with the swipe gesture: release finger → screen is
        // already there.
        animation: 'none',
        sceneStyle: { backgroundColor: palette[theme].background[0] },
        tabBarActiveTintColor: palette.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700', marginTop: 2, marginBottom: 4 },
        tabBarStyle: {
          backgroundColor: isDark ? 'rgba(8, 12, 22, 0.96)' : 'rgba(255, 255, 255, 0.96)',
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colors.border,
          height: Platform.OS === 'ios' ? 84 : 64,
          paddingTop: 8,
          paddingBottom: Platform.OS === 'ios' ? 24 : 6,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: isDark ? 0.4 : 0.06,
          shadowRadius: 8,
          elevation: 12,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, focused }) => <TabIcon name="home" color={color} focused={focused} accent={palette.primary} />,
        }}
      />
      <Tabs.Screen
        name="add-food"
        options={{
          title: 'Add food',
          tabBarIcon: ({ color, focused }) => <TabIcon name="plus-circle" color={color} focused={focused} accent={palette.primary} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => <TabIcon name="user" color={color} focused={focused} accent={palette.primary} />,
        }}
      />
      <Tabs.Screen
        name="reminders"
        options={{
          title: 'Reminders',
          tabBarIcon: ({ color, focused }) => <TabIcon name="bell" color={color} focused={focused} accent={palette.primary} />,
        }}
      />
      <Tabs.Screen
        name="studio"
        options={{
          title: 'Studio',
          tabBarIcon: ({ color, focused }) => <TabIcon name="palette" color={color} focused={focused} accent={palette.primary} />,
        }}
      />
    </Tabs>
  );
}

const iconStyles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', height: 28 },
  iconWrap: { alignItems: 'center', justifyContent: 'center' },
  dot: { width: 4, height: 4, borderRadius: 2, marginTop: 4 },
});
