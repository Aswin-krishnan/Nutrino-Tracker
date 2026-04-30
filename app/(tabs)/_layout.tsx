import { Tabs } from 'expo-router';
import { FontAwesome5 } from '@expo/vector-icons';

export default function RootLayout() {
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: '#0a7ea4' }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color }) => <FontAwesome5 size={24} name="home" color={color} />,
        }}
      />
      <Tabs.Screen
        name="add-food"
        options={{
          title: 'Add Food',
          tabBarIcon: ({ color }) => <FontAwesome5 size={24} name="plus-circle" color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color }) => <FontAwesome5 size={24} name="user" color={color} />,
        }}
      />
      <Tabs.Screen
        name="reminders"
        options={{
          title: 'Reminders',
          tabBarIcon: ({ color }) => <FontAwesome5 size={24} name="bell" color={color} />,
        }}
      />
    </Tabs>
  );
}
