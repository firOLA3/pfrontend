import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SectionList,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../types/navigation.types';
import { workoutService, ISessionRecord } from '../../services/workout.service';
import { useAppPreferences } from '../../context/PreferencesContext';
import { BackButton } from '../../components/common/BackButton';
import { SkeletonCardList } from '../../components/common/Motion';
import { hapticSelect } from '../../utils/haptics.util';
import { getMemoryCache, getPersistentCache, setCache } from '../../utils/cache.util';
import { colors } from '../../theme';
import {
  CloseIcon,
  FlameIcon,
  ProgressTabIcon,
  ArrowRightIcon,
} from '../../components/icons';

type Props = NativeStackScreenProps<RootStackParamList, 'WorkoutHistory'>;

interface MonthSection {
  title: string;
  data: ISessionRecord[];
}

type StatusFilter = 'all' | 'completed' | 'abandoned';

export const WorkoutHistoryScreen: React.FC<Props> = ({ navigation }) => {
  const { themeColors, t } = useAppPreferences();
  const initialHistory = getMemoryCache<{ data: ISessionRecord[]; total: number }>('workout_history_list');
  const [allSessions, setAllSessions] = useState<ISessionRecord[]>(() => initialHistory?.data ?? []);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedSession, setSelectedSession] = useState<ISessionRecord | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [loading, setLoading] = useState<boolean>(!initialHistory);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [totalCount, setTotalCount] = useState<number>(initialHistory?.total ?? 0);

  useEffect(() => {
    let active = true;
    getPersistentCache<{ data: ISessionRecord[]; total: number }>('workout_history_list').then((cached) => {
      if (active && cached) {
        setAllSessions((prev) => (prev.length > 0 ? prev : cached.data));
        setTotalCount((prev) => (prev > 0 ? prev : cached.total));
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const buildSections = (list: ISessionRecord[]): MonthSection[] => {
    const groupMap: { [key: string]: ISessionRecord[] } = {};
    for (const session of list) {
      const date = new Date(session.completedAt || Date.now());
      const monthYear = date.toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      });
      if (!groupMap[monthYear]) groupMap[monthYear] = [];
      groupMap[monthYear].push(session);
    }
    return Object.keys(groupMap).map((monthYear) => ({
      title: monthYear,
      data: groupMap[monthYear],
    }));
  };

  const fetchHistory = useCallback(async () => {
    try {
      if (!getMemoryCache('workout_history_list')) {
        setLoading(true);
      }
      const res = await workoutService.getSessions(1, 50);
      if (res.success && Array.isArray(res.data)) {
        const total = res.total || res.data.length;
        setAllSessions(res.data);
        setTotalCount(total);
        setCache('workout_history_list', { data: res.data, total });
      }
    } catch {
      // Quiet fallback
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const filteredSessions = allSessions.filter((s) =>
    statusFilter === 'all' ? true : s.status === statusFilter
  );
  const sections = buildSections(filteredSessions);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchHistory();
  };

  const formatSessionDate = (dateString?: string, durationSeconds: number = 0) => {
    const date = new Date(dateString || Date.now());
    const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
    const dayNum = date.getDate();
    const monthShort = date.toLocaleDateString('en-US', { month: 'short' });
    const mins = Math.max(1, Math.round(durationSeconds / 60));

    return `${dayName} ${dayNum} ${monthShort} · ${mins} min`;
  };

  const handleSessionPress = (session: ISessionRecord) => {
    setSelectedSession(session);
    setNoteInput(session.notes || '');
  };

  const handleSaveNotes = async () => {
    if (!selectedSession?._id) return;
    try {
      setSavingNote(true);
      const res = await workoutService.updateSessionNotes(selectedSession._id, noteInput);
      if (res.success && res.data) {
        setAllSessions((prev) =>
          prev.map((s) => (s._id === res.data._id ? { ...s, notes: res.data.notes } : s))
        );
        setSelectedSession((prev) => (prev ? { ...prev, notes: res.data.notes } : prev));
        Alert.alert('Saved', 'Workout note updated.');
      }
    } catch (err: any) {
      Alert.alert('Save Failed', err?.message || 'Could not save workout note right now.');
    } finally {
      setSavingNote(false);
    }
  };

  const renderSectionHeader = ({ section: { title } }: { section: MonthSection }) => (
    <View style={[styles.sectionHeader, { backgroundColor: themeColors.background }]}>
      <Text style={[styles.sectionHeaderText, { color: themeColors.textHeading }]}>{title}</Text>
    </View>
  );

  const renderSessionItem = ({ item }: { item: ISessionRecord }) => (
    <TouchableOpacity
      style={[
        styles.card,
        { backgroundColor: themeColors.surface, borderColor: themeColors.border },
      ]}
      activeOpacity={0.85}
      onPress={() => handleSessionPress(item)}
    >
      <View style={[styles.cardThumbnail, { backgroundColor: themeColors.primarySoft }]}>
        <FlameIcon size={22} />
      </View>

      <View style={styles.cardContent}>
        <Text style={[styles.workoutTitle, { color: themeColors.textHeading }]} numberOfLines={1}>
          {item.workoutTitle}
        </Text>
        <Text style={[styles.workoutSubtitle, { color: themeColors.textSecondary }]}>
          {formatSessionDate(item.completedAt, item.durationSeconds)}
        </Text>
      </View>

      <View style={[styles.calorieBadge, { backgroundColor: themeColors.primarySoft }]}>
        <Text style={styles.calorieText}>{item.caloriesBurned} kcal</Text>
      </View>
    </TouchableOpacity>
  );

  const renderEmptyState = () => (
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
      <TouchableOpacity
        style={styles.emptyCtaButton}
        activeOpacity={0.88}
        onPress={() => navigation.navigate('Main')}
      >
        <Text style={styles.emptyCtaText}>Start your first workout</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: themeColors.background }]}
      edges={['top', 'bottom']}
    >
      {/* Header (Figma #2353:1810) */}
      <View style={[styles.header, { borderBottomColor: themeColors.border }]}>
        <BackButton />

        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: themeColors.textHeading }]}>
            {t('workoutHistoryTitle')}
          </Text>
          {totalCount > 0 ? (
            <Text style={[styles.headerSubtitle, { color: themeColors.textSecondary }]}>
              {totalCount} {totalCount === 1 ? 'workout' : 'workouts'} logged
            </Text>
          ) : null}
        </View>

        <View style={{ width: 38 }} />
      </View>

      {/* Filter Pills Row (All / Completed / Ended Early) */}
      <View style={styles.filterRow}>
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'completed', label: 'Completed' },
            { id: 'abandoned', label: 'Ended early' },
          ] as Array<{ id: StatusFilter; label: string }>
        ).map((pill) => {
          const active = statusFilter === pill.id;
          return (
            <TouchableOpacity
              key={pill.id}
              style={[
                styles.filterPill,
                {
                  backgroundColor: active ? '#FE2E31' : themeColors.surfaceSecondary,
                },
              ]}
              onPress={() => {
                hapticSelect();
                setStatusFilter(pill.id);
              }}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.filterPillText,
                  { color: active ? '#FFFFFF' : themeColors.textSecondary },
                ]}
              >
                {pill.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading && !refreshing ? (
        <View style={{ paddingTop: 12 }}>
          <SkeletonCardList count={4} />
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.clientSessionId || item._id}
          renderItem={renderSessionItem}
          renderSectionHeader={renderSectionHeader}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={themeColors.primary}
            />
          }
          ListEmptyComponent={renderEmptyState}
          stickySectionHeadersEnabled={false}
        />
      )}

      {/* Session Detail & Notes Modal (Phase 1.9) */}
      <Modal
        visible={Boolean(selectedSession)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedSession(null)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: themeColors.overlay }]}>
          <View style={[styles.detailCard, { backgroundColor: themeColors.surface }]}>
            <View style={styles.detailHeader}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={[styles.detailTitle, { color: themeColors.textHeading }]} numberOfLines={2}>
                  {selectedSession?.workoutTitle}
                </Text>
                <Text style={[styles.detailMeta, { color: themeColors.textMuted }]}>
                  {formatSessionDate(selectedSession?.completedAt, selectedSession?.durationSeconds || 0)}
                  {selectedSession?.feedback ? ` · ${selectedSession.feedback.replace('_', ' ')}` : ''}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedSession(null)}>
                <CloseIcon size={20} color={themeColors.textHeading} />
              </TouchableOpacity>
            </View>

            <View style={styles.detailMetricsRow}>
              <View
                style={[
                  styles.detailMetricBox,
                  { backgroundColor: themeColors.surfaceSecondary, borderColor: themeColors.border },
                ]}
              >
                <Text style={[styles.detailMetricVal, { color: themeColors.textHeading }]}>
                  {Math.max(1, Math.round((selectedSession?.durationSeconds || 0) / 60))} min
                </Text>
                <Text style={[styles.detailMetricLbl, { color: themeColors.textMuted }]}>Duration</Text>
              </View>
              <View
                style={[
                  styles.detailMetricBox,
                  { backgroundColor: themeColors.surfaceSecondary, borderColor: themeColors.border },
                ]}
              >
                <Text style={[styles.detailMetricVal, { color: '#FE2E31' }]}>
                  {selectedSession?.caloriesBurned || 0} kcal
                </Text>
                <Text style={[styles.detailMetricLbl, { color: themeColors.textMuted }]}>Burned</Text>
              </View>
              <View
                style={[
                  styles.detailMetricBox,
                  { backgroundColor: themeColors.surfaceSecondary, borderColor: themeColors.border },
                ]}
              >
                <Text style={[styles.detailMetricVal, { color: themeColors.textHeading }]}>
                  {selectedSession?.exercisesCompleted || 0}/{selectedSession?.totalExercises || 0}
                </Text>
                <Text style={[styles.detailMetricLbl, { color: themeColors.textMuted }]}>Exercises</Text>
              </View>
            </View>

            <Text style={[styles.notesHeading, { color: themeColors.textHeading }]}>Add a note</Text>
            <TextInput
              style={[
                styles.noteInput,
                {
                  backgroundColor: themeColors.background,
                  borderColor: themeColors.border,
                  color: themeColors.textHeading,
                },
              ]}
              placeholder="How did the session feel? Log weights, reps, or energy..."
              placeholderTextColor={themeColors.textMuted}
              value={noteInput}
              onChangeText={setNoteInput}
              multiline
              maxLength={500}
              textAlignVertical="top"
            />

            <View style={styles.detailActionsRow}>
              <TouchableOpacity
                style={[styles.saveNoteBtn, { borderColor: themeColors.border }]}
                onPress={handleSaveNotes}
                disabled={savingNote}
              >
                {savingNote ? (
                  <ActivityIndicator size="small" color="#FE2E31" />
                ) : (
                  <Text style={[styles.saveNoteText, { color: themeColors.textHeading }]}>
                    Save note
                  </Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.repeatBtn}
                onPress={() => {
                  const target = selectedSession;
                  setSelectedSession(null);
                  if (target) {
                    navigation.navigate('WorkoutPreview', {
                      workoutSlug: target.workoutSlug,
                      workoutTitle: target.workoutTitle,
                    });
                  }
                }}
              >
                <Text style={styles.repeatBtnText}>Repeat workout</Text>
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111111',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#666666',
    marginTop: 2,
  },
  loaderCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 40,
  },
  sectionHeader: {
    paddingTop: 20,
    paddingBottom: 10,
    backgroundColor: '#FFFFFF',
  },
  sectionHeaderText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111111',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBFB',
    borderWidth: 1,
    borderColor: '#F5ECEC',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
  },
  cardThumbnail: {
    width: 48,
    height: 48,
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
  workoutSubtitle: {
    fontSize: 13,
    color: '#666666',
  },
  calorieBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#FFF0F0',
  },
  calorieText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FE2E31',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 24,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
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
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 4,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
  },
  filterPillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  detailCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  detailTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  detailMeta: {
    fontSize: 13,
  },
  detailMetricsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 18,
  },
  detailMetricBox: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
  },
  detailMetricVal: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 2,
  },
  detailMetricLbl: {
    fontSize: 11,
  },
  notesHeading: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
  },
  noteInput: {
    minHeight: 88,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    fontSize: 14,
    marginBottom: 16,
  },
  detailActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  saveNoteBtn: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveNoteText: {
    fontSize: 14,
    fontWeight: '600',
  },
  repeatBtn: {
    flex: 1.4,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#FE2E31',
    alignItems: 'center',
    justifyContent: 'center',
  },
  repeatBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
