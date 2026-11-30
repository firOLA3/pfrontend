import { NavigatorScreenParams } from '@react-navigation/native';

export type AuthStackParamList = {
  Splash: undefined;
  Welcome: undefined;
  SignUp: undefined;
  SignIn: undefined;
  CheckEmail: { email: string };
  ForgotPassword: undefined;
  ResetPassword: { email: string; code?: string };
};

export type OnboardingStackParamList = {
  Goals: undefined;
  FitnessLevel: undefined;
  Schedule: undefined;
  AboutYou: undefined;
  Permissions: undefined;
  BuildingPlan: undefined;
};

export type MainTabParamList = {
  Home: undefined;
  Explore: undefined;
  Progress: undefined;
  Community: { initialSubTab?: 'for_you' | 'following' | 'challenges' } | undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Auth: undefined;
  Onboarding: undefined;
  Main: NavigatorScreenParams<MainTabParamList> | undefined;
  WorkoutPlayer: { workoutSlug: string; workoutTitle: string; durationMinutes?: number };
  WorkoutPreview: { workoutSlug: string; workoutTitle?: string };
  ProgramPreview: { programSlug: string; programTitle?: string };
  SavedWorkouts: undefined;
  WorkoutHistory: undefined;
  Notifications: undefined;
  Menu: undefined;
  EditProfile: undefined;
  MyPlan: undefined;
  Achievements: undefined;
  Settings: undefined;
  NotificationSettings: undefined;
  LanguageSettings: undefined;
  AppearanceSettings: undefined;
  ConnectedDevices: undefined;
  Premium: undefined;
  Subscription: undefined;
  About: undefined;
  TermsOfService: undefined;
  PrivacyPolicy: undefined;
  HealthDataNotice: undefined;
  HelpSupport: undefined;
  ContactSupport: { initialTopic?: string } | undefined;
  RateApp: undefined;
  SendFeedback: { initialRating?: number } | undefined;
  NewPost: undefined;
  PostDetail: { postId: string };
  UserProfile: { userId: string };
  FindFriends: undefined;
  ChallengeDetail: { slug: string };
  WeeklyLeaderboard: undefined;
};

