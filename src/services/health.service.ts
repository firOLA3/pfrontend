import { Platform } from 'react-native';
import {
  SdkAvailabilityStatus,
  ExerciseType,
  Permission,
  aggregateRecord,
  getGrantedPermissions,
  initialize,
  insertRecords,
  openHealthConnectSettings,
  readRecords,
  requestPermission,
  getSdkStatus,
} from 'react-native-health-connect';

export interface HealthPermissionPrefs {
  readSteps?: boolean;
  readCalories?: boolean;
  readWeight?: boolean;
  readHeartRate?: boolean;
  writeWorkouts?: boolean;
}

export interface HealthSyncResult {
  available: boolean;
  linked: boolean;
  providerMissing?: boolean;
  stepsToday?: number;
  activeCaloriesToday?: number;
  averageHeartRate?: number;
  latestWeightKg?: number;
  grantedCount: number;
  message?: string;
}

const getTodayRange = () => {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  return {
    operator: 'between' as const,
    startTime: start.toISOString(),
    endTime: now.toISOString(),
  };
};

const buildPermissionsList = (prefs: HealthPermissionPrefs): Permission[] => {
  const list: Permission[] = [];
  if (prefs.readSteps) {
    list.push({ accessType: 'read', recordType: 'Steps' });
  }
  if (prefs.readCalories) {
    list.push({ accessType: 'read', recordType: 'ActiveCaloriesBurned' });
    list.push({ accessType: 'read', recordType: 'TotalCaloriesBurned' });
  }
  if (prefs.readWeight) {
    list.push({ accessType: 'read', recordType: 'Weight' });
  }
  if (prefs.readHeartRate) {
    list.push({ accessType: 'read', recordType: 'HeartRate' });
  }
  if (prefs.writeWorkouts) {
    list.push({ accessType: 'write', recordType: 'ExerciseSession' });
    list.push({ accessType: 'write', recordType: 'ActiveCaloriesBurned' });
    list.push({ accessType: 'write', recordType: 'TotalCaloriesBurned' });
  }
  if (list.length === 0) {
    list.push({ accessType: 'read', recordType: 'Steps' });
  }
  return list;
};

const permissionKey = (p: { accessType: string; recordType: string }) =>
  `${p.accessType}:${p.recordType}`;

