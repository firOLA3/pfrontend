import React, { useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Animated } from 'react-native';
import { CommunityPost } from '../../types/community.types';
import { useAppPreferences } from '../../context/PreferencesContext';
import { resolveMediaUrl } from '../../services/api';
import { hapticLight } from '../../utils/haptics.util';
import { UserAvatar } from '../common/UserAvatar';
import {
  CaloriesIcon,
  CommentIcon,
  HeartIcon,
  MoreDotsIcon,
  TimeIcon,
  TrophyMenuIcon,
} from '../icons';

interface PostCardProps {
  post: CommunityPost;
  onPressPost?: (post: CommunityPost) => void;
  onPressAuthor?: (authorId: string) => void;
  onPressLike?: (post: CommunityPost) => void;
  onPressMenu?: (post: CommunityPost) => void;
}

export const PostCard: React.FC<PostCardProps> = ({
  post,
  onPressPost,
  onPressAuthor,
  onPressLike,
  onPressMenu,
}) => {
  const { themeColors } = useAppPreferences();
  const resolvedPhotoUrl = resolveMediaUrl(post.photoUrl);
  const heartScale = useRef(new Animated.Value(1)).current;

  const handleLikeTap = () => {
    hapticLight();
    Animated.sequence([
      Animated.spring(heartScale, {
        toValue: 1.32,
        useNativeDriver: true,
        speed: 45,
        bounciness: 10,
      }),
      Animated.spring(heartScale, {
        toValue: 1,
        useNativeDriver: true,
        speed: 30,
        bounciness: 8,
      }),
    ]).start();
    onPressLike?.(post);
  };

  const renderTextWithHashtags = (text: string) => {
    const parts = text.split(/(#[A-Za-z0-9_]+)/g);
    return (
      <Text style={[styles.postBody, { color: themeColors.textHeading }]}>
        {parts.map((part, idx) =>
          part.startsWith('#') ? (
            <Text key={idx} style={styles.hashtagText}>
              {part}
            </Text>
          ) : (
            part
          )
        )}
      </Text>
    );
  };

  return (
    <TouchableOpacity
      activeOpacity={onPressPost ? 0.9 : 1}
      onPress={() => onPressPost?.(post)}
      style={[
        styles.card,
        { backgroundColor: themeColors.surface, borderColor: themeColors.border },
      ]}
    >
      {/* Header Row */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.authorRow}
          onPress={() => onPressAuthor?.(post.author.id)}
          activeOpacity={0.75}
        >
          <UserAvatar avatarUrl={post.author.avatarUrl} name={post.author.name} size={42} />
          <View style={styles.authorMeta}>
            <View style={styles.nameBadgeRow}>
              <Text style={[styles.authorName, { color: themeColors.textHeading }]}>
                {post.author.name}
              </Text>
              {post.isOfficial ? (
                <View style={[styles.officialPill, { backgroundColor: themeColors.primarySoft }]}>
                  <Text style={styles.officialPillText}>Coach</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.subMeta, { color: themeColors.textMuted }]}>
              @{post.author.username} · {post.timeAgo}
              {post.visibility !== 'everyone'
                ? ` · ${post.visibility === 'followers' ? 'Followers' : 'Only me'}`
                : ''}
            </Text>
          </View>
        </TouchableOpacity>

        {onPressMenu ? (
          <TouchableOpacity
            onPress={() => onPressMenu(post)}
            style={styles.menuBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <MoreDotsIcon size={18} color={themeColors.textMuted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Post Body */}
      {renderTextWithHashtags(post.text)}

      {/* Optional Verified Workout Card */}
      {post.workoutSummary ? (
        <View
          style={[
            styles.workoutCard,
            { backgroundColor: themeColors.primarySoft, borderColor: themeColors.primaryBorder },
          ]}
        >
          <View style={styles.workoutLeft}>
            <Text style={[styles.workoutTitle, { color: themeColors.textHeading }]}>
              {post.workoutSummary.workoutTitle}
            </Text>
            <View style={styles.workoutMetricsRow}>
              <View style={styles.metricItem}>
                <TimeIcon size={12} color="#FE2E31" />
                <Text style={[styles.metricText, { color: themeColors.textMuted }]}>
                  {post.workoutSummary.durationMinutes} min
                </Text>
              </View>
              <View style={styles.metricItem}>
                <CaloriesIcon size={12} color="#FE2E31" />
                <Text style={[styles.metricText, { color: themeColors.textMuted }]}>
                  {post.workoutSummary.caloriesBurned} kcal
                </Text>
              </View>
            </View>
          </View>
          <Text style={styles.verifiedTag}>Verified</Text>
        </View>
      ) : null}

      {/* Optional Unlocked Badge Tag */}
      {post.badgeId ? (
        <View style={[styles.badgeChip, { backgroundColor: themeColors.surfaceSecondary }]}>
          <TrophyMenuIcon size={14} color="#FE2E31" />
          <Text style={[styles.badgeChipText, { color: themeColors.textHeading }]}>
            Earned badge: {post.badgeId.replace(/_/g, ' ')}
          </Text>
        </View>
      ) : null}

      {/* Optional Post Photo */}
      {resolvedPhotoUrl ? (
        <Image source={{ uri: resolvedPhotoUrl }} style={styles.postPhoto} resizeMode="cover" />
      ) : null}

      {/* Actions Row */}
      <View style={[styles.actionsRow, { borderTopColor: themeColors.border }]}>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={handleLikeTap}
          activeOpacity={0.7}
        >
          <Animated.View style={{ transform: [{ scale: heartScale }] }}>
            <HeartIcon
              size={18}
              color={post.likedByMe ? '#FE2E31' : themeColors.textMuted}
              filled={post.likedByMe}
            />
          </Animated.View>
          <Text
            style={[
              styles.actionText,
              { color: post.likedByMe ? '#FE2E31' : themeColors.textMuted },
            ]}
          >
            {post.likeCount}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => onPressPost?.(post)}
          activeOpacity={0.7}
        >
          <CommentIcon size={18} color={themeColors.textMuted} />
          <Text style={[styles.actionText, { color: themeColors.textMuted }]}>
            {post.commentCount} {post.commentCount === 1 ? 'comment' : 'comments'}
          </Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  authorMeta: {
    flex: 1,
    gap: 2,
  },
  nameBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  authorName: {
    fontSize: 15,
    fontWeight: '700',
  },
  officialPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  officialPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FE2E31',
  },
  subMeta: {
    fontSize: 12,
  },
  menuBtn: {
    padding: 4,
  },
  postBody: {
    fontSize: 15,
    lineHeight: 22,
  },
  hashtagText: {
    color: '#FE2E31',
    fontWeight: '600',
  },
  workoutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 10,
  },
  workoutLeft: {
    flex: 1,
    gap: 4,
  },
  workoutTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  workoutMetricsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  metricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metricText: {
    fontSize: 12,
  },
  verifiedTag: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FE2E31',
  },
  badgeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  badgeChipText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  postPhoto: {
    width: '100%',
    height: 200,
    borderRadius: 12,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 22,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionText: {
    fontSize: 13,
    fontWeight: '500',
  },
});
