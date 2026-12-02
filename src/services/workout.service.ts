import { Image } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest, resolveMediaUrl } from './api';
import { IWorkout, IProgram, IPlan } from '../types/workout.types';

const OFFLINE_INDEX_KEY = '@pulsefit_offline_workouts_index';
const offlineWorkoutKey = (slug: string) => `@pulsefit_offline_workout_${slug}`;

export type ProgressRange = 'week' | 'month' | 'year';

export interface ProgressBucket {
  label: string;
  workouts: number;
  calories: number;
  minutes: number;
}

export interface ProgressStatsResponse {
  success: boolean;
  data: {
    range: ProgressRange;
    totals: {
      workouts: number;
      calories: number;
      minutes: number;
    };
    deltaPercent: number;
    buckets: ProgressBucket[];
  };
}

export interface ISessionPayload {
  clientSessionId: string;
  workoutSlug: string;
  workoutTitle: string;
  durationSeconds: number;
  caloriesBurned: number;
  exercisesCompleted?: number;
  totalExercises?: number;
  feedback?: 'too_easy' | 'just_right' | 'too_hard' | null;
  status?: 'completed' | 'abandoned';
  notes?: string;
  completedAt?: string;
}

export interface ISessionRecord extends ISessionPayload {
  _id: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkoutQueryParams {
  category?: string;
  difficulty?: string;
  equipment?: string;
  minDuration?: number;
  maxDuration?: number;
  search?: string;
  featured?: boolean;
  page?: number;
  limit?: number;
}

export interface ProgramQueryParams {
  level?: string;
  featured?: boolean;
  search?: string;
}

export interface WorkoutsResponse {
  success: boolean;
  count: number;
  total: number;
  page: number;
  totalPages: number;
  data: IWorkout[];
}

export interface WorkoutDetailResponse {
  success: boolean;
  data: IWorkout;
}

export interface ProgramsResponse {
  success: boolean;
  count: number;
  total: number;
  page: number;
  totalPages: number;
  data: IProgram[];
}

export interface ProgramDetailResponse {
  success: boolean;
  data: IProgram;
}

export const workoutService = {
  async getWorkouts(params?: WorkoutQueryParams): Promise<WorkoutsResponse> {
    const queryParts: string[] = [];
    if (params?.category && params.category.toLowerCase() !== 'all') {
      queryParts.push(`category=${encodeURIComponent(params.category.toLowerCase())}`);
    }
    if (params?.difficulty && params.difficulty.toLowerCase() !== 'all') {
      queryParts.push(`difficulty=${encodeURIComponent(params.difficulty.toLowerCase())}`);
    }
    if (params?.equipment && params.equipment.toLowerCase() !== 'all') {
      queryParts.push(`equipment=${encodeURIComponent(params.equipment.toLowerCase())}`);
    }
    if (params?.minDuration !== undefined) {
      queryParts.push(`minDuration=${params.minDuration}`);
    }
    if (params?.maxDuration !== undefined) {
      queryParts.push(`maxDuration=${params.maxDuration}`);
    }
    if (params?.search && params.search.trim()) {
      queryParts.push(`search=${encodeURIComponent(params.search.trim())}`);
    }
    if (params?.featured !== undefined) {
      queryParts.push(`featured=${params.featured}`);
    }
    if (params?.page) {
      queryParts.push(`page=${params.page}`);
    }
    if (params?.limit) {
      queryParts.push(`limit=${params.limit}`);
    }

    const queryString = queryParts.length > 0 ? `?${queryParts.join('&')}` : '';
    return apiRequest<WorkoutsResponse>(`/workouts${queryString}`, {
      method: 'GET',
      requiresAuth: false,
    });
  },

  async getWorkoutBySlug(slug: string): Promise<WorkoutDetailResponse> {
    return apiRequest<WorkoutDetailResponse>(`/workouts/${encodeURIComponent(slug)}`, {
      method: 'GET',
      requiresAuth: false,
    });
  },

  async getPrograms(params?: ProgramQueryParams): Promise<ProgramsResponse> {
    const queryParts: string[] = [];
    if (params?.level && params.level.toLowerCase() !== 'all') {
      queryParts.push(`level=${encodeURIComponent(params.level.toLowerCase())}`);
    }
    if (params?.featured !== undefined) {
      queryParts.push(`featured=${params.featured}`);
    }
    if (params?.search && params.search.trim()) {
      queryParts.push(`search=${encodeURIComponent(params.search.trim())}`);
    }

    const queryString = queryParts.length > 0 ? `?${queryParts.join('&')}` : '';
    return apiRequest<ProgramsResponse>(`/programs${queryString}`, {
      method: 'GET',
      requiresAuth: false,
    });
  },

  async getProgramBySlug(slug: string): Promise<ProgramDetailResponse> {
    return apiRequest<ProgramDetailResponse>(`/programs/${encodeURIComponent(slug)}`, {
      method: 'GET',
      requiresAuth: false,
    });
  },

  async getSavedWorkouts(): Promise<{ success: boolean; count: number; data: IWorkout[] }> {
    return apiRequest<{ success: boolean; count: number; data: IWorkout[] }>('/workouts/saved', {
      method: 'GET',
      requiresAuth: true,
    });
  },

  async saveWorkout(slug: string): Promise<{ success: boolean; message: string; savedWorkouts: string[] }> {
    return apiRequest<{ success: boolean; message: string; savedWorkouts: string[] }>(
      `/workouts/${encodeURIComponent(slug)}/save`,
      {
        method: 'POST',
        requiresAuth: true,
      }
    );
  },

  async unsaveWorkout(slug: string): Promise<{ success: boolean; message: string; savedWorkouts: string[] }> {
    return apiRequest<{ success: boolean; message: string; savedWorkouts: string[] }>(
      `/workouts/${encodeURIComponent(slug)}/save`,
      {
        method: 'DELETE',
        requiresAuth: true,
      }
    );
  },

  async getMyPlan(
    includeTodayWorkout = false
  ): Promise<{ success: boolean; data: IPlan; todayWorkout?: IWorkout | null }> {
    const query = includeTodayWorkout ? '?includeTodayWorkout=true' : '';
    return apiRequest<{ success: boolean; data: IPlan; todayWorkout?: IWorkout | null }>(
      `/plans/my-plan${query}`,
      {
        method: 'GET',
        requiresAuth: true,
      }
    );
  },

  async generatePlan(): Promise<{ success: boolean; data: IPlan }> {
    return apiRequest<{ success: boolean; data: IPlan }>('/plans/generate', {
      method: 'POST',
      requiresAuth: true,
    });
  },

  async saveSession(payload: ISessionPayload): Promise<{
    success: boolean;
    data: ISessionRecord;
    stats?: any;
    points?: number;
    level?: number;
    newlyUnlockedBadges?: Array<{ id: string; title: string; description: string }>;
  }> {
    return apiRequest<{
      success: boolean;
      data: ISessionRecord;
      stats?: any;
      points?: number;
      level?: number;
      newlyUnlockedBadges?: Array<{ id: string; title: string; description: string }>;
    }>('/workouts/sessions', {
      method: 'POST',
      body: payload,
      requiresAuth: true,
    });
  },

  async getSessions(page = 1, limit = 20): Promise<{ success: boolean; count: number; total: number; data: ISessionRecord[] }> {
    return apiRequest<{ success: boolean; count: number; total: number; data: ISessionRecord[] }>(
      `/workouts/sessions?page=${page}&limit=${limit}`,
      {
        method: 'GET',
        requiresAuth: true,
      }
    );
  },

  async getSessionStats(range: ProgressRange = 'week'): Promise<ProgressStatsResponse> {
    return apiRequest<ProgressStatsResponse>(`/workouts/sessions/stats?range=${range}`, {
      method: 'GET',
      requiresAuth: true,
    });
  },

  async updateSessionNotes(
    sessionId: string,
    notes: string
  ): Promise<{ success: boolean; data: ISessionRecord }> {
    return apiRequest<{ success: boolean; data: ISessionRecord }>(
      `/workouts/sessions/${encodeURIComponent(sessionId)}/notes`,
      {
        method: 'PATCH',
        body: { notes },
        requiresAuth: true,
      }
    );
  },

  async cacheWorkoutOffline(workout: IWorkout): Promise<void> {
    await AsyncStorage.setItem(offlineWorkoutKey(workout.slug), JSON.stringify(workout));
    const existingRaw = await AsyncStorage.getItem(OFFLINE_INDEX_KEY);
    const existing: string[] = existingRaw ? JSON.parse(existingRaw) : [];
    const next = Array.from(new Set([...existing, workout.slug]));
    await AsyncStorage.setItem(OFFLINE_INDEX_KEY, JSON.stringify(next));

    // Warm image cache for start/peak/poster illustrations silently
    const urls = (workout.steps || [])
      .flatMap((s) => [
        s.exerciseDetails?.mediaUrl,
        s.exerciseDetails?.startImageUrl,
        s.exerciseDetails?.peakImageUrl,
      ])
      .map((u) => resolveMediaUrl(u))
      .filter((u): u is string => Boolean(u && u.startsWith('http')));
    await Promise.allSettled(urls.slice(0, 20).map((u) => Image.prefetch(u)));
  },

  async removeCachedWorkout(slug: string): Promise<void> {
    await AsyncStorage.removeItem(offlineWorkoutKey(slug));
    const existingRaw = await AsyncStorage.getItem(OFFLINE_INDEX_KEY);
    const existing: string[] = existingRaw ? JSON.parse(existingRaw) : [];
    const next = existing.filter((s) => s !== slug);
    await AsyncStorage.setItem(OFFLINE_INDEX_KEY, JSON.stringify(next));
  },

  async getCachedWorkout(slug: string): Promise<IWorkout | null> {
    try {
      const raw = await AsyncStorage.getItem(offlineWorkoutKey(slug));
      return raw ? (JSON.parse(raw) as IWorkout) : null;
    } catch {
      return null;
    }
  },

  async getOfflineWorkoutSlugs(): Promise<string[]> {
    try {
      const raw = await AsyncStorage.getItem(OFFLINE_INDEX_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  },

  async syncOfflineSessions(): Promise<number> {
    try {
      const existing = await AsyncStorage.getItem('@pulsefit_offline_sessions');
      if (!existing) return 0;
      const list: ISessionPayload[] = JSON.parse(existing);
      if (!Array.isArray(list) || list.length === 0) return 0;

      const remaining: ISessionPayload[] = [];
      let syncedCount = 0;

      for (const sess of list) {
        try {
          await this.saveSession(sess);
          syncedCount++;
        } catch {
          remaining.push(sess);
        }
      }

      await AsyncStorage.setItem('@pulsefit_offline_sessions', JSON.stringify(remaining));
      return syncedCount;
    } catch {
      return 0;
    }
  },
};
