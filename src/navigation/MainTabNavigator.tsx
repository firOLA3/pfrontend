import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MainTabParamList } from '../types/navigation.types';
import { HomeScreen } from '../screens/main/HomeScreen';
import { ExploreScreen } from '../screens/main/ExploreScreen';
import { ProgressScreen } from '../screens/main/ProgressScreen';
import { CommunityScreen } from '../screens/community/CommunityScreen';
import { ProfileScreen } from '../screens/main/ProfileScreen';
import {
  HomeTabIcon,
  ExploreTabIcon,
  ProgressTabIcon,
  CommunityTabIcon,
  ProfileTabIcon,
} from '../components/icons';
import { useAppPreferences } from '../context/PreferencesContext';
import { hapticSelect } from '../utils/haptics.util';

const Tab = createBottomTabNavigator<MainTabParamList>();

export const MainTabNavigator: React.FC = () => {
  const { themeColors, t } = useAppPreferences();

  return (
    <Tab.Navigator
      initialRouteName="Home"
      screenListeners={{
        tabPress: () => {
          hapticSelect();
        },
      }}
      screenOptions={{
        headerShown: false,
        animation: 'shift',
        tabBarActiveTintColor: themeColors.primary,
        tabBarInactiveTintColor: themeColors.textSecondary,
        tabBarStyle: {
          backgroundColor: themeColors.background,
          borderTopColor: themeColors.border,
          borderTopWidth: 1,
          height: 64,
          paddingBottom: 8,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          tabBarLabel: t('tabHome'),
          tabBarIcon: ({ color, size }) => <HomeTabIcon size={size || 24} color={color} />,
        }}
      />
      <Tab.Screen
        name="Explore"
        component={ExploreScreen}
        options={{
          tabBarLabel: t('tabExplore'),
          tabBarIcon: ({ color, size }) => <ExploreTabIcon size={size || 24} color={color} />,
        }}
      />
      <Tab.Screen
        name="Progress"
        component={ProgressScreen}
        options={{
          tabBarLabel: t('tabProgress'),
          tabBarIcon: ({ color, size }) => <ProgressTabIcon size={size || 24} color={color} />,
        }}
      />
      <Tab.Screen
        name="Community"
        component={CommunityScreen}
        options={{
          tabBarLabel: t('tabCommunity'),
          tabBarIcon: ({ color, size }) => <CommunityTabIcon size={size || 24} color={color} />,
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          tabBarLabel: t('tabProfile'),
          tabBarIcon: ({ color, size }) => <ProfileTabIcon size={size || 24} color={color} />,
        }}
      />
    </Tab.Navigator>
  );
};

