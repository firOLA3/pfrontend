import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
  Modal,
  Alert,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../types/navigation.types';
import { useAuth } from '../../context/AuthContext';
import { useAppPreferences } from '../../context/PreferencesContext';
import { userService } from '../../services/user.service';
import { notificationService } from '../../services/notification.service';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { ArrowRightIcon, CloseIcon } from '../../components/icons';

type Props = NativeStackScreenProps<RootStackParamList, 'NotificationSettings'>;

type ToggleKey =
  | 'workoutReminders'
  | 'streakAlerts'
  | 'communityUpdates'
  | 'likesComments'
  | 'weeklySummary'
  | 'tipsNews';

interface ToggleItem {
  key: ToggleKey;
  title: string;
  subtitle: string;
}

const NOTIFICATION_ITEMS: ToggleItem[] = [
  {
    key: 'workoutReminders',
    title: 'Workout reminders',
    subtitle: 'Before your scheduled workouts',
  },
  {
    key: 'streakAlerts',
    title: 'Streak alerts',
    subtitle: 'Keep your streak alive',
  },
  {
    key: 'communityUpdates',
    title: 'Challenge updates',
    subtitle: 'Rankings and deadlines',
  },
  {
    key: 'likesComments',
    title: 'Likes and comments',
    subtitle: 'Activity on your posts',
  },
  {
    key: 'weeklySummary',
    title: 'Weekly summary',
    subtitle: 'Your stats every Monday',
  },
  {
    key: 'tipsNews',
    title: 'Tips and news',
    subtitle: 'Product updates',
  },
];

const QUIET_PRESETS = [
  { label: '10:00 PM – 6:00 AM', start: '22:00', end: '06:00' },
  { label: '11:00 PM – 7:00 AM', start: '23:00', end: '07:00' },
  { label: '9:00 PM – 6:00 AM', start: '21:00', end: '06:00' },
];

const START_HOURS = ['20:00', '21:00', '22:00', '23:00', '00:00'];
const END_HOURS = ['05:00', '06:00', '07:00', '08:00', '09:00'];

const format24To12 = (hhmm: string): string => {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
};

