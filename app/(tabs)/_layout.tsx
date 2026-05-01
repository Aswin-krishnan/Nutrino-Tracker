import React, { useContext } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { Tabs } from 'expo-router';
import { FontAwesome5 } from '@expo/vector-icons';
import { ThemeContext } from '../../src/context/ThemeContext';
import { tokens, colorsFor } from '../../src/theme/tokens';

/**
 * Custom tab icon: the standard FontAwesome glyph plus a small active-state
 * dot underneath. Subtle indicator that's friendlier than the default
 * "active label color only" pattern.
 */
const TabIcon = ({ name, color, focused }: { name: any; color: string; focused: boolean }) => (
  <View style={iconStyles.wrap}>
    <FontAwesome5 size={22} name={name} color={color} />
    <View
      style={[
        iconStyles.dot,
        { backgroundColor: focused ? tokens.brand.primary : 'transparent' },
      ]}
    />
  </View>
);

export default function RootLayout() {
  const { theme } = useContext(ThemeContext);
  const c = colorsFor(theme);
  const isDark = theme === 'dark';

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: tokens.brand.primary,
        tabBarInactiveTintColor: c.textMuted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700', marginTop: 2, marginBottom: 4 },
        tabBarStyle: {
          backgroundColor: isDark ? 'rgba(8, 12, 22, 0.96)' : 'rgba(255, 255, 255, 0.96)',
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: c.border,
          height: Platform.OS === 'ios' ? 84 : 64,
          paddingTop: 8,
          paddingBottom: Platform.OS === 'ios' ? 24 : 6,
          // Subtle shadow on iOS for separation from content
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
          tabBarIcon: ({ color, focused }) => <TabIcon name="home" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="add-food"
        options={{
          title: 'Add food',
          tabBarIcon: ({ color, focused }) => <TabIcon name="plus-circle" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => <TabIcon name="user" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="reminders"
        options={{
          title: 'Reminders',
          tabBarIcon: ({ color, focused }) => <TabIcon name="bell" color={color} focused={focused} />,
        }}
      />
    </Tabs>
  );
}

const iconStyles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', height: 28 },
  dot: { width: 4, height: 4, borderRadius: 2, marginTop: 4 },
});
