import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { RootStackParamList } from '../../types/navigation.types';
import { CommunityPost, PublicUserProfile } from '../../types/community.types';
import { useAppPreferences } from '../../context/PreferencesContext';
import { communityService } from '../../services/community.service';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { UserAvatar } from '../../components/common/UserAvatar';
import { PostCard } from '../../components/community/PostCard';
import { SafetyActionSheet } from '../../components/community/SafetyActionSheet';
import { MoreDotsIcon } from '../../components/icons';

type Props = NativeStackScreenProps<RootStackParamList, 'UserProfile'>;

export const UserProfileScreen: React.FC<Props> = ({ navigation, route }) => {
  const { userId } = route.params;
  const { themeColors } = useAppPreferences();

  const [profile, setProfile] = useState<PublicUserProfile | null>(null);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [followBusy, setFollowBusy] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true);
      const res = await communityService.getUserProfile(userId);
      if (res.success && res.data) {
        setProfile(res.data.profile);
        setPosts(res.data.posts);
      }
    } catch (err: any) {
      Alert.alert('Profile Unavailable', err?.message || 'Unable to view this profile.');
      if (navigation.canGoBack()) navigation.goBack();
    } finally {
      setLoading(false);
    }
  }, [userId, navigation]);

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile])
  );

  const handleToggleFollow = async () => {
    if (!profile || followBusy) return;
    try {
      setFollowBusy(true);
      const res = profile.isFollowing
        ? await communityService.unfollowUser(profile.id)
        : await communityService.followUser(profile.id);
      if (res.success && res.data) {
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                isFollowing: res.data.isFollowing,
                followersCount: res.data.followersCount,
              }
            : prev
        );
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not update follow status.');
    } finally {
      setFollowBusy(false);
    }
  };

  const handleLikePost = async (post: CommunityPost) => {
    const nextLiked = !post.likedByMe;
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? {
              ...p,
              likedByMe: nextLiked,
              likeCount: Math.max(0, p.likeCount + (nextLiked ? 1 : -1)),
            }
          : p
      )
    );
    try {
      const res = await communityService.togglePostLike(post.id, nextLiked ? 'like' : 'unlike');
      if (res.success && res.data) {
        setPosts((prev) =>
          prev.map((p) =>
            p.id === post.id
              ? { ...p, likedByMe: res.data.liked, likeCount: res.data.likeCount }
              : p
          )
        );
      }
    } catch {}
  };

  const formatStatCount = (val: number) =>
    val >= 1000 ? `${(val / 1000).toFixed(1)}k` : String(val);

  const goBackSafely = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('Main');
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      <ScreenHeader
        rightElement={
          profile && !profile.isSelf ? (
            <TouchableOpacity
              onPress={() => setSheetOpen(true)}
              style={styles.menuIconBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <MoreDotsIcon size={20} color={themeColors.textHeading} />
            </TouchableOpacity>
          ) : null
        }
      />

      {loading || !profile ? (
        <View style={styles.loaderBox}>
          <ActivityIndicator size="large" color="#FE2E31" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Avatar, Name, Bio Hero (Figma #2362:2841) */}
          <View style={styles.heroCenter}>
            <UserAvatar
              avatarUrl={profile.avatarUrl}
              name={profile.name}
              size={90}
              variant="primary"
            />
            <Text style={[styles.nameTitle, { color: themeColors.textHeading }]}>
              {profile.name}
            </Text>
            <Text style={[styles.handleSub, { color: themeColors.textMuted }]}>
              @{profile.username} · Level {profile.level}
            </Text>
            {profile.bio ? (
              <Text style={[styles.bioText, { color: themeColors.textHeading }]}>
                {profile.bio}
              </Text>
            ) : null}
          </View>

          {/* 3 Stat Cards (Figma #2362:2886–2900) */}
          <View style={styles.statsRow}>
            <View
              style={[
                styles.statCard,
                { backgroundColor: themeColors.surface, borderColor: themeColors.border },
              ]}
            >
              <Text style={[styles.statValue, { color: themeColors.textHeading }]}>
                {formatStatCount(profile.workoutsCount)}
              </Text>
              <Text style={[styles.statLabel, { color: themeColors.textMuted }]}>Workouts</Text>
            </View>

            <View
              style={[
                styles.statCard,
                { backgroundColor: themeColors.surface, borderColor: themeColors.border },
              ]}
            >
              <Text style={[styles.statValue, { color: themeColors.textHeading }]}>
                {formatStatCount(profile.followersCount)}
              </Text>
              <Text style={[styles.statLabel, { color: themeColors.textMuted }]}>Followers</Text>
            </View>

            <View
              style={[
                styles.statCard,
                { backgroundColor: themeColors.surface, borderColor: themeColors.border },
              ]}
            >
              <Text style={[styles.statValue, { color: themeColors.textHeading }]}>
                {formatStatCount(profile.followingCount)}
              </Text>
              <Text style={[styles.statLabel, { color: themeColors.textMuted }]}>Following</Text>
            </View>
          </View>

          {/* Follow CTA (Figma #2432:824) */}
          {!profile.isSelf ? (
            <TouchableOpacity
              style={[
                styles.followBtn,
                profile.isFollowing && {
                  backgroundColor: themeColors.surface,
                  borderWidth: 1.5,
                  borderColor: themeColors.border,
                },
              ]}
              onPress={handleToggleFollow}
              disabled={followBusy}
              activeOpacity={0.85}
            >
              {followBusy ? (
                <ActivityIndicator size="small" color={profile.isFollowing ? '#FE2E31' : '#FFFFFF'} />
              ) : (
                <Text
                  style={[
                    styles.followBtnText,
                    profile.isFollowing && { color: themeColors.textHeading },
                  ]}
                >
                  {profile.isFollowing ? 'Following' : 'Follow'}
                </Text>
              )}
            </TouchableOpacity>
          ) : null}

          <Text style={[styles.sectionTitle, { color: themeColors.textHeading }]}>Posts</Text>
          {posts.length === 0 ? (
            <Text style={[styles.emptyPostsText, { color: themeColors.textMuted }]}>
              No posts to display yet.
            </Text>
          ) : (
            <View style={{ gap: 14 }}>
              {posts.map((p) => (
                <PostCard
                  key={p.id}
                  post={p}
                  onPressPost={(postItem) =>
                    navigation.navigate('PostDetail', { postId: postItem.id })
                  }
                  onPressLike={handleLikePost}
                />
              ))}
            </View>
          )}
        </ScrollView>
      )}

      <SafetyActionSheet
        visible={sheetOpen}
        target={
          profile
            ? {
                type: 'user',
                userId: profile.id,
                userName: profile.name,
                userHandle: profile.username,
                isOwn: profile.isSelf,
              }
            : null
        }
        onClose={() => setSheetOpen(false)}
        onUserMuted={goBackSafely}
        onUserBlocked={goBackSafely}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  menuIconBtn: {
    padding: 6,
  },
  loaderBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 40,
  },
  heroCenter: {
    alignItems: 'center',
    gap: 6,
    marginBottom: 22,
  },
  nameTitle: {
    fontSize: 24,
    fontWeight: '700',
    marginTop: 8,
  },
  handleSub: {
    fontSize: 14,
  },
  bioText: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 4,
    maxWidth: 280,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 18,
  },
  statCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 14,
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
  },
  statLabel: {
    fontSize: 12,
  },
  followBtn: {
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FE2E31',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  followBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 12,
  },
  emptyPostsText: {
    fontSize: 14,
  },
});
