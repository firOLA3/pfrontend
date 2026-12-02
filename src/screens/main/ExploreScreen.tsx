import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ScrollView,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { MainTabParamList, RootStackParamList } from '../../types/navigation.types';
import { workoutService } from '../../services/workout.service';
import { IWorkout, IProgram } from '../../types/workout.types';
import { useAppPreferences } from '../../context/PreferencesContext';
import { FadeSlideIn, ScalePressable, SkeletonCardList } from '../../components/common/Motion';
import { hapticLight, hapticMedium, hapticSelect } from '../../utils/haptics.util';
import { getMemoryCache, getPersistentCache, setCache } from '../../utils/cache.util';
import { colors, spacing } from '../../theme';
import {
  SearchIcon,
  CloseIcon,
  TimeIcon,
  FlameIcon,
  BookmarkIcon,
  ArrowRightIcon,
  FilterIcon,
} from '../../components/icons';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Explore'>,
  NativeStackScreenProps<RootStackParamList>
>;

const CATEGORIES = ['All', 'Strength', 'Cardio', 'HIIT', 'Yoga', 'Core'];

const FALLBACK_WORKOUTS: IWorkout[] = [
  {
    slug: 'full-body-burn',
    title: 'Full Body Burn',
    description: 'High-energy total body workout targeting major muscle groups.',
    category: 'strength',
    difficulty: 'intermediate',
    durationMinutes: 45,
    estimatedCalories: 380,
    badge: 'Popular',
    bannerImage: '',
    primaryMuscles: ['quads', 'chest', 'back', 'abs'],
    equipment: ['dumbbells', 'pull-up bar', 'mat'],
    steps: [],
    isFeatured: true,
    tags: ['full-body'],
  },
  {
    slug: 'upper-body-strength',
    title: 'Upper Body Strength',
    description: 'Focused hypertrophy and power for chest, back, shoulders, and arms.',
    category: 'strength',
    difficulty: 'intermediate',
    durationMinutes: 35,
    estimatedCalories: 280,
    badge: 'Strength',
    bannerImage: '',
    primaryMuscles: ['chest', 'lats', 'shoulders', 'biceps', 'triceps'],
    equipment: ['dumbbells', 'cable machine'],
    steps: [],
    isFeatured: true,
    tags: ['upper-body'],
  },
  {
    slug: 'lower-body-strength',
    title: 'Lower Body Strength',
    description: 'Build powerful legs and glutes through compound squats and lunges.',
    category: 'strength',
    difficulty: 'intermediate',
    durationMinutes: 35,
    estimatedCalories: 310,
    badge: 'Legs',
    bannerImage: '',
    primaryMuscles: ['quads', 'glutes', 'hamstrings'],
    equipment: ['barbell', 'dumbbells'],
    steps: [],
    isFeatured: true,
    tags: ['legs'],
  },
  {
    slug: 'hiit-cardio',
    title: 'HIIT Cardio',
    category: 'hiit',
    difficulty: 'intermediate',
    description: 'Fast-paced interval session designed to spike heart rate.',
    durationMinutes: 30,
    estimatedCalories: 300,
    badge: 'High Energy',
    bannerImage: '',
    primaryMuscles: ['cardiovascular', 'quads', 'abs'],
    equipment: ['dumbbells', 'mat'],
    steps: [],
    isFeatured: true,
    tags: ['hiit', 'cardio'],
  },
  {
    slug: 'morning-yoga-flow',
    title: 'Morning Yoga Flow',
    category: 'yoga',
    difficulty: 'beginner',
    description: 'Gentle opening flow for morning mobility and breathing.',
    durationMinutes: 25,
    estimatedCalories: 180,
    badge: 'Yoga',
    bannerImage: '',
    primaryMuscles: ['hamstrings', 'shoulders', 'spine'],
    equipment: ['mat'],
    steps: [],
    isFeatured: true,
    tags: ['yoga', 'flexibility'],
  },
  {
    slug: 'core-and-stability',
    title: 'Core & Stability',
    category: 'core',
    difficulty: 'intermediate',
    description: 'Strengthen deep core stabilizers and lower back support.',
    durationMinutes: 20,
    estimatedCalories: 150,
    badge: 'Core',
    bannerImage: '',
    primaryMuscles: ['abs', 'obliques', 'lower back'],
    equipment: ['ab wheel', 'mat'],
    steps: [],
    isFeatured: false,
    tags: ['core'],
  },
];

