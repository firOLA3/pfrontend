import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Image,
  Alert,
  AppState,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useKeepAwake } from 'expo-keep-awake';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { RootStackParamList } from '../../types/navigation.types';
import { useAuth } from '../../context/AuthContext';
import { useAppPreferences } from '../../context/PreferencesContext';
import { colors, spacing } from '../../theme';
import { apiRequest, API_BASE_URL } from '../../services/api';
import { workoutService } from '../../services/workout.service';
import { healthService } from '../../services/health.service';
import { hapticLight, hapticMedium, hapticSuccess } from '../../utils/haptics.util';
import {
  calculateCaloriesForSeconds,
  clampBackgroundElapsedSeconds,
  resolveUserWeightKg,
} from '../../utils/workoutMetrics.util';
import { PauseIcon, CloseIcon, CheckIcon, FlameIcon, TrophyMenuIcon } from '../../components/icons';
import { ExerciseMediaViewer } from '../../components/exercise/ExerciseMediaViewer';

type Props = NativeStackScreenProps<RootStackParamList, 'WorkoutPlayer'>;

type PlayerState = 'get_ready' | 'exercise' | 'rest' | 'complete';

interface ExerciseStep {
  name: string;
  slug: string;
  targetMuscles: string;
  type: 'timed' | 'counted';
  durationSeconds?: number;
  reps?: number;
  sets?: number;
  restSeconds?: number;
  met: number;
  mediaUrl?: string;
  animationUrl?: string;
  videoUrl?: string;
  startImageUrl?: string;
  peakImageUrl?: string;
  instructions?: string[];
}

const SAMPLE_STEPS: ExerciseStep[] = [
  {
    name: 'Front Squat',
    slug: 'front-squat',
    targetMuscles: 'Quadriceps, Glutes',
    type: 'counted',
    sets: 3,
    reps: 10,
    met: 6.0,
    videoUrl: '/static/exercises/exports/front-squat.mp4',
    animationUrl: '/static/exercises/animations/front-squat.webp',
    mediaUrl: '/static/exercises/classic/front-squat-main.webp',
    startImageUrl: '/static/exercises/classic/front-squat-start.webp',
    peakImageUrl: '/static/exercises/classic/front-squat-peak.webp',
  },
  {
    name: 'Bent-Over Dumbbell Row',
    slug: 'bent-over-db-row',
    targetMuscles: 'Upper Back, Lats',
    type: 'counted',
    sets: 3,
    reps: 12,
    met: 5.5,
    videoUrl: '/static/exercises/exports/bent-over-db-row.mp4',
    animationUrl: '/static/exercises/animations/bent-over-db-row.webp',
    mediaUrl: '/static/exercises/classic/bent-over-db-row-main.webp',
    startImageUrl: '/static/exercises/classic/bent-over-db-row-start.webp',
    peakImageUrl: '/static/exercises/classic/bent-over-db-row-peak.webp',
  },
  {
    name: 'Mountain Climbers',
    slug: 'mountain-climbers',
    targetMuscles: 'Core, Cardio',
    type: 'timed',
    durationSeconds: 30,
    met: 8.0,
    videoUrl: '/static/exercises/exports/mountain-climbers.mp4',
    animationUrl: '/static/exercises/animations/mountain-climbers.webp',
    mediaUrl: '/static/exercises/classic/mountain-climbers-main.webp',
    startImageUrl: '/static/exercises/classic/mountain-climbers-start.webp',
    peakImageUrl: '/static/exercises/classic/mountain-climbers-peak.webp',
  },
  {
    name: 'Cat Cow',
    slug: 'cat-cow',
    targetMuscles: 'Spine, Mobility',
    type: 'timed',
    durationSeconds: 40,
    met: 3.5,
    videoUrl: '/static/exercises/exports/cat-cow.mp4',
    animationUrl: '/static/exercises/animations/cat-cow.webp',
    mediaUrl: '/static/exercises/classic/cat-cow-main.webp',
    startImageUrl: '/static/exercises/classic/cat-cow-start.webp',
    peakImageUrl: '/static/exercises/classic/cat-cow-peak.webp',
  },
  {
    name: 'Dumbbell Bicep Curl',
    slug: 'bicep-curl',
    targetMuscles: 'Biceps, Forearms',
    type: 'counted',
    sets: 3,
    reps: 12,
    met: 5.0,
    videoUrl: '/static/exercises/exports/bicep-curl.mp4',
    animationUrl: '/static/exercises/animations/bicep-curl.webp',
    mediaUrl: '/static/exercises/classic/bicep-curl-main.webp',
    startImageUrl: '/static/exercises/classic/bicep-curl-start.webp',
    peakImageUrl: '/static/exercises/classic/bicep-curl-peak.webp',
  },
];

