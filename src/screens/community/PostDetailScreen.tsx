import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { RootStackParamList } from '../../types/navigation.types';
import { CommunityComment, CommunityPost } from '../../types/community.types';
import { useAuth } from '../../context/AuthContext';
import { useAppPreferences } from '../../context/PreferencesContext';
import { communityService } from '../../services/community.service';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { PostCard } from '../../components/community/PostCard';
import { SafetyActionSheet } from '../../components/community/SafetyActionSheet';
import { UserAvatar } from '../../components/common/UserAvatar';
import { CloseIcon, HeartIcon, SendIcon } from '../../components/icons';

type Props = NativeStackScreenProps<RootStackParamList, 'PostDetail'>;

export const PostDetailScreen: React.FC<Props> = ({ navigation, route }) => {
  const { postId } = route.params;
  const { user } = useAuth();
  const { themeColors } = useAppPreferences();

  const [post, setPost] = useState<CommunityPost | null>(null);
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [replyingTo, setReplyingTo] = useState<CommunityComment | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const loadDetail = useCallback(async () => {
    try {
      setLoading(true);
      const res = await communityService.getPostDetail(postId);
      if (res.success && res.data) {
        setPost(res.data.post);
        setComments(res.data.comments);
      }
    } catch (err: any) {
      Alert.alert('Post Unavailable', err?.message || 'Could not load post.');
      if (navigation.canGoBack()) navigation.goBack();
    } finally {
      setLoading(false);
    }
  }, [postId, navigation]);

  useFocusEffect(
    useCallback(() => {
      loadDetail();
    }, [loadDetail])
  );

  const handleTogglePostLike = async (target: CommunityPost) => {
    const nextLiked = !target.likedByMe;
    setPost((prev) =>
      prev
        ? {
            ...prev,
            likedByMe: nextLiked,
            likeCount: Math.max(0, prev.likeCount + (nextLiked ? 1 : -1)),
          }
        : prev
    );
    try {
      const res = await communityService.togglePostLike(target.id, nextLiked ? 'like' : 'unlike');
      if (res.success && res.data) {
        setPost((prev) =>
          prev ? { ...prev, likedByMe: res.data.liked, likeCount: res.data.likeCount } : prev
        );
      }
    } catch {
      loadDetail();
    }
  };

  const handleSendComment = async () => {
    const trimmed = commentText.trim();
    if (!trimmed) return;
    try {
      setSubmitting(true);
      const res = await communityService.addComment(postId, trimmed, replyingTo?.id);
      if (res.success && res.data) {
        setComments((prev) => [...prev, res.data]);
        setPost((prev) =>
          prev ? { ...prev, commentCount: res.data.postCommentCount } : prev
        );
        setCommentText('');
        setReplyingTo(null);
      }
    } catch (err: any) {
      Alert.alert('Comment Failed', err?.message || 'Unable to post comment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleCommentLike = async (comment: CommunityComment) => {
    const nextLiked = !comment.likedByMe;
    setComments((prev) =>
      prev.map((c) =>
        c.id === comment.id
          ? {
              ...c,
              likedByMe: nextLiked,
              likeCount: Math.max(0, c.likeCount + (nextLiked ? 1 : -1)),
            }
          : c
      )
    );
    try {
      const res = await communityService.toggleCommentLike(comment.id);
      if (res.success && res.data) {
        setComments((prev) =>
          prev.map((c) =>
            c.id === comment.id
              ? { ...c, likedByMe: res.data.liked, likeCount: res.data.likeCount }
              : c
          )
        );
      }
    } catch {}
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      const res = await communityService.deleteComment(commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      if (res.success && res.data) {
        setPost((prev) => (prev ? { ...prev, commentCount: res.data.commentCount } : prev));
      }
    } catch {}
  };

  const goBackSafely = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('Main');
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      <ScreenHeader title="Post" />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {loading || !post ? (
          <View style={styles.loaderBox}>
            <ActivityIndicator size="large" color="#FE2E31" />
          </View>
        ) : (
          <>
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <PostCard
                post={post}
                onPressAuthor={(uid) => navigation.navigate('UserProfile', { userId: uid })}
                onPressLike={handleTogglePostLike}
                onPressMenu={() => setSheetOpen(true)}
              />

              <Text style={[styles.commentsHeading, { color: themeColors.textMuted }]}>
                COMMENTS ({comments.length})
              </Text>

              {comments.length === 0 ? (
                <Text style={[styles.noCommentsText, { color: themeColors.textMuted }]}>
                  Be the first to leave encouragement or a reply.
                </Text>
              ) : (
                <View style={styles.commentsList}>
                  {comments.map((c) => {
                    const isReply = Boolean(c.parentCommentId);
                    return (
                      <View
                        key={c.id}
                        style={[
                          styles.commentRow,
                          isReply && styles.replyIndent,
                          { borderBottomColor: themeColors.border },
                        ]}
                      >
                        <TouchableOpacity
                          onPress={() =>
                            navigation.navigate('UserProfile', { userId: c.author.id })
                          }
                        >
                          <UserAvatar
                            avatarUrl={c.author.avatarUrl}
                            name={c.author.name}
                            size={36}
                          />
                        </TouchableOpacity>
                        <View style={styles.commentBodyCol}>
                          <View style={styles.commentHeader}>
                            <Text style={[styles.commentAuthor, { color: themeColors.textHeading }]}>
                              {c.author.name}
                            </Text>
                            <Text style={[styles.commentTime, { color: themeColors.textMuted }]}>
                              {c.timeAgo}
                            </Text>
                          </View>
                          <Text style={[styles.commentText, { color: themeColors.textHeading }]}>
                            {c.text}
                          </Text>
                          <View style={styles.commentActions}>
                            <TouchableOpacity
                              style={styles.commentActionBtn}
                              onPress={() => handleToggleCommentLike(c)}
                            >
                              <HeartIcon
                                size={13}
                                color={c.likedByMe ? '#FE2E31' : themeColors.textMuted}
                                filled={c.likedByMe}
                              />
                              <Text
                                style={[
                                  styles.commentActionText,
                                  { color: themeColors.textMuted },
                                ]}
                              >
                                {c.likeCount || 0}
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => setReplyingTo(c)}>
                              <Text
                                style={[styles.commentActionText, { color: themeColors.textMuted }]}
                              >
                                Reply
                              </Text>
                            </TouchableOpacity>
                            {c.isOwnComment ? (
                              <TouchableOpacity onPress={() => handleDeleteComment(c.id)}>
                                <Text style={[styles.commentActionText, { color: '#FE2E31' }]}>
                                  Delete
                                </Text>
                              </TouchableOpacity>
                            ) : null}
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </ScrollView>

            {/* Reply indicator */}
            {replyingTo ? (
              <View
                style={[
                  styles.replyBanner,
                  { backgroundColor: themeColors.primarySoft, borderTopColor: themeColors.border },
                ]}
              >
                <Text style={[styles.replyBannerText, { color: themeColors.textHeading }]}>
                  Replying to {replyingTo.author.name}
                </Text>
                <TouchableOpacity onPress={() => setReplyingTo(null)}>
                  <CloseIcon size={16} color={themeColors.textMuted} />
                </TouchableOpacity>
              </View>
            ) : null}

            {/* Sticky Comment Input Bar (Figma #2362:2719) */}
            <View
              style={[
                styles.composerBar,
                { backgroundColor: themeColors.surface, borderTopColor: themeColors.border },
              ]}
            >
              <UserAvatar avatarUrl={user?.avatarUrl} name={user?.name} size={36} />
              <TextInput
                style={[
                  styles.composerInput,
                  {
                    backgroundColor: themeColors.background,
                    borderColor: themeColors.border,
                    color: themeColors.textHeading,
                  },
                ]}
                value={commentText}
                onChangeText={setCommentText}
                placeholder="Add a comment…"
                placeholderTextColor={themeColors.textMuted}
                maxLength={280}
              />
              <TouchableOpacity
                style={[
                  styles.sendBtn,
                  (!commentText.trim() || submitting) && styles.sendBtnDisabled,
                ]}
                onPress={handleSendComment}
                disabled={!commentText.trim() || submitting}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <SendIcon size={18} color="#FFFFFF" />
                )}
              </TouchableOpacity>
            </View>
          </>
        )}
      </KeyboardAvoidingView>

      <SafetyActionSheet
        visible={sheetOpen}
        target={
          post
            ? {
                type: 'post',
                postId: post.id,
                userId: post.author.id,
                userName: post.author.name,
                userHandle: post.author.username,
                isOwn: post.isOwnPost,
              }
            : null
        }
        onClose={() => setSheetOpen(false)}
        onPostHidden={goBackSafely}
        onPostDeleted={goBackSafely}
        onUserMuted={goBackSafely}
        onUserBlocked={goBackSafely}
      />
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
    paddingBottom: 24,
    gap: 16,
  },
  commentsHeading: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginTop: 6,
  },
  noCommentsText: {
    fontSize: 14,
  },
  commentsList: {
    gap: 12,
  },
  commentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  replyIndent: {
    marginLeft: 28,
  },
  commentBodyCol: {
    flex: 1,
    gap: 4,
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  commentAuthor: {
    fontSize: 14,
    fontWeight: '700',
  },
  commentTime: {
    fontSize: 12,
  },
  commentText: {
    fontSize: 14,
    lineHeight: 20,
  },
  commentActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginTop: 4,
  },
  commentActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  commentActionText: {
    fontSize: 12,
    fontWeight: '600',
  },
  replyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderTopWidth: 1,
  },
  replyBannerText: {
    fontSize: 12,
    fontWeight: '600',
  },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  composerInput: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FE2E31',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.45,
  },
});
