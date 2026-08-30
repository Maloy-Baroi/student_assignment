import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer, type Theme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { Text } from 'react-native';

import { useAuth } from '../auth/AuthContext';
import { Loading } from '../components/ui';
import { CreateRequestScreen } from '../screens/CreateRequestScreen';
import { DashboardScreen } from '../screens/DashboardScreen';
import { DiscussionDetailsScreen } from '../screens/DiscussionDetailsScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { RequestDetailsScreen } from '../screens/RequestDetailsScreen';
import { RequestsScreen } from '../screens/RequestsScreen';
import { SubscriptionScreen } from '../screens/SubscriptionScreen';
import { colors } from '../theme';

const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

const theme: Theme = {
  dark: false,
  colors: {
    primary: colors.accent,
    background: colors.paper,
    card: colors.white,
    text: colors.ink,
    border: colors.line,
    notification: colors.warn,
  },
};

const ICONS: Record<string, string> = {
  Home: '◇',
  Requests: '≡',
  Plan: '◈',
  Profile: '○',
};

function TabIcon({ name, focused }: { name: string; focused: boolean }) {
  return (
    <Text style={{ fontSize: 17, color: focused ? colors.accent : colors.muted }}>
      {ICONS[name] ?? '·'}
    </Text>
  );
}

function MainTabs() {
  const { user } = useAuth();
  const isStudent = user?.role === 'STUDENT';

  return (
    <Tabs.Navigator
      screenOptions={({ route }) => ({
        headerTitleStyle: { fontSize: 16, fontWeight: '600' },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 11 },
        tabBarIcon: ({ focused }) => <TabIcon name={route.name} focused={focused} />,
      })}
    >
      <Tabs.Screen name="Home" component={DashboardScreen} options={{ title: 'Dashboard' }} />
      <Tabs.Screen
        name="Requests"
        component={RequestsScreen}
        options={{ title: isStudent ? 'My requests' : 'Assigned work' }}
      />
      {isStudent ? (
        <Tabs.Screen name="Plan" component={SubscriptionScreen} options={{ title: 'Plan' }} />
      ) : null}
      <Tabs.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile' }} />
    </Tabs.Navigator>
  );
}

export function RootNavigator() {
  const { user, ready } = useAuth();

  if (!ready) return <Loading />;

  return (
    <NavigationContainer theme={theme}>
      <Stack.Navigator screenOptions={{ headerTitleStyle: { fontSize: 16, fontWeight: '600' } }}>
        {user ? (
          <>
            <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
            <Stack.Screen
              name="RequestDetails"
              component={RequestDetailsScreen}
              options={{ title: 'Request' }}
            />
            <Stack.Screen
              name="CreateRequest"
              component={CreateRequestScreen}
              options={{ title: 'New request' }}
            />
            <Stack.Screen
              name="DiscussionDetails"
              component={DiscussionDetailsScreen}
              options={{ title: 'Discussion' }}
            />
          </>
        ) : (
          <>
            <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
            <Stack.Screen
              name="Register"
              component={RegisterScreen}
              options={{ title: 'Register', headerBackTitle: 'Back' }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