export const ExploreScreen: React.FC<Props> = ({ navigation }) => {
  const { themeColors, t } = useAppPreferences();
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDifficulty, setSelectedDifficulty] = useState<'all' | 'beginner' | 'intermediate' | 'advanced'>('all');
  const [selectedDuration, setSelectedDuration] = useState<'all' | 'short' | 'medium' | 'long'>('all');
  const [selectedEquipment, setSelectedEquipment] = useState<'all' | 'bodyweight' | 'dumbbells' | 'barbell' | 'mat'>('all');
  const [filterModalVisible, setFilterModalVisible] = useState(false);

  const cachedInitial = getMemoryCache<{ data: IWorkout[]; total: number }>('explore_workouts_all');
  const [workouts, setWorkouts] = useState<IWorkout[]>(cachedInitial?.data ?? []);
  const [totalWorkouts, setTotalWorkouts] = useState<number>(cachedInitial?.total ?? 0);
  const [pageLimit, setPageLimit] = useState<number>(20);
  const [featuredProgram, setFeaturedProgram] = useState<IProgram | null>(
    () => getMemoryCache<IProgram>('explore_featured_program')
  );
  const [savedSlugs, setSavedSlugs] = useState<string[]>(
    () => getMemoryCache<string[]>('saved_workout_slugs') ?? []
  );
  const [loading, setLoading] = useState(!cachedInitial);
  const [refreshing, setRefreshing] = useState(false);

  const isDefaultView =
    selectedCategory === 'All' &&
    selectedDifficulty === 'all' &&
    selectedDuration === 'all' &&
    selectedEquipment === 'all' &&
    !searchQuery.trim() &&
    pageLimit === 20;

  useEffect(() => {
    let active = true;
    (async () => {
      const [cachedWorkouts, cachedProgram, cachedSaved] = await Promise.all([
        getPersistentCache<{ data: IWorkout[]; total: number }>('explore_workouts_all'),
        getPersistentCache<IProgram>('explore_featured_program'),
        getPersistentCache<string[]>('saved_workout_slugs'),
      ]);
      if (!active) return;
      if (cachedWorkouts?.data?.length) {
        setWorkouts((prev) => (prev.length > 0 ? prev : cachedWorkouts.data));
        setTotalWorkouts((prev) => (prev > 0 ? prev : cachedWorkouts.total));
        setLoading(false);
      }
      if (cachedProgram) setFeaturedProgram((prev) => prev || cachedProgram);
      if (cachedSaved?.length) setSavedSlugs((prev) => (prev.length > 0 ? prev : cachedSaved));
    })();
    return () => {
      active = false;
    };
  }, []);

  const activeFilterCount =
    (selectedDifficulty !== 'all' ? 1 : 0) +
    (selectedDuration !== 'all' ? 1 : 0) +
    (selectedEquipment !== 'all' ? 1 : 0);

  const durationBounds =
    selectedDuration === 'short'
      ? { minDuration: undefined, maxDuration: 20 }
      : selectedDuration === 'medium'
        ? { minDuration: 21, maxDuration: 35 }
        : selectedDuration === 'long'
          ? { minDuration: 36, maxDuration: undefined }
          : { minDuration: undefined, maxDuration: undefined };

  const fetchWorkoutsAndPrograms = useCallback(async () => {
    try {
      if (!(isDefaultView && getMemoryCache('explore_workouts_all'))) {
        setLoading(workouts.length === 0);
      }
      const [workoutsRes, programsRes, savedRes] = await Promise.allSettled([
        workoutService.getWorkouts({
          category: selectedCategory !== 'All' ? selectedCategory.toLowerCase() : undefined,
          difficulty: selectedDifficulty !== 'all' ? selectedDifficulty : undefined,
          equipment: selectedEquipment !== 'all' ? selectedEquipment : undefined,
          minDuration: durationBounds.minDuration,
          maxDuration: durationBounds.maxDuration,
          search: searchQuery.trim() || undefined,
          limit: pageLimit,
        }),
        workoutService.getPrograms({ featured: true }),
        workoutService.getSavedWorkouts(),
      ]);

      if (workoutsRes.status === 'fulfilled' && workoutsRes.value.success) {
        setWorkouts(workoutsRes.value.data);
        const total = workoutsRes.value.total || workoutsRes.value.data.length;
        setTotalWorkouts(total);
        if (isDefaultView) {
          setCache('explore_workouts_all', { data: workoutsRes.value.data, total });
        }
      } else {
        // Fallback filter
        const filtered = FALLBACK_WORKOUTS.filter((w) => {
          const matchCat =
            selectedCategory === 'All' ||
            w.category.toLowerCase() === selectedCategory.toLowerCase();
          const matchDiff =
            selectedDifficulty === 'all' ||
            w.difficulty.toLowerCase() === selectedDifficulty;
          const matchDur =
            (durationBounds.minDuration === undefined || w.durationMinutes >= durationBounds.minDuration) &&
            (durationBounds.maxDuration === undefined || w.durationMinutes <= durationBounds.maxDuration);
          const matchEquip =
            selectedEquipment === 'all' ||
            w.equipment.some((e) => e.toLowerCase().includes(selectedEquipment));
          const matchSearch =
            !searchQuery.trim() ||
            w.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            w.primaryMuscles.some((m) => m.toLowerCase().includes(searchQuery.toLowerCase()));
          return matchCat && matchDiff && matchDur && matchEquip && matchSearch;
        });
        setWorkouts((prev) => (prev.length > 0 && isDefaultView ? prev : filtered));
        setTotalWorkouts((prev) => (prev > 0 && isDefaultView ? prev : filtered.length));
      }

      if (programsRes.status === 'fulfilled' && programsRes.value.success && programsRes.value.data.length > 0) {
        setFeaturedProgram(programsRes.value.data[0]);
        setCache('explore_featured_program', programsRes.value.data[0]);
      }

      if (savedRes.status === 'fulfilled' && savedRes.value.success && Array.isArray(savedRes.value.data)) {
        const slugs = savedRes.value.data.map((w) => w.slug);
        setSavedSlugs(slugs);
        setCache('saved_workout_slugs', slugs);
      }
    } catch {
      // Quietly use fallback on network error
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [
    selectedCategory,
    selectedDifficulty,
    selectedEquipment,
    durationBounds.minDuration,
    durationBounds.maxDuration,
    searchQuery,
    pageLimit,
  ]);

  useEffect(() => {
    fetchWorkoutsAndPrograms();
  }, [fetchWorkoutsAndPrograms]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchWorkoutsAndPrograms();
  };

  const toggleSave = async (slug: string) => {
    const isSaved = savedSlugs.includes(slug);
    const nextSaved = isSaved ? savedSlugs.filter((s) => s !== slug) : [...savedSlugs, slug];
    hapticMedium();
    setSavedSlugs(nextSaved); // Optimistic update
    setCache('saved_workout_slugs', nextSaved);

    try {
      if (isSaved) {
        await workoutService.unsaveWorkout(slug);
      } else {
        await workoutService.saveWorkout(slug);
      }
    } catch {
      // Revert if API fails
      setSavedSlugs(savedSlugs);
      Alert.alert('Notice', 'Could not update saved status.');
    }
  };

  const capitalize = (str: string) => str.charAt(0).toUpperCase() + str.slice(1);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]} edges={['top']}>
      {/* Header (Figma #2333:736) */}
      <View style={styles.header}>
        <Text style={[styles.title, { color: themeColors.textHeading }]}>{t('exploreTitle')}</Text>

        {/* Search + Filter Bar (Figma #2333:748) */}
        <View style={styles.searchRow}>
          <View
            style={[
              styles.searchBar,
              {
                flex: 1,
                backgroundColor: themeColors.surfaceSecondary,
                borderColor: themeColors.border,
              },
            ]}
          >
            <SearchIcon size={18} color={themeColors.textMuted} style={styles.searchIcon} />
            <TextInput
              style={[styles.searchInput, { color: themeColors.textHeading }]}
              placeholder={t('searchWorkouts')}
              placeholderTextColor={themeColors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
            />
            {searchQuery ? (
              <TouchableOpacity
                onPress={() => setSearchQuery('')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <CloseIcon size={16} color={themeColors.textMuted} />
              </TouchableOpacity>
            ) : null}
          </View>

          <ScalePressable
            style={[
              styles.filterButton,
              {
                backgroundColor:
                  activeFilterCount > 0 ? themeColors.primarySoft : themeColors.surfaceSecondary,
                borderColor: activeFilterCount > 0 ? themeColors.primary : themeColors.border,
              },
            ]}
            pressedScale={0.93}
            haptic="select"
            onPress={() => setFilterModalVisible(true)}
          >
            <FilterIcon
              size={18}
              color={activeFilterCount > 0 ? '#FE2E31' : themeColors.textHeading}
            />
            {activeFilterCount > 0 ? (
              <View style={styles.filterBadge}>
                <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
              </View>
            ) : null}
          </ScalePressable>
        </View>
      </View>

      {/* Categories Horizontal Pills (Figma #2333:783) */}
      <View style={styles.categoryContainer}>
        <FlatList
          horizontal
          data={CATEGORIES}
          keyExtractor={(item: string) => item}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryList}
          renderItem={({ item }: { item: string }) => {
            const isSelected = selectedCategory === item;
            return (
              <ScalePressable
                style={[
                  styles.categoryChip,
                  { backgroundColor: isSelected ? themeColors.primary : themeColors.surfaceSecondary },
                ]}
                pressedScale={0.94}
                haptic="select"
                onPress={() => setSelectedCategory(item)}
              >
                <Text
                  style={[
                    styles.categoryText,
                    { color: isSelected ? '#FFFFFF' : themeColors.textSecondary },
                  ]}
                >
                  {item}
                </Text>
              </ScalePressable>
            );
          }}
        />
      </View>

      {/* Main Content Area */}
      <View style={styles.content}>
        {/* Featured Program Banner (Figma #2333:786 - 798) */}
        <FadeSlideIn delay={30} offset={10}>
        <ScalePressable
          style={styles.programBanner}
          pressedScale={0.98}
          haptic="light"
          onPress={() => {
            navigation.navigate('ProgramPreview', {
              programSlug: featuredProgram?.slug || 'core-starter',
              programTitle: featuredProgram?.title || 'Core Starter',
            });
          }}
        >
          <View style={styles.bannerTag}>
            <Text style={styles.bannerTagText}>PROGRAM · 4 WEEKS</Text>
          </View>
          <Text style={styles.bannerTitle}>
            {featuredProgram?.title || 'Core Starter'}
          </Text>
          <Text style={styles.bannerSubtitle}>
            {featuredProgram?.description ||
              'Build a strong base with 4 short workouts a week. Beginner friendly.'}
          </Text>

          <View style={styles.bannerButtonRow}>
            <View style={styles.viewProgramButton}>
              <Text style={styles.viewProgramButtonText}>View program</Text>
              <ArrowRightIcon size={14} color="#111111" style={{ marginLeft: 6 }} />
            </View>
          </View>
        </ScalePressable>
        </FadeSlideIn>

        {/* Section Header: Workouts for you (Figma #2333:801) */}
        <View style={styles.listHeaderRow}>
          <Text style={[styles.sectionHeader, { color: themeColors.textHeading }]}>
            {t('workoutsForYou')}
          </Text>
          {loading && !refreshing && workouts.length > 0 && (
            <ActivityIndicator size="small" color={themeColors.primary} />
          )}
        </View>

        {/* Workouts List */}
        {loading && workouts.length === 0 ? (
          <SkeletonCardList count={4} />
        ) : (
        <FlatList
          data={workouts}
          keyExtractor={(item: IWorkout) => item.slug}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.workoutsList}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={themeColors.primary} />
          }
          ListFooterComponent={
            workouts.length < totalWorkouts ? (
              <TouchableOpacity
                style={[
                  styles.loadMoreBtn,
                  { backgroundColor: themeColors.surface, borderColor: themeColors.border },
                ]}
                onPress={() => setPageLimit((n) => n + 20)}
                activeOpacity={0.8}
              >
                <Text style={styles.loadMoreText}>Load more workouts</Text>
              </TouchableOpacity>
            ) : undefined
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <SearchIcon size={36} color={themeColors.textMuted} style={{ marginBottom: 10 }} />
              <Text style={[styles.emptyText, { color: themeColors.textMuted }]}>
                No workouts match your filters
              </Text>
              {activeFilterCount > 0 ? (
                <TouchableOpacity
                  onPress={() => {
                    setSelectedDifficulty('all');
                    setSelectedDuration('all');
                    setSelectedEquipment('all');
                  }}
                  style={{ marginTop: 10 }}
                >
                  <Text style={{ color: '#FE2E31', fontWeight: '700', fontSize: 14 }}>
                    Clear filters
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          }
          renderItem={({ item }: { item: IWorkout }) => {
            const isSaved = savedSlugs.includes(item.slug);

            return (
              <ScalePressable
                style={[
                  styles.workoutCard,
                  { backgroundColor: themeColors.surface, borderColor: themeColors.border },
                ]}
                pressedScale={0.98}
                haptic="light"
                onPress={() =>
                  navigation.navigate('WorkoutPreview', {
                    workoutSlug: item.slug,
                    workoutTitle: item.title,
                  })
                }
              >
                <View style={[styles.cardThumbnail, { backgroundColor: themeColors.primarySoft }]}>
                  <FlameIcon size={24} />
                </View>

                <View style={styles.cardContent}>
                  <Text style={[styles.workoutTitle, { color: themeColors.textHeading }]} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={[styles.workoutMeta, { color: themeColors.textSecondary }]}>
                    {item.durationMinutes} min · {capitalize(item.difficulty)}
                  </Text>
                  <View style={styles.calorieRow}>
                    <FlameIcon size={12} style={{ marginRight: 4 }} />
                    <Text style={styles.calorieText}>{item.estimatedCalories} kcal</Text>
                  </View>
                </View>

                {/* Bookmark Toggle Action */}
                <TouchableOpacity
                  style={styles.bookmarkButton}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  activeOpacity={0.7}
                  onPress={(e) => {
                    e.stopPropagation?.();
                    toggleSave(item.slug);
                  }}
                >
                  <BookmarkIcon
                    size={22}
                    color={isSaved ? '#FE2E31' : themeColors.textMuted}
                    filled={isSaved}
                  />
                </TouchableOpacity>
              </ScalePressable>
            );
          }}
        />
        )}
      </View>

      {/* Filter Bottom Sheet Modal (Level, Duration, Equipment) */}
      <Modal
        visible={filterModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: themeColors.overlay }]}>
          <View style={[styles.filterModalCard, { backgroundColor: themeColors.surface }]}>
            <View style={styles.filterModalHeader}>
              <Text style={[styles.filterModalTitle, { color: themeColors.textHeading }]}>
                Filter workouts
              </Text>
              <TouchableOpacity onPress={() => setFilterModalVisible(false)}>
                <CloseIcon size={20} color={themeColors.textHeading} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={[styles.filterGroupLabel, { color: themeColors.textMuted }]}>LEVEL</Text>
              <View style={styles.filterChipsWrap}>
                {(
                  [
                    { id: 'all', label: 'Any' },
                    { id: 'beginner', label: 'Beginner' },
                    { id: 'intermediate', label: 'Intermediate' },
                    { id: 'advanced', label: 'Advanced' },
                  ] as const
                ).map((opt) => {
                  const active = selectedDifficulty === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor: active
                            ? themeColors.primarySoft
                            : themeColors.surfaceSecondary,
                          borderColor: active ? '#FE2E31' : themeColors.border,
                        },
                      ]}
                      onPress={() => setSelectedDifficulty(opt.id)}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          { color: active ? '#FE2E31' : themeColors.textHeading },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.filterGroupLabel, { color: themeColors.textMuted }]}>
                DURATION
              </Text>
              <View style={styles.filterChipsWrap}>
                {(
                  [
                    { id: 'all', label: 'Any length' },
                    { id: 'short', label: '≤ 20 min' },
                    { id: 'medium', label: '21–35 min' },
                    { id: 'long', label: '36+ min' },
                  ] as const
                ).map((opt) => {
                  const active = selectedDuration === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor: active
                            ? themeColors.primarySoft
                            : themeColors.surfaceSecondary,
                          borderColor: active ? '#FE2E31' : themeColors.border,
                        },
                      ]}
                      onPress={() => setSelectedDuration(opt.id)}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          { color: active ? '#FE2E31' : themeColors.textHeading },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.filterGroupLabel, { color: themeColors.textMuted }]}>
                EQUIPMENT
              </Text>
              <View style={styles.filterChipsWrap}>
                {(
                  [
                    { id: 'all', label: 'Any equipment' },
                    { id: 'bodyweight', label: 'Bodyweight' },
                    { id: 'mat', label: 'Mat' },
                    { id: 'dumbbells', label: 'Dumbbells' },
                    { id: 'barbell', label: 'Barbell' },
                  ] as const
                ).map((opt) => {
                  const active = selectedEquipment === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor: active
                            ? themeColors.primarySoft
                            : themeColors.surfaceSecondary,
                          borderColor: active ? '#FE2E31' : themeColors.border,
                        },
                      ]}
                      onPress={() => setSelectedEquipment(opt.id)}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          { color: active ? '#FE2E31' : themeColors.textHeading },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.filterModalFooter}>
              <TouchableOpacity
                style={[styles.clearFilterBtn, { borderColor: themeColors.border }]}
                onPress={() => {
                  setSelectedDifficulty('all');
                  setSelectedDuration('all');
                  setSelectedEquipment('all');
                }}
              >
                <Text style={[styles.clearFilterBtnText, { color: themeColors.textHeading }]}>
                  Reset
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.applyFilterBtn}
                onPress={() => setFilterModalVisible(false)}
              >
                <Text style={styles.applyFilterBtnText}>Apply filters</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    paddingBottom: 10,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#111111',
    marginBottom: 14,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F7F7F7',
    borderWidth: 1,
    borderColor: '#ECECEC',
    borderRadius: 16,
    paddingHorizontal: 14,
    height: 48,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#111111',
  },
  categoryContainer: {
    paddingVertical: 10,
  },
  categoryList: {
    paddingHorizontal: 20,
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F5F5F5',
  },
  categoryChipSelected: {
    backgroundColor: '#FE2E31',
  },
  categoryText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666666',
  },
  categoryTextSelected: {
    color: '#FFFFFF',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  programBanner: {
    backgroundColor: '#1A1A1A',
    borderRadius: 22,
    padding: 20,
    marginVertical: 12,
  },
  bannerTag: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginBottom: 10,
  },
  bannerTagText: {
    color: '#FFD700',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  bannerTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 6,
  },
  bannerSubtitle: {
    color: '#CCCCCC',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 16,
  },
  bannerButtonRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewProgramButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  viewProgramButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111111',
  },
  listHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    marginBottom: 12,
  },
  sectionHeader: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111111',
  },
  workoutsList: {
    paddingBottom: 28,
    gap: 12,
  },
  workoutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBFB',
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#F5ECEC',
  },
  cardThumbnail: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: '#FFF5F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  cardContent: {
    flex: 1,
  },
  workoutTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111111',
    marginBottom: 4,
  },
  workoutMeta: {
    fontSize: 13,
    color: '#666666',
    marginBottom: 4,
  },
  calorieRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  calorieText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FE2E31',
  },
  bookmarkButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 14,
    color: '#999999',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  filterButton: {
    width: 48,
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  filterBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FE2E31',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  filterBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  loadMoreBtn: {
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    marginTop: 6,
  },
  loadMoreText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FE2E31',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  filterModalCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '78%',
  },
  filterModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  filterModalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  filterGroupLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginTop: 14,
    marginBottom: 8,
  },
  filterChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  filterModalFooter: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 22,
  },
  clearFilterBtn: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearFilterBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  applyFilterBtn: {
    flex: 2,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#FE2E31',
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyFilterBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
