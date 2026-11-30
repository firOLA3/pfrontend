import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import appConfig from '../../app.json';
import { apiRequest } from './api';
import { userService } from './user.service';
import { INotification, NotificationsResponse } from '../types/notification.types';

const REMINDERS_KEY = '@pulsefit_scheduled_reminders';
const PUSH_TOKEN_KEY = '@pulsefit_push_token';
const WORKOUT_REMINDER_CATEGORY = 'workout-reminder';

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
} catch {
  // Ignore on unsupported runtime environments such as SSR/web
}

const WEEKDAY_MAP: Record<string, number> = {
  sun: 1,
  sunday: 1,
  mon: 2,
  monday: 2,
  tue: 3,
  tuesday: 3,
  wed: 4,
  wednesday: 4,
  thu: 5,
  thursday: 5,
  fri: 6,
  friday: 6,
  sat: 7,
  saturday: 7,
};

const parsePreferredTime = (raw?: string): { hour: number; minute: number } => {
  if (!raw) return { hour: 8, minute: 0 };
  const ampmMatch = raw.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (ampmMatch) {
    let hour = Number(ampmMatch[1]) % 12;
    const minute = Math.min(59, Math.max(0, Number(ampmMatch[2]) || 0));
    if (ampmMatch[3].toUpperCase() === 'PM') {
      hour += 12;
    }
    return { hour, minute };
  }

  const h24Match = raw.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (h24Match) {
    const hour = Math.min(23, Math.max(0, Number(h24Match[1]) || 0));
    const minute = Math.min(59, Math.max(0, Number(h24Match[2]) || 0));
    return { hour, minute };
  }

  return { hour: 8, minute: 0 };
};

const ensureAndroidChannels = async (): Promise<void> => {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync('workout-reminders', {
      name: 'Workout Reminders',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 150, 250],
      lightColor: '#FE2E31',
    });
    await Notifications.setNotificationChannelAsync('community', {
      name: 'Community & Badges',
      importance: Notifications.AndroidImportance.DEFAULT,
      lightColor: '#FE2E31',
    });
    await Notifications.setNotificationChannelAsync('default', {
      name: 'General',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  } catch {
    // Non-fatal if running outside Android runtime
  }
};

export interface ScheduledReminder {
  day: string;
  time: string;
  enabled: boolean;
  nextTriggerDate?: string;
}

