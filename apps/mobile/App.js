import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { THEME_TOKENS } from '@feeltok/shared/constants';
import { connectMobileSocket, mobileApi } from './src/api/client.js';
import { useMobileAuthStore } from './src/store/authStore.js';
import { AuthScreen } from './src/screens/AuthScreen.js';
import { OnboardingScreen } from './src/screens/OnboardingScreen.js';
import { FeedScreen } from './src/screens/FeedScreen.js';
import { SearchScreen } from './src/screens/SearchScreen.js';
import { CreatePostScreen } from './src/screens/CreatePostScreen.js';
import { MessagesScreen } from './src/screens/MessagesScreen.js';
import { ChatScreen } from './src/screens/ChatScreen.js';
import { NotificationsScreen } from './src/screens/NotificationsScreen.js';
import { ProfileScreen } from './src/screens/ProfileScreen.js';
import { EmotionsScreen } from './src/screens/EmotionsScreen.js';
import { StoriesScreen } from './src/screens/StoriesScreen.js';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const NavTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: THEME_TOKENS.background.end,
    card: '#1A0B3A',
    text: THEME_TOKENS.text.primary,
    primary: THEME_TOKENS.accent.gold
  }
};

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: '#1A0B3A' },
        headerTintColor: THEME_TOKENS.accent.gold,
        tabBarStyle: { backgroundColor: '#0B0418', borderTopColor: 'rgba(196,181,253,0.25)' },
        tabBarActiveTintColor: THEME_TOKENS.accent.gold,
        tabBarInactiveTintColor: THEME_TOKENS.text.muted
      }}
    >
      <Tab.Screen name="Feed" component={FeedScreen} options={{ title: 'FeelTok' }} />
      <Tab.Screen name="Feels" component={EmotionsScreen} />
      <Tab.Screen name="Stories" component={StoriesScreen} />
      <Tab.Screen name="Search" component={SearchScreen} />
      <Tab.Screen name="Create" component={CreatePostScreen} />
      <Tab.Screen name="Alerts" component={NotificationsScreen} />
      <Tab.Screen name="Messages" component={MessagesScreen} />
      <Tab.Screen name="MyProfile" component={ProfileScreen} options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
}

export default function App() {
  const user = useMobileAuthStore((s) => s.user);
  const accessToken = useMobileAuthStore((s) => s.accessToken);

  useEffect(() => {
    async function restore() {
      try {
        const storedRt = await useMobileAuthStore.getState().getStoredRefreshToken();
        if (!storedRt) {
          useMobileAuthStore.getState().setBootstrapped(true);
          return;
        }
        const res = await mobileApi.refresh({ refreshToken: storedRt });
        await useMobileAuthStore.getState().setSession({
          user: res.user,
          accessToken: res.accessToken,
          refreshToken: res.refreshToken
        });
      } catch {
        await useMobileAuthStore.getState().clearSession();
      }
    }
    restore();
  }, []);

  useEffect(() => {
    if (user && accessToken) {
      connectMobileSocket();
    }
  }, [user, accessToken]);

  const needsOnboarding = user && (!user.interests || user.interests.length < 3);

  return (
    <NavigationContainer theme={NavTheme}>
      <StatusBar style="light" />
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: '#1A0B3A' },
          headerTintColor: THEME_TOKENS.accent.gold
        }}
      >
        {!user ? (
          <Stack.Screen name="Auth" component={AuthScreen} options={{ headerShown: false }} />
        ) : needsOnboarding ? (
          <Stack.Screen
            name="Onboarding"
            component={OnboardingScreen}
            options={{ headerShown: false }}
          />
        ) : (
          <>
            <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
            <Stack.Screen
              name="Chat"
              component={ChatScreen}
              options={({ route }) => ({ title: route.params?.title || 'Encrypted Chat' })}
            />
            <Stack.Screen name="Profile" component={ProfileScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