export const WorkoutPlayerScreen: React.FC<Props> = ({ navigation, route }) => {
  useKeepAwake();
  const { user, updateUser } = useAuth();
  const { themeColors } = useAppPreferences();
  const { workoutTitle = 'Full Body Burn', workoutSlug } = route.params || {};

  const [steps, setSteps] = useState<ExerciseStep[]>(SAMPLE_STEPS);
  const [state, setState] = useState<PlayerState>('get_ready');
  const [getReadySeconds, setGetReadySeconds] = useState(3);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [exerciseSeconds, setExerciseSeconds] = useState(30);
  const [restSeconds, setRestSeconds] = useState(25);
  const [currentSet, setCurrentSet] = useState(1);

  // Stats tracking
  const [totalElapsedSeconds, setTotalElapsedSeconds] = useState(0);
  const [totalCaloriesBurned, setTotalCaloriesBurned] = useState(0);
  const [feedback, setFeedback] = useState<'too_easy' | 'just_right' | 'too_hard' | null>(null);
  const [newlyUnlockedBadges, setNewlyUnlockedBadges] = useState<
    Array<{ id: string; title: string; description: string; icon?: string }>
  >([]);

  // Modals
  const [pauseModalVisible, setPauseModalVisible] = useState(false);
  const [endEarlyModalVisible, setEndEarlyModalVisible] = useState(false);

  const sessionIdRef = useRef<string>(
    `session_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`
  );

  useEffect(() => {
    workoutService.syncOfflineSessions();
  }, []);

  // Load real workout (with offline cache fallback before SAMPLE_STEPS)
  useEffect(() => {
    const loadWorkoutData = async () => {
      if (!workoutSlug) return;
      let loadedWorkout = null;
      try {
        const res = await workoutService.getWorkoutBySlug(workoutSlug);
        if (res.success && res.data?.steps?.length > 0) {
          loadedWorkout = res.data;
          workoutService.cacheWorkoutOffline(res.data).catch(() => {});
        }
      } catch {
        loadedWorkout = await workoutService.getCachedWorkout(workoutSlug);
      }

      if (loadedWorkout?.steps?.length) {
        const loadedSteps: ExerciseStep[] = loadedWorkout.steps.map((s) => ({
          name: s.exerciseDetails?.name || s.exerciseName,
          slug: s.exerciseSlug,
          targetMuscles:
            s.exerciseDetails?.primaryMuscles?.join(', ') ||
            loadedWorkout?.primaryMuscles?.join(', ') ||
            'Target Muscles',
          type: s.stepType,
          durationSeconds: s.durationSeconds || 30,
          sets: s.sets || 3,
          reps: s.reps || 10,
          restSeconds: s.restSeconds || 30,
          met: s.exerciseDetails?.met || 6.0,
          mediaUrl: s.exerciseDetails?.mediaUrl,
          animationUrl: s.exerciseDetails?.animationUrl,
          videoUrl: s.exerciseDetails?.videoUrl,
          startImageUrl: s.exerciseDetails?.startImageUrl,
          peakImageUrl: s.exerciseDetails?.peakImageUrl,
          instructions: s.exerciseDetails?.instructions,
        }));
        setSteps(loadedSteps);
        if (loadedSteps[0]?.durationSeconds) {
          setExerciseSeconds(loadedSteps[0].durationSeconds);
        }
      }
    };
    loadWorkoutData();
  }, [workoutSlug]);

  const step = steps[currentStepIndex] || steps[0];
  const nextStep = steps[currentStepIndex + 1];

  const hasSavedWeight = Boolean(user?.onboarding?.weightKg);
  const userWeight = resolveUserWeightKg(user?.onboarding?.weightKg);

  const backgroundedAtRef = useRef<number | null>(null);
  const liveRef = useRef({
    state,
    pauseModalVisible,
    endEarlyModalVisible,
    step,
    userWeight,
    getReadySeconds,
    exerciseSeconds,
    restSeconds,
  });
  liveRef.current = {
    state,
    pauseModalVisible,
    endEarlyModalVisible,
    step,
    userWeight,
    getReadySeconds,
    exerciseSeconds,
    restSeconds,
  };

  const advanceHandlersRef = useRef({
    handleExerciseDone: () => {},
    startNextExercise: () => {},
  });

  // Reconcile wall-clock time if user locks phone or switches apps mid-workout
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      const live = liveRef.current;
      if (nextState === 'background' || nextState === 'inactive') {
        if (!live.pauseModalVisible && !live.endEarlyModalVisible && live.state !== 'complete') {
          backgroundedAtRef.current = Date.now();
        }
        return;
      }

      if (nextState === 'active' && backgroundedAtRef.current) {
        const elapsedBg = clampBackgroundElapsedSeconds(backgroundedAtRef.current);
        backgroundedAtRef.current = null;
        if (
          elapsedBg <= 0 ||
          live.pauseModalVisible ||
          live.endEarlyModalVisible ||
          live.state === 'complete'
        ) {
          return;
        }

        setTotalElapsedSeconds((prev) => prev + elapsedBg);

        if (live.state === 'get_ready') {
          const remaining = live.getReadySeconds - elapsedBg;
          if (remaining <= 0) {
            setState('exercise');
            setGetReadySeconds(3);
          } else {
            setGetReadySeconds(remaining);
          }
        } else if (live.state === 'exercise') {
          const activeBurnSec =
            live.step.type === 'timed' ? Math.min(elapsedBg, live.exerciseSeconds) : elapsedBg;
          setTotalCaloriesBurned(
            (prev) => prev + calculateCaloriesForSeconds(live.step.met, live.userWeight, activeBurnSec)
          );

          if (live.step.type === 'timed') {
            const rem = live.exerciseSeconds - elapsedBg;
            if (rem <= 0) {
              advanceHandlersRef.current.handleExerciseDone();
            } else {
              setExerciseSeconds(rem);
            }
          }
        } else if (live.state === 'rest') {
          const rem = live.restSeconds - elapsedBg;
          if (rem <= 0) {
            advanceHandlersRef.current.startNextExercise();
          } else {
            setRestSeconds(rem);
          }
        }
      }
    });

    return () => subscription.remove();
  }, []);

  // Main real-time clock ticker
  useEffect(() => {
    if (pauseModalVisible || endEarlyModalVisible || state === 'complete') return;

    const interval = setInterval(() => {
      setTotalElapsedSeconds((prev) => prev + 1);

      if (state === 'get_ready') {
        setGetReadySeconds((prev) => {
          if (prev <= 1) {
            setState('exercise');
            return 3;
          }
          return prev - 1;
        });
      } else if (state === 'exercise') {
        const burnPerSec = calculateCaloriesForSeconds(step.met, userWeight, 1);
        setTotalCaloriesBurned((prev) => prev + burnPerSec);

        if (step.type === 'timed') {
          setExerciseSeconds((prev) => {
            if (prev <= 1) {
              handleExerciseDone();
              return step.durationSeconds || 30;
            }
            return prev - 1;
          });
        }
      } else if (state === 'rest') {
        setRestSeconds((prev) => {
          if (prev <= 1) {
            startNextExercise();
            return step.restSeconds || 25;
          }
          return prev - 1;
        });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [state, pauseModalVisible, endEarlyModalVisible, currentStepIndex, currentSet, step, userWeight]);

  const handleExerciseDone = () => {
    hapticMedium();
    if (step.type === 'counted' && currentSet < (step.sets || 3)) {
      setCurrentSet((s) => s + 1);
      setState('rest');
      setRestSeconds(step.restSeconds || 20);
    } else {
      if (currentStepIndex + 1 < steps.length) {
        setState('rest');
        setRestSeconds(step.restSeconds || 25);
      } else {
        finishWorkout();
      }
    }
  };

  const startNextExercise = () => {
    hapticLight();
    if (currentStepIndex + 1 < steps.length) {
      const nextIdx = currentStepIndex + 1;
      setCurrentStepIndex(nextIdx);
      setCurrentSet(1);
      setExerciseSeconds(steps[nextIdx].durationSeconds || 30);
      setState('exercise');
    } else {
      finishWorkout();
    }
  };

  advanceHandlersRef.current = {
    handleExerciseDone,
    startNextExercise,
  };

  const finishWorkout = async (isEarly = false) => {
    if (isEarly) {
      setEndEarlyModalVisible(false);
    } else {
      hapticSuccess();
    }
    setState('complete');

    const sessionRecord = {
      clientSessionId: sessionIdRef.current,
      workoutSlug: route.params.workoutSlug || 'workout',
      workoutTitle,
      durationSeconds: totalElapsedSeconds,
      caloriesBurned: Math.round(totalCaloriesBurned),
      exercisesCompleted: currentStepIndex + 1,
      totalExercises: steps.length,
      feedback: feedback || undefined,
      status: (isEarly ? 'abandoned' : 'completed') as 'completed' | 'abandoned',
      completedAt: new Date().toISOString(),
    };

    try {
      if (
        Platform.OS === 'android' &&
        user?.devices?.googleFit &&
        user?.devices?.writeWorkouts &&
        totalElapsedSeconds > 0
      ) {
        healthService
          .writeWorkoutSession({
            clientRecordId: sessionIdRef.current,
            title: workoutTitle,
            durationSeconds: totalElapsedSeconds,
            caloriesBurned: Math.round(totalCaloriesBurned),
            completedAtIso: sessionRecord.completedAt,
          })
          .catch(() => {});
      }

      // 1. Live server synchronization
      const res = await workoutService.saveSession(sessionRecord);
      if (res.success && res.stats) {
        updateUser({
          stats: res.stats,
          points: res.points,
          level: res.level,
        });
        if (res.newlyUnlockedBadges && res.newlyUnlockedBadges.length > 0) {
          setNewlyUnlockedBadges(res.newlyUnlockedBadges);
        }
      }
    } catch {
      // 2. Offline queue backup for automatic sync when network restores
      try {
        const existing = await AsyncStorage.getItem('@pulsefit_offline_sessions');
        const list = existing ? JSON.parse(existing) : [];
        list.push(sessionRecord);
        await AsyncStorage.setItem('@pulsefit_offline_sessions', JSON.stringify(list));
      } catch {}

      // Optimistic in-memory update
      if (user) {
        updateUser({
          stats: {
            totalWorkouts: (user.stats?.totalWorkouts || 0) + 1,
            totalCalories: (user.stats?.totalCalories || 0) + Math.round(totalCaloriesBurned),
            totalMinutes: (user.stats?.totalMinutes || 0) + Math.round(totalElapsedSeconds / 60),
          },
        });
      }
    }
  };

  const handleFeedbackSelect = async (fId: 'too_easy' | 'just_right' | 'too_hard') => {
    setFeedback(fId);
    try {
      const res = await workoutService.saveSession({
        clientSessionId: sessionIdRef.current,
        workoutSlug: route.params.workoutSlug || 'workout',
        workoutTitle,
        durationSeconds: totalElapsedSeconds,
        caloriesBurned: Math.round(totalCaloriesBurned),
        exercisesCompleted: currentStepIndex + 1,
        totalExercises: steps.length,
        feedback: fId,
        status: 'completed',
        completedAt: new Date().toISOString(),
      });
      if (res.newlyUnlockedBadges && res.newlyUnlockedBadges.length > 0) {
        setNewlyUnlockedBadges(res.newlyUnlockedBadges);
      }
    } catch {}
  };

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainder = secs % 60;
    return `${mins}:${remainder < 10 ? '0' : ''}${remainder}`;
  };

  // 1. GET READY STATE (Figma #2341:847)
  if (state === 'get_ready') {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
        <View style={styles.centerContent}>
          <Text style={styles.getReadyLabel}>Get Ready</Text>
          <Text style={[styles.workoutSubtitle, { color: themeColors.textSecondary }]}>
            {workoutTitle} starts in
          </Text>
          <View style={[styles.countdownCircle, { backgroundColor: themeColors.primarySoft }]}>
            <Text style={styles.countdownNumber}>{getReadySeconds}</Text>
          </View>
          <Text style={[styles.firstExerciseText, { color: themeColors.textPrimary }]}>
            Up first: {step.name}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // 2. WORKOUT COMPLETE STATE (Figma #2342:1147)
  if (state === 'complete') {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
        <View style={styles.completeContent}>
          <View style={{ marginBottom: 16 }}>
            <FlameIcon size={56} />
          </View>
          <Text style={[styles.completeTitle, { color: themeColors.textHeading }]}>
            Workout complete!
          </Text>
          <Text style={[styles.completeSubtitle, { color: themeColors.textSecondary }]}>
            {workoutTitle}
          </Text>

          <View
            style={[
              styles.summaryCard,
              { backgroundColor: themeColors.surface, borderColor: themeColors.border },
            ]}
          >
            <View style={styles.summaryRow}>
              <View style={styles.summaryItem}>
                <Text style={[styles.summaryValue, { color: themeColors.textHeading }]}>
                  {formatTime(totalElapsedSeconds)}
                </Text>
                <Text style={[styles.summaryLabel, { color: themeColors.textMuted }]}>Total Time</Text>
              </View>
              <View style={[styles.summaryDivider, { backgroundColor: themeColors.border }]} />
              <View style={styles.summaryItem}>
                <Text style={[styles.summaryValue, { color: themeColors.textHeading }]}>
                  {Math.round(totalCaloriesBurned)}
                </Text>
                <Text style={[styles.summaryLabel, { color: themeColors.textMuted }]}>
                  {hasSavedWeight ? 'Calories (kcal)' : 'Est. kcal (70kg)'}
                </Text>
              </View>
              <View style={[styles.summaryDivider, { backgroundColor: themeColors.border }]} />
              <View style={styles.summaryItem}>
                <Text style={[styles.summaryValue, { color: themeColors.textHeading }]}>
                  {currentStepIndex + 1}
                </Text>
                <Text style={[styles.summaryLabel, { color: themeColors.textMuted }]}>Exercises</Text>
              </View>
            </View>
          </View>

          {/* Badge Celebration Card (Phase 2.2) */}
          {newlyUnlockedBadges.length > 0 && (
            <View style={styles.badgeCelebrationContainer}>
              {newlyUnlockedBadges.map((badge) => (
                <View
                  key={badge.id}
                  style={[
                    styles.badgeCelebrationCard,
                    { backgroundColor: themeColors.primarySoft, borderColor: themeColors.primaryBorder },
                  ]}
                >
                  <View
                    style={[
                      styles.badgeCelebrationIconCircle,
                      { backgroundColor: themeColors.surface },
                    ]}
                  >
                    <TrophyMenuIcon size={26} color="#FE2E31" />
                  </View>
                  <View style={styles.badgeCelebrationTextCol}>
                    <Text style={styles.badgeCelebrationTag}>🏆 NEW BADGE UNLOCKED!</Text>
                    <Text style={[styles.badgeCelebrationTitle, { color: themeColors.textHeading }]}>
                      {badge.title}
                    </Text>
                    <Text style={[styles.badgeCelebrationDesc, { color: themeColors.textSecondary }]}>
                      {badge.description}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* Points & Level Gain Pill (Phase 2.1) */}
          <View
            style={[
              styles.pointsEarnedPill,
              { backgroundColor: themeColors.primarySoft, borderColor: themeColors.primaryBorder },
            ]}
          >
            <FlameIcon size={16} color="#FE2E31" />
            <Text style={styles.pointsEarnedText}>
              +{50 + (user?.stats?.streakDays || 1) * 10} XP Earned · Level {user?.level || 1}
            </Text>
          </View>

          {/* Feedback Section (too easy / just right / too hard) */}
          <Text style={[styles.feedbackTitle, { color: themeColors.textHeading }]}>
            How was the workout?
          </Text>
          <View style={styles.feedbackRow}>
            {[
              { id: 'too_easy', label: 'Too Easy', emoji: '😌' },
              { id: 'just_right', label: 'Just Right', emoji: '👌' },
              { id: 'too_hard', label: 'Too Hard', emoji: '🥵' },
            ].map((f) => (
              <TouchableOpacity
                key={f.id}
                style={[
                  styles.feedbackBtn,
                  { backgroundColor: themeColors.surface, borderColor: themeColors.border },
                  feedback === f.id && {
                    backgroundColor: themeColors.primarySoft,
                    borderColor: themeColors.primary,
                  },
                ]}
                onPress={() => handleFeedbackSelect(f.id as any)}
              >
                <Text style={styles.feedbackEmoji}>{f.emoji}</Text>
                <Text
                  style={[
                    styles.feedbackLabel,
                    { color: themeColors.textHeading },
                    feedback === f.id && styles.feedbackLabelSelected,
                  ]}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            style={styles.doneButton}
            activeOpacity={0.85}
            onPress={() => {
              if (navigation.canGoBack()) {
                navigation.goBack();
              } else {
                navigation.navigate('Main');
              }
            }}
          >
            <Text style={styles.doneButtonText}>Finish & Save</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // 3. REST STATE (Figma #2342:995)
  if (state === 'rest') {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={() => setPauseModalVisible(true)}
            style={[styles.topIconBtn, { backgroundColor: themeColors.surfaceSecondary }]}
          >
            <PauseIcon size={20} color={themeColors.textPrimary} />
          </TouchableOpacity>
          <Text style={[styles.topBarTitle, { color: themeColors.textHeading }]}>Rest Time</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.restCenter}>
          <Text style={[styles.restLabel, { color: themeColors.textSecondary }]}>Rest</Text>
          <Text style={[styles.restCountdown, { color: themeColors.textPrimary }]}>
            {formatTime(restSeconds)}
          </Text>

          <View style={styles.restButtonsRow}>
            <TouchableOpacity
              style={[
                styles.plusTimeBtn,
                { backgroundColor: themeColors.surfaceSecondary, borderColor: themeColors.border },
              ]}
              onPress={() => setRestSeconds((s) => s + 15)}
            >
              <Text style={[styles.plusTimeText, { color: themeColors.textHeading }]}>+15 s</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.skipRestBtn} onPress={startNextExercise}>
              <Text style={styles.skipRestText}>Skip Rest</Text>
            </TouchableOpacity>
          </View>
        </View>

        {nextStep && (
          <View
            style={[
              styles.upNextCard,
              { backgroundColor: themeColors.surface, borderColor: themeColors.border },
            ]}
          >
            <Text style={[styles.upNextLabel, { color: themeColors.textMuted }]}>UP NEXT</Text>
            <Text style={[styles.upNextTitle, { color: themeColors.textHeading }]}>
              {nextStep.name}
            </Text>
            <Text style={[styles.upNextSubtitle, { color: themeColors.textSecondary }]}>
              {nextStep.targetMuscles}
            </Text>
          </View>
        )}
      </SafeAreaView>
    );
  }

  // 4. EXERCISE STATE (Figma #2342:894)
  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      {/* Top Header */}
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => setPauseModalVisible(true)}
          style={[styles.topIconBtn, { backgroundColor: themeColors.surfaceSecondary }]}
        >
          <PauseIcon size={20} color={themeColors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.topBarTitle, { color: themeColors.textHeading }]}>
          Exercise {currentStepIndex + 1} of {steps.length}
        </Text>
        <TouchableOpacity
          onPress={() => setEndEarlyModalVisible(true)}
          style={[styles.topIconBtn, { backgroundColor: themeColors.surfaceSecondary }]}
        >
          <CloseIcon size={20} color={themeColors.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* Exercise Video / Animation / Form Media */}
      <View style={styles.exerciseMediaBox}>
        <ExerciseMediaViewer
          videoUrl={step.videoUrl}
          animationUrl={step.animationUrl}
          posterUrl={step.mediaUrl}
          startImageUrl={step.startImageUrl}
          peakImageUrl={step.peakImageUrl}
          exerciseName={step.name}
          isPaused={pauseModalVisible || endEarlyModalVisible || state !== 'exercise'}
        />
      </View>

      {/* Exercise Info */}
      <View style={styles.exerciseDetails}>
        <Text style={[styles.exerciseName, { color: themeColors.textHeading }]}>{step.name}</Text>
        <Text style={[styles.exerciseMuscles, { color: themeColors.textSecondary }]}>
          {step.targetMuscles}
        </Text>

        {step.type === 'timed' ? (
          <View style={styles.timerBlock}>
            <Text style={[styles.timerDisplay, { color: themeColors.textPrimary }]}>
              {formatTime(exerciseSeconds)}
            </Text>
            <Text style={[styles.timerSubLabel, { color: themeColors.textMuted }]}>
              Seconds Remaining
            </Text>
          </View>
        ) : (
          <View style={styles.setsRepsBlock}>
            <Text style={[styles.setsRepsDisplay, { color: themeColors.textHeading }]}>
              Set {currentSet} of {step.sets || 3}
            </Text>
            <Text style={styles.repsDisplay}>{step.reps || 12} reps</Text>
          </View>
        )}
      </View>

      {/* Bottom Action */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={styles.actionBtn}
          activeOpacity={0.85}
          onPress={handleExerciseDone}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            {step.type !== 'timed' && <CheckIcon size={16} color="#FFFFFF" />}
            <Text style={styles.actionBtnText}>
              {step.type === 'timed' ? 'Next Exercise' : 'Done Set'}
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Pause Modal (Figma #2342:1049) */}
      <Modal visible={pauseModalVisible} transparent animationType="fade">
        <View style={[styles.modalOverlay, { backgroundColor: themeColors.overlay }]}>
          <View style={[styles.modalCard, { backgroundColor: themeColors.surface }]}>
            <Text style={[styles.modalTitle, { color: themeColors.textHeading }]}>Paused</Text>
            <Text style={[styles.modalSubtitle, { color: themeColors.textSecondary }]}>
              {formatTime(totalElapsedSeconds)} elapsed · {currentStepIndex + 1} of {steps.length} exercises
            </Text>
            <View style={styles.modalButtonGroup}>
              <TouchableOpacity
                style={styles.modalPrimaryBtn}
                onPress={() => setPauseModalVisible(false)}
              >
                <Text style={styles.modalPrimaryBtnText}>Resume</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSecondaryBtn, { backgroundColor: themeColors.surfaceSecondary }]}
                onPress={() => {
                  setPauseModalVisible(false);
                  setExerciseSeconds(step.durationSeconds || 30);
                  setCurrentSet(1);
                }}
              >
                <Text style={[styles.modalSecondaryBtnText, { color: themeColors.textHeading }]}>
                  Restart Exercise
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalDangerBtn, { backgroundColor: themeColors.primarySoft }]}
                onPress={() => {
                  setPauseModalVisible(false);
                  setEndEarlyModalVisible(true);
                }}
              >
                <Text style={styles.modalDangerBtnText}>End Workout</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* End Early Modal (Figma #2342:1097) */}
      <Modal visible={endEarlyModalVisible} transparent animationType="fade">
        <View style={[styles.modalOverlay, { backgroundColor: themeColors.overlay }]}>
          <View style={[styles.modalCard, { backgroundColor: themeColors.surface }]}>
            <Text style={[styles.modalTitle, { color: themeColors.textHeading }]}>
              End workout early?
            </Text>
            <Text style={[styles.modalSubtitle, { color: themeColors.textSecondary }]}>
              You’ve done {currentStepIndex + 1} of {steps.length} exercises.
            </Text>
            <View style={styles.modalButtonGroup}>
              <TouchableOpacity style={styles.modalPrimaryBtn} onPress={() => finishWorkout(true)}>
                <Text style={styles.modalPrimaryBtnText}>Save and Finish</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSecondaryBtn, { backgroundColor: themeColors.surfaceSecondary }]}
                onPress={() => {
                  setEndEarlyModalVisible(false);
                  if (navigation.canGoBack()) {
                    navigation.goBack();
                  } else {
                    navigation.navigate('Main');
                  }
                }}
              >
                <Text style={[styles.modalSecondaryBtnText, { color: themeColors.textHeading }]}>
                  Discard
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalGhostBtn}
                onPress={() => setEndEarlyModalVisible(false)}
              >
                <Text style={[styles.modalGhostBtnText, { color: themeColors.textMuted }]}>
                  Keep Going
                </Text>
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
    backgroundColor: colors.background,
  },
  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.screenPadding,
  },
  getReadyLabel: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 8,
  },
  workoutSubtitle: {
    fontSize: 16,
    color: colors.textSecondary,
    marginBottom: 28,
  },
  countdownCircle: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: colors.primarySoft,
    borderWidth: 4,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
  },
  countdownNumber: {
    fontSize: 64,
    fontWeight: '700',
    color: colors.primary,
  },
  firstExerciseText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 8,
    paddingBottom: 12,
  },
  topIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topIconText: {
    fontSize: 16,
  },
  topBarTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  exerciseMediaBox: {
    marginHorizontal: spacing.screenPadding,
    marginBottom: 16,
  },
  exerciseMediaImage: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
  },
  mediaEmoji: {
    fontSize: 72,
  },
  exerciseDetails: {
    paddingHorizontal: spacing.screenPadding,
    alignItems: 'center',
  },
  exerciseName: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 6,
    textAlign: 'center',
  },
  exerciseMuscles: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 24,
  },
  timerBlock: {
    alignItems: 'center',
  },
  timerDisplay: {
    fontSize: 54,
    fontWeight: '700',
    color: colors.primary,
  },
  timerSubLabel: {
    fontSize: 13,
    color: colors.textMuted,
  },
  setsRepsBlock: {
    alignItems: 'center',
  },
  setsRepsDisplay: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 4,
  },
  repsDisplay: {
    fontSize: 48,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  bottomBar: {
    marginTop: 'auto',
    paddingHorizontal: spacing.screenPadding,
    paddingBottom: 24,
  },
  actionBtn: {
    height: 52,
    backgroundColor: colors.primary,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: {
    color: colors.white,
    fontSize: 17,
    fontWeight: '600',
  },
  restCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 8,
  },
  restCountdown: {
    fontSize: 64,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 24,
  },
  restButtonsRow: {
    flexDirection: 'row',
    gap: 14,
  },
  plusTimeBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: colors.surfaceSecondary,
  },
  plusTimeText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  skipRestBtn: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: colors.primary,
  },
  skipRestText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.white,
  },
  upNextCard: {
    marginHorizontal: spacing.screenPadding,
    padding: 16,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    marginBottom: 24,
  },
  upNextLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 4,
  },
  upNextTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  upNextSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  completeContent: {
    flex: 1,
    paddingHorizontal: spacing.screenPadding,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completeEmoji: {
    fontSize: 54,
    marginBottom: 12,
  },
  completeTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  completeSubtitle: {
    fontSize: 15,
    color: colors.textSecondary,
    marginBottom: 24,
  },
  summaryCard: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: 18,
    marginBottom: 24,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  summaryItem: {
    alignItems: 'center',
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  summaryLabel: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  summaryDivider: {
    width: 1,
    height: 30,
    backgroundColor: colors.border,
  },
  badgeCelebrationContainer: {
    width: '100%',
    marginBottom: 16,
    gap: 10,
  },
  badgeCelebrationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF5F5',
    borderWidth: 1.5,
    borderColor: '#FE2E31',
    borderRadius: 18,
    padding: 14,
    gap: 14,
  },
  badgeCelebrationIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FE2E31',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  badgeCelebrationTextCol: {
    flex: 1,
  },
  badgeCelebrationTag: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FE2E31',
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  badgeCelebrationTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  badgeCelebrationDesc: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  pointsEarnedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF5F5',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 20,
    gap: 6,
    borderWidth: 1,
    borderColor: '#FFD1D2',
  },
  pointsEarnedText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FE2E31',
  },
  feedbackTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 14,
  },
  feedbackRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 32,
  },
  feedbackBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    gap: 6,
  },
  feedbackBtnSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  feedbackEmoji: {
    fontSize: 20,
  },
  feedbackLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  feedbackLabelSelected: {
    color: colors.primary,
  },
  doneButton: {
    width: '100%',
    height: 50,
    backgroundColor: colors.primary,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    backgroundColor: colors.white,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  modalButtonGroup: {
    width: '100%',
    gap: 10,
  },
  modalPrimaryBtn: {
    height: 46,
    backgroundColor: colors.primary,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalPrimaryBtnText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '600',
  },
  modalSecondaryBtn: {
    height: 46,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSecondaryBtnText: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  modalDangerBtn: {
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalDangerBtnText: {
    color: colors.error,
    fontSize: 15,
    fontWeight: '600',
  },
  modalGhostBtn: {
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalGhostBtnText: {
    color: colors.textMuted,
    fontSize: 14,
  },
});