export const notificationService = {
  async getNotifications(): Promise<NotificationsResponse> {
    return apiRequest<NotificationsResponse>('/notifications', {
      method: 'GET',
    });
  },

  async triggerWeeklySummary(): Promise<{ success: boolean; data: INotification }> {
    return apiRequest<{ success: boolean; data: INotification }>('/notifications/weekly-summary', {
      method: 'POST',
      requiresAuth: true,
    });
  },

  async markAllRead(): Promise<{ success: boolean; message: string }> {
    return apiRequest<{ success: boolean; message: string }>('/notifications/mark-all-read', {
      method: 'PUT',
    });
  },

  async markAsRead(id: string): Promise<{ success: boolean; data: INotification }> {
    return apiRequest<{ success: boolean; data: INotification }>(`/notifications/${id}/read`, {
      method: 'PUT',
    });
  },

  async deleteNotification(id: string): Promise<{ success: boolean; message: string }> {
    return apiRequest<{ success: boolean; message: string }>(`/notifications/${id}`, {
      method: 'DELETE',
    });
  },

  async getPermissionStatus(): Promise<'granted' | 'denied' | 'undetermined'> {
    if (Platform.OS === 'web') return 'denied';
    try {
      const perms = await Notifications.getPermissionsAsync();
      return perms.status;
    } catch {
      return 'undetermined';
    }
  },

  /**
   * Requests notification permission when promptIfNeeded=true, configures Android channels,
   * retrieves a real Expo Push Token on physical devices when push credentials exist,
   * and syncs it to the backend.
   */
  async requestPermissionsAndRegister(options?: {
    promptIfNeeded?: boolean;
  }): Promise<{ granted: boolean; pushToken: string | null }> {
    if (Platform.OS === 'web') {
      return { granted: false, pushToken: null };
    }

    try {
      await ensureAndroidChannels();

      let { status } = await Notifications.getPermissionsAsync();
      if (status !== 'granted' && options?.promptIfNeeded !== false) {
        const req = await Notifications.requestPermissionsAsync();
        status = req.status;
      }

      if (status !== 'granted') {
        return { granted: false, pushToken: null };
      }

      let expoPushToken: string | null = null;
      if (Device.isDevice) {
        try {
          const projectId = appConfig?.expo?.extra?.eas?.projectId;
          const tokenData = await Notifications.getExpoPushTokenAsync(
            projectId ? { projectId } : undefined
          );
          if (tokenData?.data) {
            expoPushToken = tokenData.data;
            await AsyncStorage.setItem(PUSH_TOKEN_KEY, expoPushToken);
            await userService.savePushToken(expoPushToken).catch(() => {});
          }
        } catch {
          // Physical push token may require FCM google-services.json in standalone builds;
          // local OS scheduled notifications continue working cleanly either way.
        }
      }

      if (!expoPushToken) {
        const stored = await AsyncStorage.getItem(PUSH_TOKEN_KEY);
        if (stored && stored.startsWith('Expo')) {
          expoPushToken = stored;
        }
      }

      return { granted: true, pushToken: expoPushToken };
    } catch {
      return { granted: false, pushToken: null };
    }
  },

  /**
   * Registers or syncs device push token with the backend silently (Phase 2.4).
   */
  async registerPushToken(token?: string): Promise<string | null> {
    try {
      if (token) {
        await AsyncStorage.setItem(PUSH_TOKEN_KEY, token);
        await userService.savePushToken(token);
        return token;
      }
      const res = await this.requestPermissionsAndRegister({ promptIfNeeded: false });
      return res.pushToken;
    } catch {
      return null;
    }
  },

  /**
   * Schedules recurring OS weekly workout reminders via expo-notifications
   * and persists local reminder records.
   */
  async scheduleWorkoutReminders(
    days: string[],
    preferredTime: string = '07:00 AM',
    enabled: boolean = true
  ): Promise<ScheduledReminder[]> {
    try {
      const schedule: ScheduledReminder[] = days.map((day) => ({
        day,
        time: preferredTime,
        enabled,
      }));
      await AsyncStorage.setItem(REMINDERS_KEY, JSON.stringify(schedule));

      if (Platform.OS === 'web') {
        return schedule;
      }

      const existing = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
      await Promise.all(
        existing
          .filter((item) => item.content?.data?.category === WORKOUT_REMINDER_CATEGORY)
          .map((item) =>
            Notifications.cancelScheduledNotificationAsync(item.identifier).catch(() => {})
          )
      );

      if (!enabled || days.length === 0) {
        return schedule;
      }

      const perms = await Notifications.getPermissionsAsync();
      if (perms.status !== 'granted') {
        return schedule;
      }

      await ensureAndroidChannels();
      const { hour, minute } = parsePreferredTime(preferredTime);

      for (const day of days) {
        const weekday = WEEKDAY_MAP[day.trim().toLowerCase()];
        if (!weekday) continue;
        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'Time to train with PulseFit',
            body: 'Your scheduled workout is ready. Let’s keep your streak alive!',
            sound: true,
            data: { category: WORKOUT_REMINDER_CATEGORY, day, screen: 'Home' },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
            channelId: 'workout-reminders',
            weekday,
            hour,
            minute,
          },
        }).catch(() => {});
      }

      return schedule;
    } catch {
      return [];
    }
  },

  /**
   * Fires a 1-second delayed local OS notification so users can verify device alerts.
   */
  async sendTestNotification(): Promise<boolean> {
    if (Platform.OS === 'web') return false;
    const reg = await this.requestPermissionsAndRegister({ promptIfNeeded: true });
    if (!reg.granted) return false;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'PulseFit Reminders Active',
        body: 'You’re all set — workout alerts and streak milestones will arrive here.',
        sound: true,
        data: { category: 'test-reminder', screen: 'NotificationSettings' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 1,
        channelId: 'workout-reminders',
      },
    });
    return true;
  },

  /**
   * Retrieves currently stored workout reminders
   */
  async getScheduledReminders(): Promise<ScheduledReminder[]> {
    try {
      const raw = await AsyncStorage.getItem(REMINDERS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },

  /**
   * Cancels and clears all scheduled workout reminders
   */
  async cancelAllReminders(): Promise<void> {
    try {
      await AsyncStorage.removeItem(REMINDERS_KEY);
      if (Platform.OS === 'web') return;
      const existing = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
      await Promise.all(
        existing
          .filter((item) => item.content?.data?.category === WORKOUT_REMINDER_CATEGORY)
          .map((item) =>
            Notifications.cancelScheduledNotificationAsync(item.identifier).catch(() => {})
          )
      );
    } catch {}
  },
};
