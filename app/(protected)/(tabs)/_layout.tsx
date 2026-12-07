import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { AdminMenu } from '../../../src/components/layout/AdminMenu';
import { useTheme } from '../../../src/context/ThemeContext';

export default function MainTabsLayout() {
  const { colors } = useTheme();

  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        headerTitleAlign: 'left',
        headerTitleStyle: { fontSize: 17, fontWeight: '700', color: colors.text },
        headerRight: () => <AdminMenu />,
        headerStyle: {
          backgroundColor: colors.navigation,
          borderBottomColor: colors.border,
          borderBottomWidth: 1,
        },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.background },
        tabBarActiveTintColor: colors.navigationActive,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.navigation,
          borderTopColor: colors.border,
          borderTopWidth: 1,
        },
        tabBarLabelStyle: { fontWeight: '700', fontSize: 11 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'HUDDLE',
          tabBarLabel: 'Inicio',
          tabBarIcon: ({ size, focused }) => (
            <Ionicons
              name={focused ? 'home' : 'home-outline'}
              size={size}
              color={focused ? colors.navigationActive : colors.textSecondary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="activities/index"
        options={{
          title: 'Actividades',
          tabBarLabel: 'Actividades',
          tabBarIcon: ({ size, focused }) => (
            <Ionicons
              name={focused ? 'calendar' : 'calendar-outline'}
              size={size}
              color={focused ? colors.navigationActive : colors.textSecondary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="my-activities"
        options={{
          title: 'Mis actividades',
          tabBarLabel: 'Mis actividades',
          tabBarIcon: ({ size, focused }) => (
            <Ionicons
              name={focused ? 'today' : 'today-outline'}
              size={size}
              color={focused ? colors.navigationActive : colors.textSecondary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: 'Chat',
          tabBarLabel: 'Chat',
          tabBarIcon: ({ size, focused }) => (
            <Ionicons
              name={focused ? 'chatbubbles' : 'chatbubbles-outline'}
              size={size}
              color={focused ? colors.navigationActive : colors.textSecondary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="reports/new"
        options={{
          title: 'Denunciar',
          tabBarLabel: 'Denunciar',
          tabBarIcon: ({ size, focused }) => (
            <Ionicons
              name={focused ? 'flag' : 'flag-outline'}
              size={size}
              color={focused ? colors.navigationActive : colors.textSecondary}
            />
          ),
        }}
      />
    </Tabs>
  );
}
