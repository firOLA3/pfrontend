import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../types/navigation.types';
import { useAuth } from '../../context/AuthContext';
import { useAppPreferences } from '../../context/PreferencesContext';
import { userService } from '../../services/user.service';
import { healthService, HealthSyncResult } from '../../services/health.service';
import { ArrowRightIcon, DevicesIcon } from '../../components/icons';
import { colors, spacing } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'ConnectedDevices'>;

export const ConnectedDevicesScreen: React.FC<Props> = ({ navigation }) => {
  const { user, updateUser } = useAuth();
  const { themeColors, t } = useAppPreferences();

  const isIos = Platform.OS === 'ios';
  const platformHealthName = isIos ? 'Apple Health' : 'Health Connect';

  const defaultDevices = {
    appleHealth: isIos,
    googleFit: !isIos,
    readSteps: true,
    readCalories: true,
    readWeight: false,
    readHeartRate: false,
    writeWorkouts: true,
    lastSyncDate: new Date().toISOString(),
  };

  const [devices, setDevices] = useState({
    ...defaultDevices,
    ...(user?.devices || {}),
  });

  const [isSyncing, setIsSyncing] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [healthSnapshot, setHealthSnapshot] = useState<HealthSyncResult | null>(null);

  const isConnected = isIos ? devices.appleHealth : devices.googleFit;

  useEffect(() => {
    if (!isIos && devices.googleFit) {
      healthService
        .syncHealthMetrics(devices, { promptPermissions: false })
        .then((res) => {
          if (res.available) {
            setHealthSnapshot(res);
          }
        })
        .catch(() => {});
    }
  }, []);

  const persistChange = async (updated: typeof devices) => {
    try {
      setIsUpdating(true);
      const res = await userService.updateDevices(updated);
      if (res.success && res.data) {
        updateUser({ devices: res.data as any });
      }
    } catch {
      // Quiet fallback
    } finally {
      setIsUpdating(false);
    }
  };

  const toggleConnection = async () => {
    const nextState = !isConnected;
    const updated = {
      ...devices,
      appleHealth: isIos ? nextState : false,
      googleFit: !isIos ? nextState : false,
    };
    setDevices(updated);
    await persistChange(updated);

    if (nextState && !isIos) {
      const res = await healthService.syncHealthMetrics(updated, { promptPermissions: true });
      if (res.available) {
        setHealthSnapshot(res);
      } else if (res.providerMissing) {
        Alert.alert(
          'Health Connect Required',
          res.message || 'Install Google Health Connect from Play Store or Android Settings.',
          [
            { text: 'OK', style: 'cancel' },
            { text: 'Open Settings', onPress: () => healthService.openSettings() },
          ]
        );
      }
    } else if (!nextState) {
      setHealthSnapshot(null);
    }
  };

  const togglePermission = async (key: keyof typeof devices) => {
    const nextVal = !devices[key];
    const updated = {
      ...devices,
      [key]: nextVal,
    };
    setDevices(updated);
    await persistChange(updated);

    if (nextVal && !isIos && isConnected) {
      const res = await healthService.syncHealthMetrics(updated, { promptPermissions: true });
      if (res.available) {
        setHealthSnapshot(res);
      }
    }
  };

  const handleSyncNow = async () => {
    try {
      setIsSyncing(true);
      if (!isIos) {
        const res = await healthService.syncHealthMetrics(devices, { promptPermissions: true });
        if (!res.available) {
          Alert.alert(
            res.providerMissing ? 'Health Connect Needed' : 'Health Connect Unavailable',
            res.message || 'Unable to connect to Android Health Connect on this device.',
            res.providerMissing
              ? [
                  { text: 'OK', style: 'cancel' },
                  { text: 'Open Settings', onPress: () => healthService.openSettings() },
                ]
              : undefined
          );
          return;
        }
        setHealthSnapshot(res);

        const updated = {
          ...devices,
          lastSyncDate: new Date().toISOString(),
        };
        setDevices(updated);
        await persistChange(updated);

        const summaryParts: string[] = [];
        if (typeof res.stepsToday === 'number') {
          summaryParts.push(`${res.stepsToday.toLocaleString()} steps`);
        }
        if (typeof res.activeCaloriesToday === 'number') {
          summaryParts.push(`${res.activeCaloriesToday.toLocaleString()} kcal`);
        }
        if (typeof res.averageHeartRate === 'number') {
          summaryParts.push(`${res.averageHeartRate} BPM avg`);
        }
        if (typeof res.latestWeightKg === 'number') {
          summaryParts.push(`${res.latestWeightKg} kg`);
        }

        Alert.alert(
          'Health Connect Synced',
          summaryParts.length > 0
            ? `Today’s synced metrics: ${summaryParts.join(' · ')}.`
            : 'Health Connect permissions are active cleanly.'
        );
        return;
      }

      const updated = {
        ...devices,
        lastSyncDate: new Date().toISOString(),
      };
      setDevices(updated);
      await persistChange(updated);
      Alert.alert('Health Sync Complete', `${platformHealthName} preferences saved.`);
    } catch {
      Alert.alert('Sync Error', 'Could not sync health metrics at this time.');
    } finally {
      setIsSyncing(false);
    }
  };

  const formatLastSync = (dateStr?: string) => {
    if (!dateStr) return 'Just now';
    const date = new Date(dateStr);
    const minsAgo = Math.floor((Date.now() - date.getTime()) / 60000);
    if (minsAgo < 1) return 'Just now';
    if (minsAgo === 1) return '1 min ago';
    if (minsAgo < 60) return `${minsAgo} min ago`;
    return date.toLocaleDateString();
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      {/* Top Header */}
      <View style={[styles.header, { borderBottomColor: themeColors.border }]}>
        <TouchableOpacity
          style={[styles.backButton, { backgroundColor: themeColors.surfaceSecondary }]}
          onPress={() => {
            if (navigation.canGoBack()) {
              navigation.goBack();
            } else {
              navigation.navigate('Main');
            }
          }}
          activeOpacity={0.7}
        >
          <View style={{ transform: [{ rotate: '180deg' }] }}>
            <ArrowRightIcon size={20} color={themeColors.textHeading} />
          </View>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: themeColors.textHeading }]}>
          {t('connectedDevicesTitle')}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Apple Health / Google Fit Card (Figma #2420:343) */}
        <View
          style={[
            styles.deviceCard,
            { backgroundColor: themeColors.surface, borderColor: themeColors.border },
          ]}
        >
          {/* Card Top Row */}
          <View style={styles.cardHeader}>
            <View style={[styles.deviceIconCircle, { backgroundColor: themeColors.primarySoft }]}>
              <DevicesIcon size={22} color="#FE2E31" />
            </View>
            <View style={styles.deviceInfoCol}>
              <Text style={[styles.deviceName, { color: themeColors.textHeading }]}>
                {platformHealthName}
              </Text>
              <Text style={[styles.deviceStatus, { color: themeColors.textSecondary }]}>
                {isConnected
                  ? `Connected · Last synced ${formatLastSync(devices.lastSyncDate)}`
                  : 'Disconnected'}
              </Text>
            </View>
            <TouchableOpacity
              style={[
                styles.connectBtn,
                isConnected
                  ? { backgroundColor: themeColors.primarySoft }
                  : styles.activeConnectBtn,
              ]}
              onPress={toggleConnection}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.connectBtnText,
                  isConnected ? styles.disconnectBtnText : styles.activeConnectBtnText,
                ]}
              >
                {isConnected ? 'Disconnect' : 'Connect'}
              </Text>
            </TouchableOpacity>
          </View>

          {isConnected && (
            <>
              <View style={[styles.cardDivider, { backgroundColor: themeColors.border }]} />

              {/* Permissions List */}
              <View style={styles.permissionsList}>
                {/* 1. Steps */}
                <View style={styles.permRow}>
                  <View style={styles.permTextCol}>
                    <Text style={[styles.permTitle, { color: themeColors.textHeading }]}>Steps</Text>
                    <Text style={[styles.permSub, { color: themeColors.textSecondary }]}>
                      Used for step goal and challenges
                    </Text>
                  </View>
                  <Switch
                    value={devices.readSteps}
                    onValueChange={() => togglePermission('readSteps')}
                    trackColor={{ false: themeColors.border, true: '#FE2E31' }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                {/* 2. Active Energy */}
                <View style={styles.permRow}>
                  <View style={styles.permTextCol}>
                    <Text style={[styles.permTitle, { color: themeColors.textHeading }]}>
                      Active energy
                    </Text>
                    <Text style={[styles.permSub, { color: themeColors.textSecondary }]}>
                      Fills your daily calorie ring
                    </Text>
                  </View>
                  <Switch
                    value={devices.readCalories}
                    onValueChange={() => togglePermission('readCalories')}
                    trackColor={{ false: themeColors.border, true: '#FE2E31' }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                {/* 3. Weight */}
                <View style={styles.permRow}>
                  <View style={styles.permTextCol}>
                    <Text style={[styles.permTitle, { color: themeColors.textHeading }]}>
                      Body weight
                    </Text>
                    <Text style={[styles.permSub, { color: themeColors.textSecondary }]}>
                      Track progress toward your target
                    </Text>
                  </View>
                  <Switch
                    value={devices.readWeight}
                    onValueChange={() => togglePermission('readWeight')}
                    trackColor={{ false: themeColors.border, true: '#FE2E31' }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                {/* 4. Heart Rate */}
                <View style={styles.permRow}>
                  <View style={styles.permTextCol}>
                    <Text style={[styles.permTitle, { color: themeColors.textHeading }]}>
                      Heart rate
                    </Text>
                    <Text style={[styles.permSub, { color: themeColors.textSecondary }]}>
                      Average BPM on workout summary
                    </Text>
                  </View>
                  <Switch
                    value={devices.readHeartRate}
                    onValueChange={() => togglePermission('readHeartRate')}
                    trackColor={{ false: themeColors.border, true: '#FE2E31' }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                {/* 5. Write Workouts */}
                <View style={styles.permRow}>
                  <View style={styles.permTextCol}>
                    <Text style={[styles.permTitle, { color: themeColors.textHeading }]}>
                      Save workouts to Health
                    </Text>
                    <Text style={[styles.permSub, { color: themeColors.textSecondary }]}>
                      Sync completed PulseFit sessions
                    </Text>
                  </View>
                  <Switch
                    value={devices.writeWorkouts}
                    onValueChange={() => togglePermission('writeWorkouts')}
                    trackColor={{ false: themeColors.border, true: '#FE2E31' }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              </View>

              {/* Live Health Snapshot (Android Health Connect) */}
              {!isIos && healthSnapshot?.available ? (
                <View
                  style={[
                    styles.snapshotRow,
                    { backgroundColor: themeColors.primarySoft, borderColor: themeColors.primaryBorder },
                  ]}
                >
                  {typeof healthSnapshot.stepsToday === 'number' ? (
                    <View style={styles.snapshotItem}>
                      <Text style={styles.snapshotVal}>{healthSnapshot.stepsToday.toLocaleString()}</Text>
                      <Text style={[styles.snapshotLabel, { color: themeColors.textMuted }]}>Steps today</Text>
                    </View>
                  ) : null}
                  {typeof healthSnapshot.activeCaloriesToday === 'number' ? (
                    <View style={styles.snapshotItem}>
                      <Text style={styles.snapshotVal}>{healthSnapshot.activeCaloriesToday}</Text>
                      <Text style={[styles.snapshotLabel, { color: themeColors.textMuted }]}>Active kcal</Text>
                    </View>
                  ) : null}
                  {typeof healthSnapshot.averageHeartRate === 'number' ? (
                    <View style={styles.snapshotItem}>
                      <Text style={styles.snapshotVal}>{healthSnapshot.averageHeartRate}</Text>
                      <Text style={[styles.snapshotLabel, { color: themeColors.textMuted }]}>Avg BPM</Text>
                    </View>
                  ) : null}
                  {typeof healthSnapshot.latestWeightKg === 'number' ? (
                    <View style={styles.snapshotItem}>
                      <Text style={styles.snapshotVal}>{healthSnapshot.latestWeightKg} kg</Text>
                      <Text style={[styles.snapshotLabel, { color: themeColors.textMuted }]}>Weight</Text>
                    </View>
                  ) : null}
                </View>
              ) : null}

              {/* Sync Now Button */}
              <TouchableOpacity
                style={styles.syncBtn}
                onPress={handleSyncNow}
                disabled={isSyncing}
                activeOpacity={0.88}
              >
                {isSyncing ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.syncBtnText}>Sync now</Text>
                )}
              </TouchableOpacity>

              {!isIos ? (
                <TouchableOpacity
                  style={styles.manageHcLink}
                  onPress={() => healthService.openSettings()}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.manageHcText, { color: themeColors.textMuted }]}>
                    Manage permissions in Health Connect
                  </Text>
                </TouchableOpacity>
              ) : null}
            </>
          )}
        </View>

        {/* Section 2: Smart Scales Card */}
        <View
          style={[
            styles.deviceCard,
            { backgroundColor: themeColors.surface, borderColor: themeColors.border },
          ]}
        >
          <View style={styles.cardHeader}>
            <View style={[styles.deviceIconCircle, { backgroundColor: themeColors.surfaceSecondary }]}>
              <DevicesIcon size={22} color={themeColors.textMuted} />
            </View>
            <View style={styles.deviceInfoCol}>
              <Text style={[styles.deviceName, { color: themeColors.textHeading }]}>
                Smart scale
              </Text>
              <Text style={[styles.deviceStatus, { color: themeColors.textSecondary }]}>
                Log weight automatically
              </Text>
            </View>
            <Text style={[styles.notSetUpText, { color: themeColors.textMuted }]}>Not set up</Text>
          </View>

          <View style={[styles.cardDivider, { backgroundColor: themeColors.border }]} />

          <TouchableOpacity
            style={[
              styles.addScaleBtn,
              { backgroundColor: themeColors.surfaceSecondary, borderColor: themeColors.border },
            ]}
            onPress={() =>
              Alert.alert(
                'Add Smart Scale',
                'Connect Bluetooth scales or sync seamlessly through Apple Health and Google Fit.'
              )
            }
            activeOpacity={0.8}
          >
            <Text style={[styles.addScaleBtnText, { color: themeColors.textHeading }]}>
              Add a scale
            </Text>
          </TouchableOpacity>
        </View>

        {/* Footer Link */}
        <TouchableOpacity
          style={styles.footerLink}
          activeOpacity={0.7}
          onPress={() =>
            Alert.alert(
              'Health App Settings',
              `Open your device's Settings > Privacy > Health to configure fine-grained permissions.`
            )
          }
        >
          <Text style={styles.footerLinkText}>Manage in the Health app</Text>
        </TouchableOpacity>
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
    borderBottomWidth: 0.8,
    borderBottomColor: '#F0F0F0',
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111111',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
  },
  deviceCard: {
    backgroundColor: '#FFFBFB',
    borderRadius: 16,
    borderWidth: 0.8,
    borderColor: 'rgba(254, 46, 49, 0.18)',
    padding: 16,
    marginBottom: 20,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  deviceIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFF0F0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  deviceInfoCol: {
    flex: 1,
  },
  deviceName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111111',
    marginBottom: 2,
  },
  deviceStatus: {
    fontSize: 12,
    color: '#777777',
  },
  connectBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  activeConnectBtn: {
    backgroundColor: '#FE2E31',
  },
  disconnectBtn: {
    backgroundColor: '#F5F5F5',
    borderWidth: 0.8,
    borderColor: '#E0E0E0',
  },
  connectBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  activeConnectBtnText: {
    color: '#FFFFFF',
  },
  disconnectBtnText: {
    color: '#666666',
  },
  notSetUpText: {
    fontSize: 12,
    color: '#999999',
    fontWeight: '500',
  },
  cardDivider: {
    height: 0.8,
    backgroundColor: 'rgba(254, 46, 49, 0.1)',
    marginVertical: 14,
  },
  permissionsList: {
    gap: 14,
    marginBottom: 16,
  },
  permRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  permTextCol: {
    flex: 1,
    paddingRight: 12,
  },
  permTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: '#111111',
    marginBottom: 2,
  },
  permSub: {
    fontSize: 11,
    color: '#888888',
  },
  syncBtn: {
    width: '100%',
    height: 44,
    backgroundColor: '#FE2E31',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  snapshotRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 14,
  },
  snapshotItem: {
    minWidth: 72,
  },
  snapshotVal: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FE2E31',
  },
  snapshotLabel: {
    fontSize: 11,
  },
  manageHcLink: {
    alignSelf: 'center',
    paddingTop: 12,
  },
  manageHcText: {
    fontSize: 12,
    fontWeight: '500',
    textDecorationLine: 'underline',
  },
  syncBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  addScaleBtn: {
    width: '100%',
    height: 44,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#EAEAEA',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addScaleBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111111',
  },
  footerLink: {
    alignSelf: 'center',
    marginTop: 10,
    paddingVertical: 10,
  },
  footerLinkText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FE2E31',
  },
});