export const NotificationSettingsScreen: React.FC<Props> = () => {
  const { user, updateUser } = useAuth();
  const { themeColors, t } = useAppPreferences();

  const initial = user?.notificationSettings;
  const [settings, setSettings] = useState({
    workoutReminders: initial?.workoutReminders ?? true,
    streakAlerts: initial?.streakAlerts ?? true,
    communityUpdates: initial?.communityUpdates ?? false,
    likesComments: initial?.likesComments ?? true,
    weeklySummary: initial?.weeklySummary ?? true,
    tipsNews: initial?.tipsNews ?? false,
    quietHoursStart: initial?.quietHoursStart ?? '22:00',
    quietHoursEnd: initial?.quietHoursEnd ?? '06:00',
  });

  const [quietModalVisible, setQuietModalVisible] = useState(false);
  const [draftStart, setDraftStart] = useState(settings.quietHoursStart);
  const [draftEnd, setDraftEnd] = useState(settings.quietHoursEnd);
  const [savingQuiet, setSavingQuiet] = useState(false);

  const persistNotificationState = async (nextState: typeof settings) => {
    try {
      const res = await userService.updateNotificationSettings(nextState);
      if (res.success && res.data) {
        updateUser({ notificationSettings: res.data });
      }
    } catch (err: any) {
      Alert.alert('Save Failed', err?.message || 'Could not update notification settings.');
    }
  };

  const handleToggle = async (key: ToggleKey, val: boolean) => {
    if (val) {
      const reg = await notificationService.requestPermissionsAndRegister({ promptIfNeeded: true });
      if (!reg.granted) {
        Alert.alert(
          'Notifications Disabled',
          'Enable notifications in your device settings so PulseFit can alert you.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings().catch(() => {}) },
          ]
        );
        return;
      }
    }

    const nextState = { ...settings, [key]: val };
    setSettings(nextState);
    await persistNotificationState(nextState);

    if (key === 'workoutReminders') {
      if (val) {
        const days = user?.onboarding?.weeklyDays?.length
          ? user.onboarding.weeklyDays
          : ['Mon', 'Wed', 'Fri'];
        await notificationService.scheduleWorkoutReminders(
          days,
          user?.onboarding?.preferredTime || '07:00 AM',
          true
        );
      } else {
        await notificationService.cancelAllReminders();
      }
    }
  };

  const handleSendTestAlert = async () => {
    try {
      const ok = await notificationService.sendTestNotification();
      if (!ok) {
        Alert.alert(
          'Permission Needed',
          'Grant notification permission in system settings to receive test alerts.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings().catch(() => {}) },
          ]
        );
        return;
      }
      Alert.alert('Test Scheduled', 'A PulseFit test notification will arrive in a moment.');
    } catch {
      Alert.alert('Unavailable', 'Test notifications are not supported on this device.');
    }
  };

  const handleOpenQuietHours = () => {
    setDraftStart(settings.quietHoursStart);
    setDraftEnd(settings.quietHoursEnd);
    setQuietModalVisible(true);
  };

  const handleSaveQuietHours = async () => {
    try {
      setSavingQuiet(true);
      const nextState = {
        ...settings,
        quietHoursStart: draftStart,
        quietHoursEnd: draftEnd,
      };
      setSettings(nextState);
      await persistNotificationState(nextState);
      setQuietModalVisible(false);
    } finally {
      setSavingQuiet(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      <ScreenHeader title={t('notificationsTitle')} />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* 6 Figma Toggles (#2420:1006) */}
        <View
          style={[
            styles.card,
            { backgroundColor: themeColors.surface, borderColor: themeColors.border },
          ]}
        >
          {NOTIFICATION_ITEMS.map((item, idx) => (
            <React.Fragment key={item.key}>
              <View style={styles.toggleRow}>
                <View style={styles.textCol}>
                  <Text style={[styles.rowTitle, { color: themeColors.textHeading }]}>
                    {item.title}
                  </Text>
                  <Text style={[styles.rowSub, { color: themeColors.textMuted }]}>
                    {item.subtitle}
                  </Text>
                </View>
                <Switch
                  value={settings[item.key]}
                  onValueChange={(val) => handleToggle(item.key, val)}
                  trackColor={{ false: themeColors.border, true: themeColors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>
              {idx < NOTIFICATION_ITEMS.length - 1 ? (
                <View style={[styles.divider, { backgroundColor: themeColors.border }]} />
              ) : null}
            </React.Fragment>
          ))}
        </View>

        {/* Quiet Hours Section (Figma #2420:1113) */}
        <Text style={[styles.sectionLabel, { color: themeColors.textMuted }]}>{t('quietHours')}</Text>
        <TouchableOpacity
          style={[
            styles.quietCard,
            { backgroundColor: themeColors.surface, borderColor: themeColors.border },
          ]}
          onPress={handleOpenQuietHours}
          activeOpacity={0.8}
        >
          <View style={styles.textCol}>
            <Text style={[styles.rowTitle, { color: themeColors.textHeading }]}>
              {format24To12(settings.quietHoursStart)} – {format24To12(settings.quietHoursEnd)}
            </Text>
            <Text style={[styles.rowSub, { color: themeColors.textMuted }]}>
              No notifications during this time
            </Text>
          </View>
          <ArrowRightIcon size={18} color={themeColors.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.testNotifBtn,
            { backgroundColor: themeColors.primarySoft, borderColor: themeColors.primaryBorder },
          ]}
          onPress={handleSendTestAlert}
          activeOpacity={0.8}
        >
          <Text style={styles.testNotifText}>Send test notification</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Quiet Hours Schedule Modal */}
      <Modal
        visible={quietModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setQuietModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: themeColors.overlay }]}>
          <View style={[styles.modalCard, { backgroundColor: themeColors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: themeColors.textHeading }]}>
                Quiet Hours
              </Text>
              <TouchableOpacity onPress={() => setQuietModalVisible(false)}>
                <CloseIcon size={20} color={themeColors.textHeading} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.modalSub, { color: themeColors.textMuted }]}>
              Pause workout reminders and updates overnight.
            </Text>

            <Text style={[styles.chipGroupTitle, { color: themeColors.textMuted }]}>
              QUICK PRESETS
            </Text>
            <View style={styles.presetsCol}>
              {QUIET_PRESETS.map((preset) => {
                const active = draftStart === preset.start && draftEnd === preset.end;
                return (
                  <TouchableOpacity
                    key={preset.label}
                    style={[
                      styles.presetBtn,
                      {
                        borderColor: active ? themeColors.primary : themeColors.border,
                        backgroundColor: active ? themeColors.primarySoft : themeColors.background,
                      },
                    ]}
                    onPress={() => {
                      setDraftStart(preset.start);
                      setDraftEnd(preset.end);
                    }}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        { color: active ? themeColors.primary : themeColors.textHeading },
                      ]}
                    >
                      {preset.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.chipGroupTitle, { color: themeColors.textMuted }]}>START</Text>
            <View style={styles.chipsRow}>
              {START_HOURS.map((h) => {
                const active = draftStart === h;
                return (
                  <TouchableOpacity
                    key={h}
                    style={[
                      styles.timeChip,
                      {
                        borderColor: active ? themeColors.primary : themeColors.border,
                        backgroundColor: active ? themeColors.primarySoft : themeColors.background,
                      },
                    ]}
                    onPress={() => setDraftStart(h)}
                  >
                    <Text
                      style={[
                        styles.timeChipText,
                        { color: active ? themeColors.primary : themeColors.textHeading },
                      ]}
                    >
                      {format24To12(h)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.chipGroupTitle, { color: themeColors.textMuted }]}>END</Text>
            <View style={styles.chipsRow}>
              {END_HOURS.map((h) => {
                const active = draftEnd === h;
                return (
                  <TouchableOpacity
                    key={h}
                    style={[
                      styles.timeChip,
                      {
                        borderColor: active ? themeColors.primary : themeColors.border,
                        backgroundColor: active ? themeColors.primarySoft : themeColors.background,
                      },
                    ]}
                    onPress={() => setDraftEnd(h)}
                  >
                    <Text
                      style={[
                        styles.timeChipText,
                        { color: active ? themeColors.primary : themeColors.textHeading },
                      ]}
                    >
                      {format24To12(h)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={styles.saveBtn}
              onPress={handleSaveQuietHours}
              disabled={savingQuiet}
              activeOpacity={0.88}
            >
              {savingQuiet ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.saveBtnText}>Save Quiet Hours</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 40,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 15,
    gap: 12,
  },
  textCol: {
    flex: 1,
    gap: 3,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  rowSub: {
    fontSize: 13,
  },
  divider: {
    height: 1,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginBottom: 10,
  },
  quietCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  testNotifBtn: {
    marginTop: 14,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 13,
    alignItems: 'center',
  },
  testNotifText: {
    color: '#FE2E31',
    fontSize: 14,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: 20,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '700',
  },
  modalSub: {
    fontSize: 13,
    marginBottom: 16,
  },
  chipGroupTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  presetsCol: {
    gap: 8,
    marginBottom: 16,
  },
  presetBtn: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  presetText: {
    fontSize: 14,
    fontWeight: '600',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  timeChip: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  timeChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  saveBtn: {
    height: 50,
    borderRadius: 25,
    backgroundColor: '#FE2E31',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
