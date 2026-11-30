import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { RootStackParamList } from '../../types/navigation.types';
import { WeeklyLeaderboardResponse } from '../../types/community.types';
import { useAppPreferences } from '../../context/PreferencesContext';
import { communityService } from '../../services/community.service';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { UserAvatar } from '../../components/common/UserAvatar';

type Props = NativeStackScreenProps<RootStackParamList, 'WeeklyLeaderboard'>;

export const WeeklyLeaderboardScreen: React.FC<Props> = ({ navigation }) => {
  const { themeColors, t } = useAppPreferences();
  const [data, setData] = useState<WeeklyLeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadLeaderboard = useCallback(async () => {
    try {
      const res = await communityService.getWeeklyLeaderboard();
      if (res.success && res.data) setData(res.data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadLeaderboard();
    }, [loadLeaderboard])
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      <ScreenHeader title={t('leaderboardTitle')} />

      {loading && !refreshing ? (
        <View style={styles.loaderBox}>
          <ActivityIndicator size="large" color="#FE2E31" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadLeaderboard();
              }}
            />
          }
        >
          {data ? (
            <>
              <View
                style={[
                  styles.summaryBanner,
                  {
                    backgroundColor: themeColors.primarySoft,
                    borderColor: themeColors.primaryBorder,
                  },
                ]}
              >
                <Text style={[styles.summaryEyebrow, { color: '#FE2E31' }]}>
                  YOUR STANDING THIS WEEK
                </Text>
                <Text style={[styles.summaryMain, { color: themeColors.textHeading }]}>
                  {data.summaryText}
                </Text>
              </View>

              <View style={{ gap: 10 }}>
                {data.entries.map((entry) => (
                  <TouchableOpacity
                    key={entry.userId}
                    style={[
                      styles.entryRow,
                      {
                        backgroundColor: entry.isMe
                          ? themeColors.primarySoft
                          : themeColors.surface,
                        borderColor: entry.isMe
                          ? themeColors.primaryBorder
                          : themeColors.border,
                      },
                    ]}
                    onPress={() =>
                      navigation.navigate('UserProfile', { userId: entry.userId })
                    }
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.rankBadge,
                        { color: entry.rank <= 3 ? '#FE2E31' : themeColors.textMuted },
                      ]}
                    >
                      #{entry.rank}
                    </Text>
                    <UserAvatar avatarUrl={entry.avatarUrl} name={entry.name} size={40} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.nameText, { color: themeColors.textHeading }]}>
                        {entry.name} {entry.isMe ? '(You)' : ''}
                      </Text>
                      <Text style={[styles.subText, { color: themeColors.textMuted }]}>
                        @{entry.username} · Level {entry.level}
                      </Text>
                    </View>
                    <Text style={[styles.pointsText, { color: themeColors.textHeading }]}>
                      {entry.points.toLocaleString()} pts
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          ) : null}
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
    gap: 16,
  },
  summaryBanner: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 4,
  },
  summaryEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  summaryMain: {
    fontSize: 19,
    fontWeight: '700',
  },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  rankBadge: {
    fontSize: 15,
    fontWeight: '800',
    width: 34,
  },
  nameText: {
    fontSize: 15,
    fontWeight: '700',
  },
  subText: {
    fontSize: 12,
  },
  pointsText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
