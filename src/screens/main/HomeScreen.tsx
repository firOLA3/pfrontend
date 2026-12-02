import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Dimensions,
  Animated,
  Easing,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps, useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';
import { MainTabParamList, RootStackParamList } from '../../types/navigation.types';
import { useAuth } from '../../context/AuthContext';
import { useAppPreferences } from '../../context/PreferencesContext';
import { authService } from '../../services/auth.service';
import { workoutService, ISessionRecord } from '../../services/workout.service';
import { achievementService } from '../../services/achievement.service';
import { notificationService } from '../../services/notification.service';
import { IWorkout } from '../../types/workout.types';
import { FadeSlideIn, ScalePressable } from '../../components/common/Motion';
import { getMemoryCache, getPersistentCache, setCache } from '../../utils/cache.util';
import {
  MenuIcon,
  BellIcon,
  CaloriesIcon,
  TimeIcon,
  LevelIcon,
  PlayIcon,
  ArrowRightIcon,
  CalRingIcon,
  TimeRingIcon,
  ActivityChartWave,
} from '../../components/icons';
import { colors, spacing } from '../../theme';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Home'>,
  NativeStackScreenProps<RootStackParamList>
>;

interface CircularRingProps {
  size?: number;
  strokeWidth?: number;
  percent: number;
  color: string;
  trackColor: string;
  valueText: string | number;
  subText: string;
  badge: React.ReactNode;
  valueColor?: string;
  subColor?: string;
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const CircularProgressRing: React.FC<CircularRingProps> = ({
  size = 120,
  strokeWidth = 7,
  percent = 78,
  color,
  trackColor,
  valueText,
  subText,
  badge,
  valueColor = '#000000',
  subColor = '#5C5C5C',
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, percent));
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.timing(progressAnim, {
      toValue: clamped,
      duration: 720,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [clamped, progressAnim]);

  const strokeDashoffset = progressAnim.interpolate({
    inputRange: [0, 100],
    outputRange: [circumference, 0],
  });

  return (
    <View style={[styles.ringContainer, { width: size, height: size }]}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
        />
      </Svg>

      {/* Floating Badge at Top */}
      <View style={styles.ringBadgeWrapper}>{badge}</View>

      {/* Center Label */}
      <View style={styles.ringTextCenter}>
        <Text style={[styles.ringNumberText, { color: valueColor }]}>{valueText}</Text>
        <Text style={[styles.ringUnitText, { color: subColor }]}>{subText}</Text>
      </View>
    </View>
  );
};

export const HomeScreen: React.FC<Props> = ({ navigation }) => {
  const { user, updateUser } = useAuth();
  const { isDark, themeColors } = useAppPreferences();
  const [todayWorkout, setTodayWorkout] = useState<IWorkout | null>(
    () => getMemoryCache<IWorkout>('home_today_workout')
  );
  const [sessions, setSessions] = useState<ISessionRecord[]>(
    () => getMemoryCache<ISessionRecord[]>('home_sessions') ?? []
  );

  // Time of day greeting
  const currentHour = new Date().getHours();
  const timeGreeting =
    currentHour < 12 ? 'Good Morning' : currentHour < 18 ? 'Good Afternoon' : 'Good Evening';
  const displayName = user?.name ? user.name.split(' ')[0] : 'Athlete';

  // Hydrate persistent caches immediately on cold mount before background network refresh
  useEffect(() => {
    let active = true;
    (async () => {
      const [cachedWorkout, cachedSessions] = await Promise.all([
        getPersistentCache<IWorkout>('home_today_workout'),
        getPersistentCache<ISessionRecord[]>('home_sessions'),
      ]);
      if (!active) return;
      if (cachedWorkout) setTodayWorkout((prev) => prev || cachedWorkout);
      if (cachedSessions?.length) setSessions((prev) => (prev.length > 0 ? prev : cachedSessions));
    })();
    return () => {
      active = false;
    };
  }, []);

  // Refresh user data, sessions & today's plan in parallel whenever Home comes into focus
  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      const loadFreshData = async () => {
        try {
          const [meRes, sessionsRes, planRes] = await Promise.all([
            authService.getMe().catch(() => null),
            workoutService.getSessions(1, 20).catch(() => null),
            workoutService.getMyPlan(true).catch(() => null),
          ]);
          if (!isMounted) return;

          if (meRes?.success && meRes.data) {
            updateUser(meRes.data);
          }
          if (sessionsRes?.success && Array.isArray(sessionsRes.data)) {
            setSessions(sessionsRes.data);
            setCache('home_sessions', sessionsRes.data);
          }
          if (planRes?.success && planRes.data) {
            setCache('my_plan', planRes.data);
            if (planRes.todayWorkout) {
              setTodayWorkout(planRes.todayWorkout);
              setCache('home_today_workout', planRes.todayWorkout);
              return;
            }
          }

          if (!getMemoryCache<IWorkout>('home_today_workout')) {
            const fallback = await workoutService.getWorkouts({ featured: true, limit: 1 }).catch(() => null);
            if (isMounted && fallback?.success && fallback.data.length > 0) {
              setTodayWorkout(fallback.data[0]);
              setCache('home_today_workout', fallback.data[0]);
            }
          }
        } catch {
          // Silent fallback preserves cached view
        }
      };
      loadFreshData();
      return () => {
        isMounted = false;
      };
    }, [updateUser])
  );

  // Low-priority background prefetch for Explore, Progress, Achievements & Notifications
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!getMemoryCache('explore_workouts_all')) {
        workoutService
          .getWorkouts({ limit: 20 })
          .then((res) => {
            if (res?.success) {
              setCache('explore_workouts_all', { data: res.data, total: res.total || res.data.length });
            }
          })
          .catch(() => {});
      }
      if (!getMemoryCache('progress_stats_week')) {
        workoutService
          .getSessionStats('week')
          .then((res) => {
            if (res?.success && res.data) setCache('progress_stats_week', res.data);
          })
          .catch(() => {});
      }
      if (!getMemoryCache('achievements_data')) {
        achievementService
          .getAchievements()
          .then((res) => {
            if (res?.success && res.data) setCache('achievements_data', res.data);
          })
          .catch(() => {});
      }
      if (!getMemoryCache('notifications_list')) {
        notificationService
          .getNotifications()
          .then((res) => {
            if (res?.success && res.data) setCache('notifications_list', res.data);
          })
          .catch(() => {});
      }
    }, 550);
    return () => clearTimeout(timer);
  }, []);

  // Compute workouts completed this calendar week (Monday to Sunday)
  const now = new Date();
  const dayOfWeek = now.getDay();
  const distanceToMonday = (dayOfWeek + 6) % 7;
  const mondayThisWeek = new Date(now);
  mondayThisWeek.setDate(now.getDate() - distanceToMonday);
  mondayThisWeek.setHours(0, 0, 0, 0);

  const workoutsThisWeek = sessions.filter((s) => {
    const sessionDate = new Date(s.completedAt || (s as any).createdAt || Date.now());
    return sessionDate >= mondayThisWeek;
  }).length;

  // Weekly Goal calculation
  const weeklyTarget = user?.onboarding?.weeklyDays?.length || 3;
  const workoutsLeft = Math.max(0, weeklyTarget - workoutsThisWeek);
  const goalSubtitle =
    workoutsLeft === 0
      ? "You've reached your weekly goal! Great job!"
      : `You’re ${workoutsLeft} workout${
          workoutsLeft === 1 ? '' : 's'
        } away from your weekly goal.`;

  // Real user stats with 0 fallbacks (no mock 780 or 82)
  const totalCalories = user?.stats?.totalCalories || 0;
  const calorieGoal = 1000;
  const caloriePercent = Math.min(100, Math.round((totalCalories / calorieGoal) * 100));

  const totalMinutes = user?.stats?.totalMinutes || 0;
  const minuteGoal = 60;
  const minutePercent = Math.min(100, Math.round((totalMinutes / minuteGoal) * 100));

  const workoutSlug = todayWorkout?.slug || 'full-body-burn';
  const workoutTitle = todayWorkout?.title || 'Full Body Burn';
  const workoutDuration = todayWorkout?.durationMinutes || 45;
  const workoutCalories = todayWorkout?.estimatedCalories || 320;
  const workoutDifficulty = todayWorkout?.difficulty
    ? todayWorkout.difficulty.charAt(0).toUpperCase() + todayWorkout.difficulty.slice(1)
    : 'Intermediate';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Top Header Bar (Figma #2174:1993) */}
        <View style={styles.topBar}>
          <ScalePressable
            style={styles.iconButton}
            pressedScale={0.9}
            haptic="light"
            onPress={() => navigation.navigate('Menu')}
          >
            <MenuIcon size={24} color={themeColors.textPrimary} />
          </ScalePressable>
          <ScalePressable
            style={styles.iconButton}
            pressedScale={0.9}
            haptic="light"
            onPress={() => navigation.navigate('Notifications')}
          >
            <BellIcon size={24} color={themeColors.textPrimary} />
          </ScalePressable>
        </View>

        {/* 2. Greeting Block (Figma #2172:1527) */}
        <FadeSlideIn delay={0} offset={8}>
          <View style={styles.greetingBlock}>
            <Text style={[styles.greetingTitle, { color: themeColors.textPrimary }]}>
              {timeGreeting}, {displayName}
            </Text>
            <Text style={[styles.greetingSubtitle, { color: themeColors.textMuted }]}>
              {goalSubtitle}
            </Text>
          </View>
        </FadeSlideIn>

        {/* 3. Today's Workout Card (Figma #2172:1581) */}
        <FadeSlideIn delay={55} offset={14}>
          <LinearGradient
            colors={isDark ? ['#281316', '#18181E'] : ['#FFF5F5', '#FFFFFF']}
            start={{ x: 1, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={[styles.todayCard, { borderColor: themeColors.border }]}
          >
            <View style={styles.todayTopRow}>
              {/* Left Content Column */}
              <View style={styles.todayLeftCol}>
                <Text style={styles.todayLabel}>Today’s Workout</Text>
                <Text style={[styles.todayTitle, { color: themeColors.textPrimary }]} numberOfLines={2}>
                  {workoutTitle}
                </Text>

                {/* Tag Pills Row 1 */}
                <View style={styles.pillRow}>
                  <View style={[styles.pillBadge, { backgroundColor: themeColors.primarySoft }]}>
                    <TimeIcon size={12} color="#FE2E31" style={{ marginRight: 3 }} />
                    <Text style={[styles.pillText, { color: themeColors.textMuted }]}>
                      {workoutDuration} min
                    </Text>
                  </View>
                  <View style={[styles.pillBadge, { backgroundColor: themeColors.primarySoft }]}>
                    <CaloriesIcon size={12} color="#FE2E31" style={{ marginRight: 3 }} />
                    <Text style={[styles.pillText, { color: themeColors.textMuted }]}>
                      {workoutCalories} kcal
                    </Text>
                  </View>
                </View>

                {/* Tag Pills Row 2 */}
                <View style={[styles.pillRow, { marginTop: 6 }]}>
                  <View style={[styles.pillBadge, { backgroundColor: themeColors.primarySoft }]}>
                    <LevelIcon size={12} color="#FE2E31" style={{ marginRight: 3 }} />
                    <Text style={[styles.pillText, { color: themeColors.textMuted }]}>
                      {workoutDifficulty}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Right Athlete Image (Figma #2172:1275) */}
              <View style={styles.todayImageContainer}>
                <Image
                  source={require('../../../assets/figma/workout-runner.png')}
                  style={styles.todayRunnerImage}
                  resizeMode="contain"
                />
              </View>
            </View>

            {/* Start Workout Button (Figma #2172:1566) */}
            <ScalePressable
              style={styles.startWorkoutButton}
              pressedScale={0.96}
              haptic="medium"
              onPress={() =>
                navigation.navigate('WorkoutPlayer', {
                  workoutSlug,
                  workoutTitle,
                  durationMinutes: workoutDuration,
                })
              }
            >
              <PlayIcon size={28} color="#FE2E31" />
              <Text style={styles.startWorkoutText}>Start Workout</Text>
            </ScalePressable>
          </LinearGradient>
        </FadeSlideIn>

        {/* 4. Circular Progress Cards Row (Figma #2175:2153) */}
        <FadeSlideIn delay={115} offset={14}>
          <View style={styles.statsRow}>
          {/* Card 1: Calories Burned (Figma #2174:1679) */}
          <View
            style={[
              styles.statCard,
              { backgroundColor: themeColors.surface, borderColor: themeColors.border },
            ]}
          >
            <Text style={[styles.statCardTitle, { color: themeColors.textPrimary }]}>
              Calories Burned
            </Text>
            <CircularProgressRing
              size={120}
              strokeWidth={7}
              percent={caloriePercent}
              color="#FF6D00"
              trackColor={isDark ? '#332418' : '#FFF0E5'}
              valueText={totalCalories}
              subText={`/${calorieGoal}kcal`}
              valueColor={themeColors.textPrimary}
              subColor={themeColors.textMuted}
              badge={<CalRingIcon size={32} />}
            />
          </View>

          {/* Card 2: Active Time (Figma #2174:1680) */}
          <View
            style={[
              styles.statCard,
              { backgroundColor: themeColors.surface, borderColor: themeColors.border },
            ]}
          >
            <Text style={[styles.statCardTitle, { color: themeColors.textPrimary }]}>
              Active Time
            </Text>
            <CircularProgressRing
              size={120}
              strokeWidth={7}
              percent={minutePercent}
              color="#36C25F"
              trackColor={isDark ? '#182E20' : '#EBF9EF'}
              valueText={totalMinutes}
              subText={`/${minuteGoal}min`}
              valueColor={themeColors.textPrimary}
              subColor={themeColors.textMuted}
              badge={<TimeRingIcon size={32} />}
            />
          </View>
        </View>
        </FadeSlideIn>

        {/* 5. Activity Overview Section (Figma #2174:1991) */}
        <FadeSlideIn delay={175} offset={14}>
        <View style={styles.activitySection}>
          <View style={styles.activityHeaderRow}>
            <Text style={[styles.activityTitle, { color: themeColors.textPrimary }]}>
              Activity Overview
            </Text>
            <ScalePressable
              style={[
                styles.todayPill,
                { backgroundColor: themeColors.surface, borderColor: themeColors.border },
              ]}
              pressedScale={0.94}
              haptic="light"
              onPress={() => navigation.navigate('WorkoutHistory')}
            >
              <Text style={[styles.todayPillText, { color: themeColors.textPrimary }]}>Today</Text>
              <ArrowRightIcon size={14} color={themeColors.textPrimary} />
            </ScalePressable>
          </View>

          {/* Activity Chart Card (Figma #2174:1990) */}
          <View
            style={[
              styles.chartCard,
              { backgroundColor: themeColors.surface, borderColor: themeColors.border },
            ]}
          >
            {/* Chart Graphic Area */}
            <View style={styles.chartBodyRow}>
              {/* Y-Axis Labels */}
              <View style={styles.yAxisCol}>
                <Text style={styles.axisLabel}>1000</Text>
                <Text style={styles.axisLabel}>750</Text>
                <Text style={styles.axisLabel}>500</Text>
                <Text style={styles.axisLabel}>250</Text>
                <Text style={styles.axisLabel}>0</Text>
              </View>

              {/* Red Area Wave Graph with grid lines */}
              <View style={styles.waveGraphContainer}>
                {/* Dotted horizontal guideline lines */}
                <View style={[styles.gridLine, { top: '0%' }]} />
                <View style={[styles.gridLine, { top: '25%' }]} />
                <View style={[styles.gridLine, { top: '50%' }]} />
                <View style={[styles.gridLine, { top: '75%' }]} />
                <View style={[styles.gridLine, { top: '100%' }]} />
                <ActivityChartWave height={85} />
              </View>
            </View>

            {/* X-Axis Days */}
            <View style={styles.xAxisRow}>
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, idx) => (
                <Text key={idx} style={styles.dayLabel}>
                  {day}
                </Text>
              ))}
            </View>
          </View>
        </View>
        </FadeSlideIn>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 40,
  },

  // 1. Top Header Bar
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingTop: 4,
  },
  iconButton: {
    padding: 6,
    borderRadius: 8,
  },

  // 2. Greeting Block
  greetingBlock: {
    marginBottom: 20,
  },
  greetingTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: '#000000',
    marginBottom: 4,
  },
  greetingSubtitle: {
    fontSize: 14,
    color: '#666666',
    lineHeight: 20,
  },

  // 3. Today's Workout Card
  todayCard: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 0.8,
    borderColor: 'rgba(254, 46, 49, 0.22)',
    paddingTop: 16,
    paddingBottom: 14,
    paddingHorizontal: 16,
    marginBottom: 22,
    shadowColor: '#FE2E31',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  todayTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  todayLeftCol: {
    flex: 1,
    paddingRight: 6,
  },
  todayLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#FE2E31',
    marginBottom: 4,
  },
  todayTitle: {
    fontSize: 22,
    fontWeight: '600',
    color: '#000000',
    marginBottom: 10,
  },
  pillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pillBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 0.8,
    borderColor: '#F0F0F0',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  pillText: {
    fontSize: 10,
    fontWeight: '500',
    color: '#000000',
  },
  todayImageContainer: {
    width: 145,
    height: 125,
    justifyContent: 'center',
    alignItems: 'center',
  },
  todayRunnerImage: {
    width: '100%',
    height: '100%',
  },
  startWorkoutButton: {
    width: '100%',
    height: 50,
    backgroundColor: '#FE2E31',
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  startWorkoutText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  // 4. Circular Progress Cards Row
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFBFB',
    borderRadius: 16,
    borderWidth: 0.8,
    borderColor: 'rgba(254, 46, 49, 0.18)',
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  statCardTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: '#000000',
    alignSelf: 'flex-start',
    marginBottom: 14,
  },
  ringContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  ringBadgeWrapper: {
    position: 'absolute',
    top: -14,
    alignSelf: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  ringTextCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringNumberText: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000000',
    lineHeight: 28,
  },
  ringUnitText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#000000',
  },

  // 5. Activity Overview Section
  activitySection: {
    marginBottom: 20,
  },
  activityHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  activityTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000000',
  },
  todayPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBFB',
    borderRadius: 12,
    borderWidth: 0.8,
    borderColor: 'rgba(254, 46, 49, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 4,
  },
  todayPillText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#000000',
  },
  chartCard: {
    backgroundColor: '#FFFBFB',
    borderRadius: 16,
    borderWidth: 0.8,
    borderColor: 'rgba(254, 46, 49, 0.18)',
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  chartBodyRow: {
    flexDirection: 'row',
    height: 95,
    alignItems: 'center',
    marginBottom: 10,
  },
  yAxisCol: {
    width: 28,
    height: 85,
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  axisLabel: {
    fontSize: 10,
    fontWeight: '400',
    color: '#000000',
    lineHeight: 12,
  },
  waveGraphContainer: {
    flex: 1,
    height: 85,
    position: 'relative',
    justifyContent: 'center',
  },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 0.5,
    backgroundColor: 'rgba(254, 46, 49, 0.08)',
  },
  xAxisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingLeft: 30,
    paddingRight: 6,
  },
  dayLabel: {
    fontSize: 10,
    fontWeight: '400',
    color: '#000000',
  },
});
