import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps, useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { MainTabParamList, RootStackParamList } from '../../types/navigation.types';
import { useAuth } from '../../context/AuthContext';
import { useAppPreferences } from '../../context/PreferencesContext';
import {
  workoutService,
  ISessionRecord,
  ProgressBucket,
  ProgressRange,
} from '../../services/workout.service';
import { colors, spacing } from '../../theme';
import { FadeSlideIn, ScalePressable, SkeletonCardList } from '../../components/common/Motion';
import { getMemoryCache, getPersistentCache, setCache } from '../../utils/cache.util';
import { hapticSelect } from '../../utils/haptics.util';
import {
  FlameIcon,
  ProgressTabIcon,
  TimeIcon,
  ArrowRightIcon,
} from '../../components/icons';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Progress'>,
  NativeStackScreenProps<RootStackParamList>
>;

type TimeTab = 'Week' | 'Month' | 'Year';

export const ProgressScreen: React.FC<Props> = ({ navigation }) => {
  const { user } = useAuth();
  const { themeColors, t } = useAppPreferences();
  const [activeTab, setActiveTab] = useState<TimeTab>('Week');
  const rangeParam: ProgressRange =
    activeTab === 'Month' ? 'month' : activeTab === 'Year' ? 'year' : 'week';

  const initialStats = getMemoryCache<{
    totals: { workouts: number; calories: number; minutes: number };
    deltaPercent: number;
    buckets: ProgressBucket[];
  }>(`progress_stats_${rangeParam}`);

  const [recentSessions, setRecentSessions] = useState<ISessionRecord[]>(
    () => getMemoryCache<ISessionRecord[]>('progress_sessions') ?? []
  );
  const [periodTotals, setPeriodTotals] = useState<{
    workouts: number;
    calories: number;
    minutes: number;
  } | null>(initialStats?.totals ?? null);
  const [deltaPercent, setDeltaPercent] = useState<number>(initialStats?.deltaPercent ?? 0);
  const [buckets, setBuckets] = useState<ProgressBucket[]>(initialStats?.buckets ?? []);
  const [selectedBucketIdx, setSelectedBucketIdx] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(!initialStats);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const [cachedSess, cachedStats] = await Promise.all([
        getPersistentCache<ISessionRecord[]>('progress_sessions'),
        getPersistentCache<{
          totals: { workouts: number; calories: number; minutes: number };
          deltaPercent: number;
          buckets: ProgressBucket[];
        }>(`progress_stats_${rangeParam}`),
      ]);
      if (!active) return;
      if (cachedSess?.length) {
        setRecentSessions((prev) => (prev.length > 0 ? prev : cachedSess));
      }
      if (cachedStats) {
        setPeriodTotals(cachedStats.totals);
        setDeltaPercent(cachedStats.deltaPercent || 0);
        setBuckets(cachedStats.buckets || []);
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [rangeParam]);

  const fetchProgressData = useCallback(async () => {
    try {
      if (!getMemoryCache(`progress_stats_${rangeParam}`)) {
        setLoading(true);
      }
      const [sessRes, statsRes] = await Promise.allSettled([
        workoutService.getSessions(1, 4),
        workoutService.getSessionStats(rangeParam),
      ]);

      if (sessRes.status === 'fulfilled' && sessRes.value.success && Array.isArray(sessRes.value.data)) {
        setRecentSessions(sessRes.value.data);
        setCache('progress_sessions', sessRes.value.data);
      }

      if (statsRes.status === 'fulfilled' && statsRes.value.success && statsRes.value.data) {
        setPeriodTotals(statsRes.value.data.totals);
        setDeltaPercent(statsRes.value.data.deltaPercent || 0);
        setBuckets(statsRes.value.data.buckets || []);
        setSelectedBucketIdx(null);
        setCache(`progress_stats_${rangeParam}`, statsRes.value.data);
      }
    } catch {
      // Quiet fallback
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [rangeParam]);

  useFocusEffect(
    useCallback(() => {
      fetchProgressData();
    }, [fetchProgressData])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchProgressData();
  };

  const lifetimeWorkouts = user?.stats?.totalWorkouts || recentSessions.length || 0;
  const totalWorkouts = periodTotals?.workouts ?? lifetimeWorkouts;
  const totalCalories = periodTotals?.calories ?? (user?.stats?.totalCalories || 0);
  const totalMinutes = periodTotals?.minutes ?? (user?.stats?.totalMinutes || 0);
  const streakDays = (user?.stats as any)?.streakDays || (lifetimeWorkouts > 0 ? 1 : 0);
  const maxBarCal = Math.max(100, ...buckets.map((b) => b.calories || 0));

  const formatHoursMinutes = (totalMins: number) => {
    const hours = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    if (hours === 0) return `${mins}m`;
    return `${hours}h ${mins}m`;
  };

  const formatSessionDate = (dateStr?: string, durationSeconds: number = 0) => {
    const date = new Date(dateStr || Date.now());
    const month = date.toLocaleDateString('en-US', { month: 'short' });
    const day = date.getDate();
    const year = date.getFullYear();
    const mins = Math.max(1, Math.round(durationSeconds / 60));

    return `${month} ${day}, ${year} - ${mins}min`;
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]} edges={['top']}>
      {/* Header (Figma #2174:1771) */}
      <View style={[styles.header, { borderBottomColor: themeColors.border }]}>
        <Text style={[styles.title, { color: themeColors.textHeading }]}>{t('progressTitle')}</Text>

        {/* Time Tabs (Week, Month, Year) */}
        <View style={[styles.tabContainer, { backgroundColor: themeColors.surfaceSecondary }]}>
          {(['Week', 'Month', 'Year'] as TimeTab[]).map((tab) => {
            const isSelected = activeTab === tab;
            const tabLabel =
              tab === 'Week' ? t('weekLabel') : tab === 'Month' ? t('monthLabel') : t('yearLabel');
            return (
              <TouchableOpacity
                key={tab}
                style={[
                  styles.tabButton,
                  isSelected && [styles.tabButtonActive, { backgroundColor: themeColors.surface }],
                ]}
                onPress={() => {
                  hapticSelect();
                  setActiveTab(tab);
                }}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.tabText,
                    { color: themeColors.textSecondary },
                    isSelected && { color: themeColors.textHeading, fontWeight: '700' },
                  ]}
                >
                  {tabLabel}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={themeColors.primary}
          />
        }
      >
        {loading && !periodTotals && lifetimeWorkouts === 0 ? (
          <View style={{ paddingTop: 12 }}>
            <SkeletonCardList count={4} />
          </View>
        ) : lifetimeWorkouts === 0 ? (
          // Figma Empty State (#2353:2301)
          <View style={styles.emptyContainer}>
            <View style={[styles.emptyIconCircle, { backgroundColor: themeColors.primarySoft }]}>
              <ProgressTabIcon size={32} color={themeColors.primary} />
            </View>
            <Text style={[styles.emptyTitle, { color: themeColors.textHeading }]}>
              Your progress starts here
            </Text>
            <Text style={[styles.emptySubtitle, { color: themeColors.textSecondary }]}>
              Finish your first workout and your stats, streaks and badges will show up here.
            </Text>
            <ScalePressable
              style={styles.emptyCtaButton}
              pressedScale={0.96}
              haptic="medium"
              onPress={() => navigation.navigate('Explore')}
            >
              <Text style={styles.emptyCtaText}>Start your first workout</Text>
            </ScalePressable>
          </View>
        ) : (
          // Active Stats State (Figma #2174:1771)
          <FadeSlideIn offset={10}>
          <View style={styles.statsContainer}>
            {/* 4 Stat Metric Grid */}
            <View style={styles.gridContainer}>
              {/* Box 1: Workouts Completed */}
              <View
                style={[
                  styles.statBox,
                  { backgroundColor: themeColors.surface, borderColor: themeColors.border },
                ]}
              >
                <Text style={[styles.statBoxLabel, { color: themeColors.textMuted }]}>Workout</Text>
                <Text style={[styles.statBoxValue, { color: themeColors.textHeading }]}>
                  {totalWorkouts}
                </Text>
                <Text style={[styles.statBoxSub, { color: themeColors.textSecondary }]}>Completed</Text>
              </View>

              {/* Box 2: Calories Burned */}
              <View
                style={[
                  styles.statBox,
                  { backgroundColor: themeColors.surface, borderColor: themeColors.border },
                ]}
              >
                <Text style={[styles.statBoxLabel, { color: themeColors.textMuted }]}>Calories</Text>
                <Text style={[styles.statBoxValue, { color: themeColors.textHeading }]}>
                  {totalCalories.toLocaleString()}
                </Text>
                <Text style={[styles.statBoxSub, { color: themeColors.textSecondary }]}>
                  Burned (kcal)
                </Text>
              </View>

              {/* Box 3: Active Time */}
              <View
                style={[
                  styles.statBox,
                  { backgroundColor: themeColors.surface, borderColor: themeColors.border },
                ]}
              >
                <Text style={[styles.statBoxLabel, { color: themeColors.textMuted }]}>Active Time</Text>
                <Text style={[styles.statBoxValue, { color: themeColors.textHeading }]}>
                  {formatHoursMinutes(totalMinutes)}
                </Text>
                <Text style={[styles.statBoxSub, { color: themeColors.textSecondary }]}>
                  Total Duration
                </Text>
              </View>

              {/* Box 4: Streak Days */}
              <View
                style={[
                  styles.statBox,
                  { backgroundColor: themeColors.surface, borderColor: themeColors.border },
                ]}
              >
                <Text style={[styles.statBoxLabel, { color: themeColors.textMuted }]}>Streak</Text>
                <Text style={[styles.statBoxValue, { color: '#FE2E31' }]}>{streakDays}</Text>
                <Text style={[styles.statBoxSub, { color: themeColors.textSecondary }]}>Days Active</Text>
              </View>
            </View>

            {/* Timeframe Bar Chart Card (Week / Month / Year) */}
            {buckets.length > 0 ? (
              <View
                style={[
                  styles.chartCard,
                  { backgroundColor: themeColors.surface, borderColor: themeColors.border },
                ]}
              >
                <View style={styles.chartHeader}>
                  <View>
                    <Text style={[styles.chartTitle, { color: themeColors.textHeading }]}>
                      {activeTab === 'Week'
                        ? 'This week'
                        : activeTab === 'Month'
                          ? 'Last 4 weeks'
                          : 'Last 12 months'}
                    </Text>
                    <Text style={[styles.chartSubtitle, { color: themeColors.textMuted }]}>
                      {selectedBucketIdx !== null && buckets[selectedBucketIdx]
                        ? `${buckets[selectedBucketIdx].label}: ${buckets[selectedBucketIdx].calories} kcal · ${buckets[selectedBucketIdx].workouts} workout(s)`
                        : `${totalCalories.toLocaleString()} kcal · ${totalWorkouts} workout(s)`}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.deltaBadge,
                      {
                        backgroundColor:
                          deltaPercent >= 0 ? themeColors.primarySoft : themeColors.surfaceSecondary,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.deltaText,
                        { color: deltaPercent >= 0 ? '#FE2E31' : themeColors.textMuted },
                      ]}
                    >
                      {deltaPercent >= 0 ? `+${deltaPercent}%` : `${deltaPercent}%`}
                    </Text>
                  </View>
                </View>

                <View style={styles.barsRow}>
                  {buckets.map((bucket, idx) => {
                    const heightPct = bucket.calories > 0
                      ? Math.max(12, Math.round((bucket.calories / maxBarCal) * 100))
                      : 6;
                    const isSelected = selectedBucketIdx === idx;
                    return (
                      <TouchableOpacity
                        key={`${bucket.label}-${idx}`}
                        style={styles.barCol}
                        onPress={() => {
                          hapticSelect();
                          setSelectedBucketIdx(isSelected ? null : idx);
                        }}
                        activeOpacity={0.75}
                      >
                        <View style={styles.barTrack}>
                          <View
                            style={[
                              styles.barFill,
                              {
                                height: `${heightPct}%`,
                                backgroundColor:
                                  bucket.calories > 0
                                    ? isSelected
                                      ? '#D4161A'
                                      : '#FE2E31'
                                    : themeColors.border,
                              },
                            ]}
                          />
                        </View>
                        <Text
                          style={[
                            styles.barLabel,
                            {
                              color: isSelected ? '#FE2E31' : themeColors.textMuted,
                              fontWeight: isSelected ? '700' : '500',
                            },
                          ]}
                        >
                          {bucket.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* Streak Consistency Banner */}
            <View
              style={[
                styles.streakBanner,
                { backgroundColor: themeColors.primarySoft, borderColor: themeColors.primaryBorder },
              ]}
            >
              <View style={{ marginRight: 12 }}>
                <FlameIcon size={26} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.streakBannerTitle, { color: themeColors.textHeading }]}>
                  Consistency Streak
                </Text>
                <Text style={[styles.streakBannerSubtitle, { color: themeColors.textSecondary }]}>
                  You’re on a {streakDays}-day active streak! Keep the momentum going.
                </Text>
              </View>
            </View>

            {/* Workout History Section (Figma #2174:1771) */}
            <View style={styles.historySectionHeader}>
              <Text style={[styles.historySectionTitle, { color: themeColors.textHeading }]}>
                {t('workoutHistoryTitle')}
              </Text>
              <TouchableOpacity
                onPress={() => navigation.navigate('WorkoutHistory')}
                activeOpacity={0.7}
              >
                <Text style={styles.viewAllText}>{t('viewAll')}</Text>
              </TouchableOpacity>
            </View>

            {/* Recent Workout Cards */}
            <View style={styles.historyList}>
              {recentSessions.map((session) => (
                <TouchableOpacity
                  key={session.clientSessionId || session._id}
                  style={[
                    styles.historyCard,
                    { backgroundColor: themeColors.surface, borderColor: themeColors.border },
                  ]}
                  activeOpacity={0.85}
                  onPress={() =>
                    navigation.navigate('WorkoutPreview', {
                      workoutSlug: session.workoutSlug,
                      workoutTitle: session.workoutTitle,
                    })
                  }
                >
                  <View style={styles.historyCardLeft}>
                    <View
                      style={[
                        styles.historyIconBadge,
                        { backgroundColor: themeColors.primarySoft },
                      ]}
                    >
                      <FlameIcon size={20} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[styles.historyWorkoutTitle, { color: themeColors.textHeading }]}
                        numberOfLines={1}
                      >
                        {session.workoutTitle}
                      </Text>
                      <Text style={[styles.historyWorkoutMeta, { color: themeColors.textMuted }]}>
                        {formatSessionDate(session.completedAt, session.durationSeconds)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.historyCardRight}>
                    <Text style={styles.historyCaloriesText}>
                      {session.caloriesBurned} kcal
                    </Text>
                    <ArrowRightIcon size={14} color={themeColors.textMuted} style={{ marginLeft: 6 }} />
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          </FadeSlideIn>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#111111',
    marginBottom: 16,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#F5F5F5',
    borderRadius: 24,
    padding: 4,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  tabButtonActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#777777',
  },
  tabTextActive: {
    color: '#111111',
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 20,
  },
  emptyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#FFF5F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111111',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#666666',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  emptyCtaButton: {
    backgroundColor: '#FE2E31',
    borderRadius: 24,
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
  emptyCtaText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  statsContainer: {
    gap: 20,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  statBox: {
    width: '48%',
    backgroundColor: '#FFFBFB',
    borderWidth: 1,
    borderColor: '#F5ECEC',
    borderRadius: 18,
    padding: 16,
  },
  statBoxLabel: {
    fontSize: 13,
    color: '#777777',
    fontWeight: '500',
    marginBottom: 6,
  },
  statBoxValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111111',
    marginBottom: 4,
  },
  statBoxSub: {
    fontSize: 12,
    color: '#999999',
    fontWeight: '500',
  },
  streakBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF5F5',
    borderWidth: 1,
    borderColor: '#FCE7E7',
    borderRadius: 18,
    padding: 16,
  },
  streakBannerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111111',
    marginBottom: 4,
  },
  streakBannerSubtitle: {
    fontSize: 13,
    color: '#666666',
    lineHeight: 18,
  },
  historySectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  historySectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111111',
  },
  viewAllText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FE2E31',
  },
  historyList: {
    gap: 10,
  },
  historyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFBFB',
    borderWidth: 1,
    borderColor: '#F5ECEC',
    borderRadius: 16,
    padding: 14,
  },
  historyCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  historyIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFF5F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  historyWorkoutTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111111',
    marginBottom: 4,
  },
  historyWorkoutMeta: {
    fontSize: 12,
    color: '#777777',
  },
  historyCardRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  historyCaloriesText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FE2E31',
  },
  chartCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
  },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2,
  },
  chartSubtitle: {
    fontSize: 12,
  },
  deltaBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  deltaText: {
    fontSize: 12,
    fontWeight: '700',
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 110,
    gap: 4,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
  },
  barTrack: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 6,
  },
  barFill: {
    width: '62%',
    maxWidth: 18,
    borderRadius: 6,
  },
  barLabel: {
    fontSize: 11,
  },
});