export const healthService = {
  isSupportedPlatform(): boolean {
    return Platform.OS === 'android';
  },

  async checkAvailability(): Promise<{
    available: boolean;
    linked: boolean;
    providerMissing?: boolean;
    message?: string;
  }> {
    if (Platform.OS !== 'android') {
      return {
        available: false,
        linked: false,
        message: 'Android Health Connect runs on Android devices.',
      };
    }

    try {
      const status = await getSdkStatus();
      if (status === SdkAvailabilityStatus.SDK_AVAILABLE) {
        const ok = await initialize();
        return {
          available: ok,
          linked: true,
          message: ok ? undefined : 'Unable to initialize Health Connect right now.',
        };
      }
      if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) {
        return {
          available: false,
          linked: true,
          providerMissing: true,
          message: 'Install or update Google Health Connect from Play Store or Android Settings.',
        };
      }
      return {
        available: false,
        linked: true,
        message: 'Health Connect is not available on this Android version/emulator.',
      };
    } catch (err: any) {
      const msg = String(err?.message || '');
      const unlinked = msg.includes("doesn't seem to be linked") || msg.includes('Expo Go');
      return {
        available: false,
        linked: !unlinked,
        message: unlinked
          ? 'Rebuild the Android APK so the native Health Connect module is linked.'
          : msg || 'Health Connect unavailable.',
      };
    }
  },

  /**
   * Requests requested Health Connect permissions when needed and reads today's
   * live steps, active calories, heart rate, and latest body weight.
   */
  async syncHealthMetrics(
    prefs: HealthPermissionPrefs,
    options?: { promptPermissions?: boolean }
  ): Promise<HealthSyncResult> {
    const availability = await this.checkAvailability();
    if (!availability.available) {
      return {
        available: false,
        linked: availability.linked,
        providerMissing: availability.providerMissing,
        grantedCount: 0,
        message: availability.message,
      };
    }

    try {
      const desired = buildPermissionsList(prefs);
      let granted: Array<{ accessType: string; recordType: string }> =
        await getGrantedPermissions();
      const grantedSet = new Set(granted.map(permissionKey));
      const missing = desired.filter((p) => !grantedSet.has(permissionKey(p)));

      if (missing.length > 0 && options?.promptPermissions !== false) {
        granted = await requestPermission(desired);
      }

      const finalSet = new Set(granted.map(permissionKey));
      const todayRange = getTodayRange();
      let stepsToday: number | undefined;
      let activeCaloriesToday: number | undefined;
      let averageHeartRate: number | undefined;
      let latestWeightKg: number | undefined;

      if (prefs.readSteps && finalSet.has('read:Steps')) {
        try {
          const agg = await aggregateRecord({
            recordType: 'Steps',
            timeRangeFilter: todayRange,
          });
          stepsToday = Math.max(0, Math.round(agg.COUNT_TOTAL || 0));
        } catch {}
      }

      if (prefs.readCalories && finalSet.has('read:ActiveCaloriesBurned')) {
        try {
          const agg = await aggregateRecord({
            recordType: 'ActiveCaloriesBurned',
            timeRangeFilter: todayRange,
          });
          activeCaloriesToday = Math.max(
            0,
            Math.round(agg.ACTIVE_CALORIES_TOTAL?.inKilocalories || 0)
          );
        } catch {}
      }

      if (prefs.readHeartRate && finalSet.has('read:HeartRate')) {
        try {
          const agg = await aggregateRecord({
            recordType: 'HeartRate',
            timeRangeFilter: todayRange,
          });
          if (agg.MEASUREMENTS_COUNT > 0 && agg.BPM_AVG > 0) {
            averageHeartRate = Math.round(agg.BPM_AVG);
          }
        } catch {}
      }

      if (prefs.readWeight && finalSet.has('read:Weight')) {
        try {
          const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
          const weightRes = await readRecords('Weight', {
            timeRangeFilter: {
              operator: 'between',
              startTime: ninetyDaysAgo,
              endTime: new Date().toISOString(),
            },
            ascendingOrder: false,
            pageSize: 1,
          });
          const latest = weightRes.records?.[0];
          if (latest?.weight?.inKilograms) {
            latestWeightKg = Math.round(latest.weight.inKilograms * 10) / 10;
          }
        } catch {}
      }

      return {
        available: true,
        linked: true,
        stepsToday,
        activeCaloriesToday,
        averageHeartRate,
        latestWeightKg,
        grantedCount: finalSet.size,
      };
    } catch (err: any) {
      return {
        available: false,
        linked: true,
        grantedCount: 0,
        message: err?.message || 'Unable to read Health Connect data.',
      };
    }
  },

  /**
   * Reads today's verified step count from Health Connect for ranked Step Challenges.
   */
  async getTodayStepsForChallenge(): Promise<{
    ok: boolean;
    steps: number;
    message?: string;
  }> {
    const sync = await this.syncHealthMetrics({ readSteps: true }, { promptPermissions: true });
    if (!sync.available) {
      return { ok: false, steps: 0, message: sync.message };
    }
    if (typeof sync.stepsToday !== 'number') {
      return {
        ok: false,
        steps: 0,
        message: 'Grant Steps permission in Health Connect to verify your daily step count.',
      };
    }
    return { ok: true, steps: sync.stepsToday };
  },

  /**
   * Writes a completed PulseFit workout session and calories burned into Android Health Connect
   * when writeWorkouts permission has been granted.
   */
  async writeWorkoutSession(params: {
    clientRecordId: string;
    title: string;
    durationSeconds: number;
    caloriesBurned: number;
    completedAtIso: string;
  }): Promise<boolean> {
    if (Platform.OS !== 'android' || params.durationSeconds <= 0) return false;

    const availability = await this.checkAvailability();
    if (!availability.available) return false;

    try {
      const granted = await getGrantedPermissions();
      const grantedSet = new Set(granted.map(permissionKey));
      if (!grantedSet.has('write:ExerciseSession')) return false;

      const endDate = new Date(params.completedAtIso);
      const safeEnd = Number.isNaN(endDate.getTime()) ? new Date() : endDate;
      const startDate = new Date(safeEnd.getTime() - params.durationSeconds * 1000);

      const records: Parameters<typeof insertRecords>[0] = [
        {
          recordType: 'ExerciseSession',
          startTime: startDate.toISOString(),
          endTime: safeEnd.toISOString(),
          exerciseType: ExerciseType.CALISTHENICS,
          title: params.title,
          metadata: {
            clientRecordId: `pulsefit_session_${params.clientRecordId}`,
          },
        },
      ];

      if (params.caloriesBurned > 0 && grantedSet.has('write:ActiveCaloriesBurned')) {
        records.push({
          recordType: 'ActiveCaloriesBurned',
          startTime: startDate.toISOString(),
          endTime: safeEnd.toISOString(),
          energy: { value: params.caloriesBurned, unit: 'kilocalories' },
          metadata: {
            clientRecordId: `pulsefit_active_kcal_${params.clientRecordId}`,
          },
        });
      }

      if (params.caloriesBurned > 0 && grantedSet.has('write:TotalCaloriesBurned')) {
        records.push({
          recordType: 'TotalCaloriesBurned',
          startTime: startDate.toISOString(),
          endTime: safeEnd.toISOString(),
          energy: { value: params.caloriesBurned, unit: 'kilocalories' },
          metadata: {
            clientRecordId: `pulsefit_total_kcal_${params.clientRecordId}`,
          },
        });
      }

      await insertRecords(records);
      return true;
    } catch {
      return false;
    }
  },

  openSettings(): void {
    if (Platform.OS !== 'android') return;
    try {
      openHealthConnectSettings();
    } catch {}
  },
};
