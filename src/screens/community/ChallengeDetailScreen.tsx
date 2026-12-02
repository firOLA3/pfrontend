import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { RootStackParamList } from '../../types/navigation.types';
import { ChallengeDetail } from '../../types/community.types';
import { useAuth } from '../../context/AuthContext';
import { useAppPreferences } from '../../context/PreferencesContext';
import { communityService } from '../../services/community.service';
import { healthService } from '../../services/health.service';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { UserAvatar } from '../../components/common/UserAvatar';

type Props = NativeStackScreenProps<RootStackParamList, 'ChallengeDetail'>;

export const ChallengeDetailScreen: React.FC<Props> = ({ navigation, route }) => {
  const { slug } = route.params;
  const { user } = useAuth();
  const { themeColors, t } = useAppPreferences();

  const [challenge, setChallenge] = useState<ChallengeDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const loadDetail = useCallback(async () => {
    try {
      setLoading(true);
      const res = await communityService.getChallengeDetail(slug);
      if (res.success && res.data) {
        setChallenge(res.data);
      }
    } catch (err: any) {
      Alert.alert('Challenge Unavailable', err?.message || 'Could not load challenge details.');
      if (navigation.canGoBack()) navigation.goBack();
    } finally {
      setLoading(false);
    }
  }, [slug, navigation]);

  useFocusEffect(
    useCallback(() => {
      loadDetail();
    }, [loadDetail])
  );

  const handleJoinOrLeave = async () => {
    if (!challenge || busy) return;
    if (challenge.joined) {
      Alert.alert(
        'Leave challenge?',
        'Your health metrics stay private and you can rejoin at any time.',
        [
          { text: 'Stay', style: 'cancel' },
          {
            text: 'Leave',
            style: 'destructive',
            onPress: async () => {
              try {
                setBusy(true);
                const res = await communityService.leaveChallenge(challenge.slug);
                if (res.success) {
                  await loadDetail();
                }
              } finally {
                setBusy(false);
              }
            },
          },
        ]
      );
      return;
    }

    try {
      setBusy(true);
      const res = await communityService.joinChallenge(challenge.slug);
      if (res.success) {
        await loadDetail();
      }
    } catch (err: any) {
      Alert.alert('Could Not Join', err?.message || 'Unable to join challenge.');
    } finally {
      setBusy(false);
    }
  };

  const handleCheckIn = async () => {
    if (!challenge || busy) return;

    if (challenge.type === 'steps') {
      const stepsConnected =
        user?.devices?.readSteps && (user?.devices?.appleHealth || user?.devices?.googleFit);
      if (!stepsConnected) {
        Alert.alert(
          'Connect Health Steps',
          'Step challenges require synced Health Connect or Apple Health activity (manual steps cannot be scored). Open Connected Devices?',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Connected Devices',
              onPress: () => navigation.navigate('ConnectedDevices'),
            },
          ]
        );
        return;
      }

      if (Platform.OS !== 'android') {
        Alert.alert(
          'HealthKit Not Linked',
          'Automated iOS HealthKit step verification requires an Apple HealthKit build.'
        );
        return;
      }

      try {
        setBusy(true);
        const stepsRes = await healthService.getTodayStepsForChallenge();
        if (!stepsRes.ok) {
          Alert.alert(
            'Health Connect Sync Needed',
            stepsRes.message || 'Unable to read steps from Android Health Connect.',
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Connected Devices',
                onPress: () => navigation.navigate('ConnectedDevices'),
              },
            ]
          );
          return;
        }

        const res = await communityService.checkInChallenge(challenge.slug, {
          value: stepsRes.steps,
          source: 'health_connect',
        });
        Alert.alert('Check-In Complete', res.message);
        await loadDetail();
      } catch (err: any) {
        Alert.alert('Check-In', err?.message || 'Unable to log steps.');
      } finally {
        setBusy(false);
      }
      return;
    }

    try {
      setBusy(true);
      const res = await communityService.checkInChallenge(challenge.slug, {
        value: challenge.goalValue,
        source: 'workout_session',
      });
      Alert.alert('Check-In Complete', res.message);
      await loadDetail();
    } catch (err: any) {
      Alert.alert('Check-In', err?.message || 'Unable to check in today.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      <ScreenHeader title={t('challengesTitle')} />

      {loading || !challenge ? (
        <View style={styles.loaderBox}>
          <ActivityIndicator size="large" color="#FE2E31" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Red Hero Card (Figma #2362:2768) */}
          <LinearGradient
            colors={['#FE2E31', '#D4161A']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroCard}
          >
            <Text style={styles.heroEyebrow}>CHALLENGE · ACTIVE</Text>
            <Text style={styles.heroTitle}>{challenge.title}</Text>
            <Text style={styles.heroDates}>{challenge.dateLabel}</Text>
          </LinearGradient>

          {/* Stat Pair Cards (Figma #2362:2777) */}
          <View style={styles.statsRow}>
            <View
              style={[
                styles.statCard,
                { backgroundColor: themeColors.surface, borderColor: themeColors.border },
              ]}
            >
              <Text style={[styles.statLabel, { color: themeColors.textMuted }]}>Joined</Text>
              <Text style={[styles.statValue, { color: themeColors.textHeading }]}>
                {challenge.participantCount.toLocaleString()}
              </Text>
            </View>

            <View
              style={[
                styles.statCard,
                { backgroundColor: themeColors.surface, borderColor: themeColors.border },
              ]}
            >
              <Text style={[styles.statLabel, { color: themeColors.textMuted }]}>Goal</Text>
              <Text style={[styles.statValue, { color: themeColors.textHeading }]}>
                {challenge.goalUnit}
              </Text>
            </View>
          </View>

          {/* How it works (Figma #2362:2792) */}
          <View style={styles.sectionBlock}>
            <Text style={[styles.sectionTitle, { color: themeColors.textHeading }]}>
              How it works
            </Text>
            <Text style={[styles.rulesText, { color: themeColors.textMuted }]}>
              {challenge.rulesSummary}
            </Text>
          </View>

          {/* Daily Check-In Card when joined */}
          {challenge.joined ? (
            <View
              style={[
                styles.checkInCard,
                {
                  backgroundColor: themeColors.primarySoft,
                  borderColor: themeColors.primaryBorder,
                },
              ]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.checkInTitle, { color: themeColors.textHeading }]}>
                  Your score: {challenge.myPoints} pts
                </Text>
                <Text style={[styles.checkInSub, { color: themeColors.textMuted }]}>
                  {challenge.checkedInToday
                    ? 'Today’s goal has already been recorded.'
                    : challenge.type === 'steps'
                      ? 'Sync 10,000+ health steps today to score.'
                      : 'Check in after hitting today’s workout goal.'}
                </Text>
              </View>
              {!challenge.checkedInToday ? (
                <TouchableOpacity
                  style={styles.checkInBtn}
                  onPress={handleCheckIn}
                  disabled={busy}
                >
                  <Text style={styles.checkInBtnText}>Check in</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          {/* Top Participants (Figma #2362:2799) */}
          <View style={styles.sectionBlock}>
            <Text style={[styles.sectionTitle, { color: themeColors.textHeading }]}>
              Top participants
            </Text>
            <View style={{ gap: 10 }}>
              {challenge.topParticipants.map((p) => (
                <TouchableOpacity
                  key={p.userId}
                  style={[
                    styles.participantRow,
                    {
                      backgroundColor: p.isMe ? themeColors.primarySoft : themeColors.surface,
                      borderColor: p.isMe ? themeColors.primaryBorder : themeColors.border,
                    },
                  ]}
                  onPress={() => navigation.navigate('UserProfile', { userId: p.userId })}
                  activeOpacity={0.8}
                >
                  <Text style={styles.rankText}>#{p.rank}</Text>
                  <UserAvatar avatarUrl={p.avatarUrl} name={p.name} size={38} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.participantName, { color: themeColors.textHeading }]}>
                      {p.name} {p.isMe ? '(You)' : ''}
                    </Text>
                    <Text style={[styles.participantHandle, { color: themeColors.textMuted }]}>
                      @{p.username}
                    </Text>
                  </View>
                  <Text style={[styles.ptsText, { color: themeColors.textHeading }]}>
                    {p.points} pts
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Primary Join / Leave Button (Figma #2392:3917) */}
          <TouchableOpacity
            style={[
              styles.primaryBtn,
              challenge.joined && {
                backgroundColor: themeColors.surface,
                borderWidth: 1.5,
                borderColor: themeColors.border,
              },
            ]}
            onPress={handleJoinOrLeave}
            disabled={busy}
            activeOpacity={0.88}
          >
            {busy ? (
              <ActivityIndicator size="small" color={challenge.joined ? '#FE2E31' : '#FFFFFF'} />
            ) : (
              <Text
                style={[
                  styles.primaryBtnText,
                  challenge.joined && { color: themeColors.textHeading },
                ]}
              >
                {challenge.joined ? 'Leave challenge' : 'Join challenge'}
              </Text>
            )}
          </TouchableOpacity>

          <Text style={[styles.privacyNote, { color: themeColors.textMuted }]}>
            You can leave any time. Your steps stay private.
          </Text>
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  loaderBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 40,
    gap: 18,
  },
  heroCard: {
    borderRadius: 20,
    padding: 20,
    gap: 6,
  },
  heroEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFE0E0',
    letterSpacing: 0.7,
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroDates: {
    fontSize: 13,
    color: '#FFCBCC',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 4,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
  },
  sectionBlock: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  rulesText: {
    fontSize: 14,
    lineHeight: 21,
  },
  checkInCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  checkInTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  checkInSub: {
    fontSize: 12,
    lineHeight: 17,
  },
  checkInBtn: {
    backgroundColor: '#FE2E31',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
  },
  checkInBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  participantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  rankText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FE2E31',
    width: 28,
  },
  participantName: {
    fontSize: 14,
    fontWeight: '700',
  },
  participantHandle: {
    fontSize: 12,
  },
  ptsText: {
    fontSize: 14,
    fontWeight: '700',
  },
  primaryBtn: {
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FE2E31',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  privacyNote: {
    fontSize: 12,
    textAlign: 'center',
  },
});
