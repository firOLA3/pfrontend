import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps, useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { MainTabParamList, RootStackParamList } from '../../types/navigation.types';
import {
  ChallengeSummary,
  CommunityPost,
  WeeklyLeaderboardResponse,
} from '../../types/community.types';
import { communityService } from '../../services/community.service';
import { useAppPreferences } from '../../context/PreferencesContext';
import { FadeSlideIn, ScalePressable, SkeletonCardList } from '../../components/common/Motion';
import { hapticMedium, hapticSelect, hapticSuccess } from '../../utils/haptics.util';
import { getMemoryCache, getPersistentCache, setCache } from '../../utils/cache.util';
import { PostCard } from '../../components/community/PostCard';
import { SafetyActionSheet } from '../../components/community/SafetyActionSheet';
import { UserAvatar } from '../../components/common/UserAvatar';
import {
  ArrowRightIcon,
  CommentIcon,
  FlagChallengeIcon,
  HeartIcon,
  InviteFriendsIcon,
  PlusIcon,
} from '../../components/icons';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Community'>,
  NativeStackScreenProps<RootStackParamList>
>;

type SubTab = 'for_you' | 'following' | 'challenges';

export const CommunityScreen: React.FC<Props> = ({ navigation, route }) => {
  const { themeColors, t } = useAppPreferences();
  const [activeTab, setActiveTab] = useState<SubTab>(route.params?.initialSubTab || 'for_you');

  const initialFeed = getMemoryCache<CommunityPost[]>(`community_feed_${route.params?.initialSubTab || 'for_you'}`);
  const initialChallenges = getMemoryCache<ChallengeSummary[]>('community_challenges');

  const [posts, setPosts] = useState<CommunityPost[]>(() => initialFeed ?? []);
  const [trending, setTrending] = useState<CommunityPost[]>(
    () => getMemoryCache<CommunityPost[]>('community_trending') ?? []
  );
  const [challenges, setChallenges] = useState<ChallengeSummary[]>(() => initialChallenges ?? []);
  const [leaderboard, setLeaderboard] = useState<WeeklyLeaderboardResponse | null>(
    () => getMemoryCache<WeeklyLeaderboardResponse>('community_leaderboard')
  );

  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(!(initialFeed || initialChallenges));
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [connectionNotice, setConnectionNotice] = useState<string | null>(null);
  const hasContentRef = useRef(Boolean(initialFeed?.length || initialChallenges?.length));

  const [sheetPost, setSheetPost] = useState<CommunityPost | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const [cachedFeed, cachedTrending, cachedChallenges, cachedLb] = await Promise.all([
        getPersistentCache<CommunityPost[]>(`community_feed_${activeTab}`),
        getPersistentCache<CommunityPost[]>('community_trending'),
        getPersistentCache<ChallengeSummary[]>('community_challenges'),
        getPersistentCache<WeeklyLeaderboardResponse>('community_leaderboard'),
      ]);
      if (!active) return;
      if (cachedFeed?.length) {
        setPosts((prev) => (prev.length > 0 ? prev : cachedFeed));
        setLoading(false);
      }
      if (cachedTrending?.length) setTrending((prev) => (prev.length > 0 ? prev : cachedTrending));
      if (cachedChallenges?.length) {
        setChallenges((prev) => (prev.length > 0 ? prev : cachedChallenges));
        setLoading(false);
      }
      if (cachedLb) setLeaderboard((prev) => prev || cachedLb);
    })();
    return () => {
      active = false;
    };
  }, [activeTab]);

  useEffect(() => {
    hasContentRef.current =
      posts.length > 0 || trending.length > 0 || challenges.length > 0;
  }, [posts.length, trending.length, challenges.length]);

  useEffect(() => {
    if (route.params?.initialSubTab) {
      setActiveTab(route.params.initialSubTab);
    }
  }, [route.params?.initialSubTab]);

  const loadData = useCallback(
    async (tabToLoad: SubTab, pageNum = 1, append = false) => {
      try {
        if (!append && pageNum === 1 && !hasContentRef.current) setLoading(true);
        setConnectionNotice(null);
        if (tabToLoad === 'challenges') {
          const [chRes, lbRes] = await Promise.all([
            communityService.getChallenges(),
            communityService.getWeeklyLeaderboard(),
          ]);
          if (chRes.success) {
            setChallenges(chRes.data);
            setCache('community_challenges', chRes.data);
          }
          if (lbRes.success) {
            setLeaderboard(lbRes.data);
            setCache('community_leaderboard', lbRes.data);
          }
          return;
        }

        const [feedRes, trendingRes, chRes, lbRes] = await Promise.all([
          communityService.getFeed(tabToLoad, pageNum, 10),
          pageNum === 1 ? communityService.getTrending(5) : Promise.resolve(null),
          pageNum === 1 ? communityService.getChallenges() : Promise.resolve(null),
          pageNum === 1 ? communityService.getWeeklyLeaderboard() : Promise.resolve(null),
        ]);

        if (feedRes?.success && feedRes.data) {
          setPosts((prev) =>
            append ? [...prev, ...feedRes.data.posts] : feedRes.data.posts
          );
          if (!append && pageNum === 1) {
            setCache(`community_feed_${tabToLoad}`, feedRes.data.posts);
          }
          setPage(feedRes.data.page);
          setHasMore(feedRes.data.hasMore);
        }
        if (trendingRes?.success) {
          setTrending(trendingRes.data);
          setCache('community_trending', trendingRes.data);
        }
        if (chRes?.success) {
          setChallenges(chRes.data);
          setCache('community_challenges', chRes.data);
        }
        if (lbRes?.success) {
          setLeaderboard(lbRes.data);
          setCache('community_leaderboard', lbRes.data);
        }
      } catch (err: any) {
        if (!append) {
          setConnectionNotice(
            err?.message || 'Unable to reach PulseFit server. Pull or tap to retry.'
          );
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    },
    []
  );

  useFocusEffect(
    useCallback(() => {
      loadData(activeTab, 1, false);
    }, [activeTab, loadData])
  );

  const handleRefresh = () => {
    setRefreshing(true);
    loadData(activeTab, 1, false);
  };

  const handleLoadMore = () => {
    if (activeTab === 'challenges' || loading || loadingMore || !hasMore) return;
    setLoadingMore(true);
    loadData(activeTab, page + 1, true);
  };

  const handleToggleLike = async (post: CommunityPost) => {
    const targetLiked = !post.likedByMe;
    const optimisticDelta = targetLiked ? 1 : -1;

    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? {
            ...p,
            likedByMe: targetLiked,
            likeCount: Math.max(0, p.likeCount + optimisticDelta),
          }
          : p
      )
    );

    try {
      const res = await communityService.togglePostLike(
        post.id,
        targetLiked ? 'like' : 'unlike'
      );
      if (res.success && res.data) {
        setPosts((prev) =>
          prev.map((p) =>
            p.id === post.id
              ? { ...p, likedByMe: res.data.liked, likeCount: res.data.likeCount }
              : p
          )
        );
      }
    } catch {
      loadData(activeTab, 1, false);
    }
  };

  const handleFeaturedJoin = async (challenge: ChallengeSummary) => {
    if (challenge.joined) {
      navigation.navigate('ChallengeDetail', { slug: challenge.slug });
      return;
    }
    try {
      const res = await communityService.joinChallenge(challenge.slug);
      if (res.success) {
        hapticSuccess();
        setChallenges((prev) =>
          prev.map((c) =>
            c.slug === challenge.slug
              ? {
                ...c,
                joined: true,
                participantCount: res.data.participantCount,
              }
              : c
          )
        );
        navigation.navigate('ChallengeDetail', { slug: challenge.slug });
      }
    } catch (err: any) {
      Alert.alert('Could Not Join', err?.message || 'Unable to join challenge.');
    }
  };

  const featuredChallenge = challenges.find((c) => c.isFeatured) || challenges[0];

  const renderFeedHeader = () => (
    <View style={styles.feedHeader}>
      {/* Featured Challenge Card (Figma #2430:565) */}
      {featuredChallenge ? (
        <LinearGradient
          colors={['#FE2E31', '#D4161A']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.featuredCard}
        >
          <Text style={styles.featuredEyebrow}>FEATURED CHALLENGE</Text>
          <Text style={styles.featuredTitle}>{featuredChallenge.title}</Text>
          <Text style={styles.featuredSub}>
            Join now and earn rewards. {featuredChallenge.participantCount.toLocaleString()} joined.
          </Text>
          <ScalePressable
            style={styles.featuredCta}
            pressedScale={0.95}
            haptic="medium"
            onPress={() => handleFeaturedJoin(featuredChallenge)}
          >
            <Text style={styles.featuredCtaText}>
              {featuredChallenge.joined ? 'View challenge' : 'Join challenge'}
            </Text>
          </ScalePressable>
        </LinearGradient>
      ) : null}

      {/* Trending Posts Carousel (Figma #2430:578) */}
      {trending.length > 0 ? (
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: themeColors.textHeading }]}>
              Trending posts
            </Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.trendingScroll}
          >
            {trending.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={[
                  styles.trendingCard,
                  { backgroundColor: themeColors.surface, borderColor: themeColors.border },
                ]}
                onPress={() => navigation.navigate('PostDetail', { postId: item.id })}
                activeOpacity={0.85}
              >
                <View style={styles.trendingAuthorRow}>
                  <UserAvatar
                    avatarUrl={item.author.avatarUrl}
                    name={item.author.name}
                    size={30}
                  />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[styles.trendingAuthorName, { color: themeColors.textHeading }]}
                      numberOfLines={1}
                    >
                      {item.author.name}
                    </Text>
                    <Text style={[styles.trendingTime, { color: themeColors.textMuted }]}>
                      {item.timeAgo}
                    </Text>
                  </View>
                </View>

                <Text
                  style={[styles.trendingBody, { color: themeColors.textHeading }]}
                  numberOfLines={2}
                >
                  {item.text}
                </Text>

                <View style={styles.trendingStatsRow}>
                  <View style={styles.trendingStat}>
                    <HeartIcon
                      size={13}
                      color={item.likedByMe ? '#FE2E31' : themeColors.textMuted}
                      filled={item.likedByMe}
                    />
                    <Text style={[styles.trendingStatText, { color: themeColors.textMuted }]}>
                      {item.likeCount}
                    </Text>
                  </View>
                  <View style={styles.trendingStat}>
                    <CommentIcon size={13} color={themeColors.textMuted} />
                    <Text style={[styles.trendingStatText, { color: themeColors.textMuted }]}>
                      {item.commentCount}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* Weekly Leaderboard Strip (Figma #2430:650) */}
      {leaderboard ? (
        <TouchableOpacity
          style={[
            styles.leaderboardCard,
            { backgroundColor: themeColors.surface, borderColor: themeColors.border },
          ]}
          onPress={() => navigation.navigate('WeeklyLeaderboard')}
          activeOpacity={0.85}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[styles.lbTitle, { color: themeColors.textHeading }]}>
              {leaderboard.weekLabel}
            </Text>
            <Text style={[styles.lbSubtitle, { color: themeColors.textMuted }]}>
              {leaderboard.summaryText}
            </Text>
          </View>
          <Text style={styles.lbViewLink}>View</Text>
        </TouchableOpacity>
      ) : null}

      <Text style={[styles.sectionTitle, { color: themeColors.textHeading, marginTop: 4 }]}>
        {activeTab === 'following' ? 'From people you follow' : 'Community feed'}
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      {/* Top Header (Figma #2430:721) */}
      <View style={styles.topHeader}>
        <Text style={[styles.headerTitle, { color: themeColors.textHeading }]}>
          {t('tabCommunity')}
        </Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={[styles.iconPillBtn, { backgroundColor: themeColors.primarySoft }]}
            onPress={() => navigation.navigate('FindFriends')}
            activeOpacity={0.75}
            accessibilityLabel="Find friends"
          >
            <InviteFriendsIcon size={20} color="#FE2E31" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.composeHeaderBtn}
            onPress={() => navigation.navigate('NewPost')}
            activeOpacity={0.85}
            accessibilityLabel="New post"
          >
            <PlusIcon size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Segmented Pill Tabs (Figma #2430:550) */}
      <View style={styles.tabsRow}>
        {(
          [
            { key: 'for_you', label: t('forYouTab') },
            { key: 'following', label: t('followingTab') },
            { key: 'challenges', label: t('challengesTab') },
          ] as Array<{ key: SubTab; label: string }>
        ).map((tab) => {
          const active = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[
                styles.tabPill,
                {
                  backgroundColor: active ? themeColors.primary : themeColors.surface,
                  borderColor: active ? themeColors.primary : themeColors.border,
                },
              ]}
              onPress={() => {
                hapticSelect();
                setActiveTab(tab.key);
              }}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.tabPillText,
                  { color: active ? '#FFFFFF' : themeColors.textHeading },
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {connectionNotice ? (
        <TouchableOpacity
          style={[
            styles.connectionBanner,
            { backgroundColor: themeColors.primarySoft, borderColor: themeColors.primaryBorder },
          ]}
          onPress={handleRefresh}
          activeOpacity={0.85}
        >
          <Text style={[styles.connectionBannerText, { color: themeColors.textHeading }]} numberOfLines={2}>
            {connectionNotice}
          </Text>
          <Text style={styles.connectionRetryText}>Retry</Text>
        </TouchableOpacity>
      ) : null}

      {loading && !refreshing && posts.length === 0 && challenges.length === 0 ? (
        <View style={{ paddingTop: 12 }}>
          <SkeletonCardList count={4} />
        </View>
      ) : activeTab === 'challenges' ? (
        <ScrollView
          contentContainerStyle={styles.challengesScroll}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
        >
          {leaderboard ? (
            <TouchableOpacity
              style={[
                styles.leaderboardCard,
                { backgroundColor: themeColors.surface, borderColor: themeColors.border },
              ]}
              onPress={() => navigation.navigate('WeeklyLeaderboard')}
              activeOpacity={0.85}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.lbTitle, { color: themeColors.textHeading }]}>
                  {leaderboard.weekLabel}
                </Text>
                <Text style={[styles.lbSubtitle, { color: themeColors.textMuted }]}>
                  {leaderboard.summaryText}
                </Text>
              </View>
              <Text style={styles.lbViewLink}>View</Text>
            </TouchableOpacity>
          ) : null}

          {challenges.map((c) => (
            <TouchableOpacity
              key={c.id}
              style={[
                styles.challengeListCard,
                { backgroundColor: themeColors.surface, borderColor: themeColors.border },
              ]}
              onPress={() => navigation.navigate('ChallengeDetail', { slug: c.slug })}
              activeOpacity={0.85}
            >
              <View style={styles.challengeTopRow}>
                <View style={[styles.challengeBadge, { backgroundColor: themeColors.primarySoft }]}>
                  <FlagChallengeIcon size={14} color="#FE2E31" />
                  <Text style={styles.challengeBadgeText}>
                    {c.joined ? `JOINED · ${c.myPoints} PTS` : 'ACTIVE'}
                  </Text>
                </View>
                <Text style={[styles.daysLeftText, { color: themeColors.textMuted }]}>
                  {c.daysRemaining} days left
                </Text>
              </View>

              <Text style={[styles.challengeTitle, { color: themeColors.textHeading }]}>
                {c.title}
              </Text>
              <Text style={[styles.challengeDesc, { color: themeColors.textMuted }]}>
                {c.description}
              </Text>

              <View style={styles.challengeFooterRow}>
                <Text style={[styles.challengeMeta, { color: themeColors.textMuted }]}>
                  {c.participantCount.toLocaleString()} joined · Goal: {c.goalUnit}
                </Text>
                <ArrowRightIcon size={16} color="#FE2E31" />
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={renderFeedHeader}
          renderItem={({ item }) => (
            <PostCard
              post={item}
              onPressPost={(p) => navigation.navigate('PostDetail', { postId: p.id })}
              onPressAuthor={(authorId) => navigation.navigate('UserProfile', { userId: authorId })}
              onPressLike={handleToggleLike}
              onPressMenu={(p) => setSheetPost(p)}
            />
          )}
          ItemSeparatorComponent={() => <View style={{ height: 14 }} />}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.4}
          ListFooterComponent={
            loadingMore ? (
              <ActivityIndicator size="small" color="#FE2E31" style={{ marginVertical: 18 }} />
            ) : undefined
          }
          ListEmptyComponent={
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: themeColors.surface, borderColor: themeColors.border },
              ]}
            >
              <Text style={[styles.emptyTitle, { color: themeColors.textHeading }]}>
                {activeTab === 'following' ? 'Follow friends to see their updates' : 'No posts yet'}
              </Text>
              <Text style={[styles.emptySub, { color: themeColors.textMuted }]}>
                {activeTab === 'following'
                  ? 'Search athletes, invite training buddies, or follow coaches.'
                  : 'Share your first workout milestone with the community!'}
              </Text>
              <TouchableOpacity
                style={styles.emptyCta}
                onPress={() =>
                  navigation.navigate(activeTab === 'following' ? 'FindFriends' : 'NewPost')
                }
              >
                <Text style={styles.emptyCtaText}>
                  {activeTab === 'following' ? 'Find friends' : 'Create post'}
                </Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}

      <SafetyActionSheet
        visible={Boolean(sheetPost)}
        target={
          sheetPost
            ? {
              type: 'post',
              postId: sheetPost.id,
              userId: sheetPost.author.id,
              userName: sheetPost.author.name,
              userHandle: sheetPost.author.username,
              isOwn: sheetPost.isOwnPost,
            }
            : null
        }
        onClose={() => setSheetPost(null)}
        onPostHidden={(postId) => {
          setPosts((prev) => prev.filter((p) => p.id !== postId));
          setTrending((prev) => prev.filter((p) => p.id !== postId));
        }}
        onPostDeleted={(postId) => {
          setPosts((prev) => prev.filter((p) => p.id !== postId));
          setTrending((prev) => prev.filter((p) => p.id !== postId));
        }}
        onUserMuted={(userId) => {
          setPosts((prev) => prev.filter((p) => p.author.id !== userId));
          setTrending((prev) => prev.filter((p) => p.author.id !== userId));
        }}
        onUserBlocked={(userId) => {
          setPosts((prev) => prev.filter((p) => p.author.id !== userId));
          setTrending((prev) => prev.filter((p) => p.author.id !== userId));
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 12,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconPillBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composeHeaderBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FE2E31',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 8,
    marginBottom: 14,
  },
  tabPill: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 22,
    borderWidth: 1,
  },
  tabPillText: {
    fontSize: 14,
    fontWeight: '600',
  },
  connectionBanner: {
    marginHorizontal: 20,
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  connectionBannerText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
  },
  connectionRetryText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FE2E31',
  },
  loaderBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 36,
  },
  feedHeader: {
    gap: 18,
    marginBottom: 14,
  },
  featuredCard: {
    borderRadius: 20,
    padding: 20,
  },
  featuredEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFE3E3',
    letterSpacing: 0.7,
    marginBottom: 6,
  },
  featuredTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  featuredSub: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.9)',
    marginBottom: 14,
  },
  featuredCta: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
  },
  featuredCtaText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FE2E31',
  },
  sectionBlock: {
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  trendingScroll: {
    gap: 12,
  },
  trendingCard: {
    width: 178,
    borderRadius: 16,
    borderWidth: 1,
    padding: 13,
    gap: 9,
  },
  trendingAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  trendingAuthorName: {
    fontSize: 13,
    fontWeight: '700',
  },
  trendingTime: {
    fontSize: 11,
  },
  trendingBody: {
    fontSize: 13,
    lineHeight: 18,
    minHeight: 36,
  },
  trendingStatsRow: {
    flexDirection: 'row',
    gap: 14,
  },
  trendingStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  trendingStatText: {
    fontSize: 12,
  },
  leaderboardCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  lbTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  lbSubtitle: {
    fontSize: 13,
  },
  lbViewLink: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FE2E31',
  },
  challengesScroll: {
    paddingHorizontal: 20,
    paddingBottom: 36,
    gap: 14,
  },
  challengeListCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    gap: 8,
  },
  challengeTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  challengeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  challengeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FE2E31',
  },
  daysLeftText: {
    fontSize: 12,
  },
  challengeTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  challengeDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
  challengeFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  challengeMeta: {
    fontSize: 12,
    fontWeight: '500',
  },
  emptyCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 8,
  },
  emptyCta: {
    backgroundColor: '#FE2E31',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  emptyCtaText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
