import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation.types';
import { useAuth } from '../context/AuthContext';
import { AuthNavigator } from './AuthNavigator';
import { OnboardingNavigator } from './OnboardingNavigator';
import { MainTabNavigator } from './MainTabNavigator';
import { WorkoutPlayerScreen } from '../screens/workout/WorkoutPlayerScreen';
import { WorkoutPreviewScreen } from '../screens/workout/WorkoutPreviewScreen';
import { ProgramPreviewScreen } from '../screens/program/ProgramPreviewScreen';
import { SavedWorkoutsScreen } from '../screens/workout/SavedWorkoutsScreen';
import { WorkoutHistoryScreen } from '../screens/workout/WorkoutHistoryScreen';
import { NotificationsScreen } from '../screens/notifications/NotificationsScreen';
import { MenuScreen } from '../screens/menu/MenuScreen';
import { EditProfileScreen } from '../screens/profile/EditProfileScreen';
import { MyPlanScreen } from '../screens/plan/MyPlanScreen';
import { AchievementsScreen } from '../screens/achievements/AchievementsScreen';
import { SettingsScreen } from '../screens/settings/SettingsScreen';
import { NotificationSettingsScreen } from '../screens/settings/NotificationSettingsScreen';
import { LanguageScreen } from '../screens/settings/LanguageScreen';
import { AppearanceScreen } from '../screens/settings/AppearanceScreen';
import { ConnectedDevicesScreen } from '../screens/devices/ConnectedDevicesScreen';
import { SplashScreen } from '../screens/auth/SplashScreen';
import { PremiumScreen } from '../screens/subscription/PremiumScreen';
import { SubscriptionScreen } from '../screens/subscription/SubscriptionScreen';
import { AboutScreen } from '../screens/support/AboutScreen';
import {
  TermsOfServiceScreen,
  PrivacyPolicyScreen,
  HealthDataNoticeScreen,
} from '../screens/legal/LegalScreen';
import { HelpSupportScreen } from '../screens/support/HelpSupportScreen';
import { ContactSupportScreen } from '../screens/support/ContactSupportScreen';
import { RateAppScreen } from '../screens/support/RateAppScreen';
import { SendFeedbackScreen } from '../screens/support/SendFeedbackScreen';
import { NewPostScreen } from '../screens/community/NewPostScreen';
import { PostDetailScreen } from '../screens/community/PostDetailScreen';
import { UserProfileScreen } from '../screens/community/UserProfileScreen';
import { FindFriendsScreen } from '../screens/community/FindFriendsScreen';
import { ChallengeDetailScreen } from '../screens/community/ChallengeDetailScreen';
import { WeeklyLeaderboardScreen } from '../screens/community/WeeklyLeaderboardScreen';
import { colors } from '../theme';

const Stack = createNativeStackNavigator<RootStackParamList>();

export const RootNavigator: React.FC = () => {
  const { user, isLoading, isAuthenticated } = useAuth();

  if (isLoading) {
    return <SplashScreen isInitialLoading />;
  }

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        animationDuration: 220,
      }}
    >
      {!isAuthenticated ? (
        <Stack.Screen name="Auth" component={AuthNavigator} />
      ) : !user?.onboarding?.completed ? (
        <Stack.Screen name="Onboarding" component={OnboardingNavigator} />
      ) : (
        <Stack.Screen name="Main" component={MainTabNavigator} />
      )}

      {/* Full-Screen Workout Player Modal */}
      <Stack.Screen
        name="WorkoutPlayer"
        component={WorkoutPlayerScreen}
        options={{
          presentation: 'fullScreenModal',
          animation: 'slide_from_bottom',
        }}
      />
      {/* Workout Preview Screen (Figma #2341:722) */}
      <Stack.Screen
        name="WorkoutPreview"
        component={WorkoutPreviewScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      {/* Program Preview Screen (Figma #2341:580) */}
      <Stack.Screen
        name="ProgramPreview"
        component={ProgramPreviewScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      {/* Saved Workouts Screen (Figma #2342:1253) */}
      <Stack.Screen
        name="SavedWorkouts"
        component={SavedWorkoutsScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      {/* Workout History Screen (Figma #2353:1810) */}
      <Stack.Screen
        name="WorkoutHistory"
        component={WorkoutHistoryScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      {/* Notifications Screen (Figma #2425:867) */}
      <Stack.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      {/* Menu Screen (Figma #2425:1219) */}
      <Stack.Screen
        name="Menu"
        component={MenuScreen}
        options={{
          animation: 'slide_from_left',
        }}
      />
      {/* Edit Profile Screen (Figma #2426:1469) */}
      <Stack.Screen
        name="EditProfile"
        component={EditProfileScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      {/* My Plan Screen */}
      <Stack.Screen
        name="MyPlan"
        component={MyPlanScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      {/* Achievements Screen (Figma #2353:1601) */}
      <Stack.Screen
        name="Achievements"
        component={AchievementsScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      {/* Settings Screen (Figma #2420:935 & #2420:1296) */}
      <Stack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      <Stack.Screen
        name="NotificationSettings"
        component={NotificationSettingsScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      <Stack.Screen
        name="LanguageSettings"
        component={LanguageScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      <Stack.Screen
        name="AppearanceSettings"
        component={AppearanceScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      {/* Connected Devices Screen (Figma #2420:343) */}
      <Stack.Screen
        name="ConnectedDevices"
        component={ConnectedDevicesScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      {/* Phase 3: Premium Paywall & Trial Started (Figma #2426:1366, #2426:1622) */}
      <Stack.Screen
        name="Premium"
        component={PremiumScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      {/* Phase 3: Subscription Management (Figma #2426:1658) */}
      <Stack.Screen
        name="Subscription"
        component={SubscriptionScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      {/* Phase 3: About & Trust Pages (Figma #2420:476, #2426:1736, #2426:1799, #2426:1861) */}
      <Stack.Screen
        name="About"
        component={AboutScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      <Stack.Screen
        name="TermsOfService"
        component={TermsOfServiceScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      <Stack.Screen
        name="PrivacyPolicy"
        component={PrivacyPolicyScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      <Stack.Screen
        name="HealthDataNotice"
        component={HealthDataNoticeScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      {/* Phase 3: Help, Support, Rate & Feedback (Figma #2420:815, #2427:2099, #2427:2167, #2427:2309) */}
      <Stack.Screen
        name="HelpSupport"
        component={HelpSupportScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      <Stack.Screen
        name="ContactSupport"
        component={ContactSupportScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      <Stack.Screen
        name="RateApp"
        component={RateAppScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      <Stack.Screen
        name="SendFeedback"
        component={SendFeedbackScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      {/* Phase 4: Community, Challenges & Leaderboards (Figma #2434:911) */}
      <Stack.Screen
        name="NewPost"
        component={NewPostScreen}
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="PostDetail"
        component={PostDetailScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      <Stack.Screen
        name="UserProfile"
        component={UserProfileScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      <Stack.Screen
        name="FindFriends"
        component={FindFriendsScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      <Stack.Screen
        name="ChallengeDetail"
        component={ChallengeDetailScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      <Stack.Screen
        name="WeeklyLeaderboard"
        component={WeeklyLeaderboardScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
    </Stack.Navigator>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

