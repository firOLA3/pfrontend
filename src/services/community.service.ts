import { apiRequest } from './api';
import {
  ChallengeDetail,
  ChallengeSummary,
  CommunityComment,
  CommunityPost,
  CommunityUserSummary,
  PostVisibility,
  PublicUserProfile,
  WeeklyLeaderboardResponse,
} from '../types/community.types';

export const communityService = {
  async getFeed(
    tab: 'for_you' | 'following' = 'for_you',
    page = 1,
    limit = 10
  ): Promise<{
    success: boolean;
    data: { posts: CommunityPost[]; page: number; hasMore: boolean; nextPage: number | null };
  }> {
    return apiRequest(`/community/feed?tab=${tab}&page=${page}&limit=${limit}`, {
      method: 'GET',
      requiresAuth: true,
    });
  },

  async getTrending(limit = 5): Promise<{ success: boolean; data: CommunityPost[] }> {
    return apiRequest(`/community/trending?limit=${limit}`, {
      method: 'GET',
      requiresAuth: true,
    });
  },

  async createPost(payload: {
    text: string;
    hashtags?: string[];
    photo?: string;
    photoMimeType?: string;
    attachedSessionId?: string;
    badgeId?: string;
    visibility: PostVisibility;
  }): Promise<{ success: boolean; message: string; data: CommunityPost }> {
    return apiRequest('/community/posts', {
      method: 'POST',
      body: payload,
      requiresAuth: true,
    });
  },

  async getPostDetail(
    postId: string
  ): Promise<{ success: boolean; data: { post: CommunityPost; comments: CommunityComment[] } }> {
    return apiRequest(`/community/posts/${postId}`, {
      method: 'GET',
      requiresAuth: true,
    });
  },

  async updatePost(
    postId: string,
    payload: { text?: string; visibility?: PostVisibility }
  ): Promise<{ success: boolean; data: CommunityPost }> {
    return apiRequest(`/community/posts/${postId}`, {
      method: 'PATCH',
      body: payload,
      requiresAuth: true,
    });
  },

  async deletePost(postId: string): Promise<{ success: boolean; message: string }> {
    return apiRequest(`/community/posts/${postId}`, {
      method: 'DELETE',
      requiresAuth: true,
    });
  },

  async togglePostLike(
    postId: string,
    desiredState?: 'like' | 'unlike'
  ): Promise<{ success: boolean; data: { postId: string; liked: boolean; likeCount: number } }> {
    return apiRequest(`/community/posts/${postId}/like`, {
      method: 'POST',
      body: desiredState ? { desiredState } : {},
      requiresAuth: true,
    });
  },

  async addComment(
    postId: string,
    text: string,
    parentCommentId?: string
  ): Promise<{ success: boolean; data: CommunityComment & { postCommentCount: number } }> {
    return apiRequest(`/community/posts/${postId}/comments`, {
      method: 'POST',
      body: { text, parentCommentId },
      requiresAuth: true,
    });
  },

  async deleteComment(
    commentId: string
  ): Promise<{ success: boolean; data: { commentCount: number } }> {
    return apiRequest(`/community/comments/${commentId}`, {
      method: 'DELETE',
      requiresAuth: true,
    });
  },

  async toggleCommentLike(
    commentId: string
  ): Promise<{ success: boolean; data: { commentId: string; liked: boolean; likeCount: number } }> {
    return apiRequest(`/community/comments/${commentId}/like`, {
      method: 'POST',
      body: {},
      requiresAuth: true,
    });
  },

  async hidePost(postId: string): Promise<{ success: boolean; message: string }> {
    return apiRequest(`/community/posts/${postId}/hide`, {
      method: 'POST',
      body: {},
      requiresAuth: true,
    });
  },

  async muteUser(userId: string): Promise<{ success: boolean; message: string }> {
    return apiRequest(`/community/users/${userId}/mute`, {
      method: 'POST',
      body: {},
      requiresAuth: true,
    });
  },

  async unmuteUser(userId: string): Promise<{ success: boolean; message: string }> {
    return apiRequest(`/community/users/${userId}/mute`, {
      method: 'DELETE',
      requiresAuth: true,
    });
  },

  async blockUser(userId: string): Promise<{ success: boolean; message: string }> {
    return apiRequest(`/community/users/${userId}/block`, {
      method: 'POST',
      body: {},
      requiresAuth: true,
    });
  },

  async unblockUser(userId: string): Promise<{ success: boolean; message: string }> {
    return apiRequest(`/community/users/${userId}/block`, {
      method: 'DELETE',
      requiresAuth: true,
    });
  },

  async reportTarget(payload: {
    targetType: 'post' | 'comment' | 'user';
    targetId: string;
    reason: 'spam' | 'harassment' | 'inappropriate' | 'misinformation' | 'other';
    details?: string;
  }): Promise<{ success: boolean; message: string }> {
    return apiRequest('/community/reports', {
      method: 'POST',
      body: payload,
      requiresAuth: true,
    });
  },

  async searchUsers(query: string): Promise<{ success: boolean; data: CommunityUserSummary[] }> {
    return apiRequest(`/community/users/search?q=${encodeURIComponent(query)}`, {
      method: 'GET',
      requiresAuth: true,
    });
  },

  async getSuggestions(): Promise<{ success: boolean; data: CommunityUserSummary[] }> {
    return apiRequest('/community/users/suggestions', {
      method: 'GET',
      requiresAuth: true,
    });
  },

  async matchContacts(
    hashedContacts: string[]
  ): Promise<{ success: boolean; data: CommunityUserSummary[] }> {
    return apiRequest('/community/users/match-contacts', {
      method: 'POST',
      body: { hashedContacts },
      requiresAuth: true,
    });
  },

  async getUserProfile(
    targetUserId: string
  ): Promise<{ success: boolean; data: { profile: PublicUserProfile; posts: CommunityPost[] } }> {
    return apiRequest(`/community/users/${targetUserId}`, {
      method: 'GET',
      requiresAuth: true,
    });
  },

  async followUser(
    targetUserId: string
  ): Promise<{ success: boolean; data: { isFollowing: boolean; followersCount: number } }> {
    return apiRequest(`/community/users/${targetUserId}/follow`, {
      method: 'POST',
      body: {},
      requiresAuth: true,
    });
  },

  async unfollowUser(
    targetUserId: string
  ): Promise<{ success: boolean; data: { isFollowing: boolean; followersCount: number } }> {
    return apiRequest(`/community/users/${targetUserId}/follow`, {
      method: 'DELETE',
      requiresAuth: true,
    });
  },

  // Challenges & Leaderboards
  async getChallenges(): Promise<{ success: boolean; data: ChallengeSummary[] }> {
    return apiRequest('/challenges', {
      method: 'GET',
      requiresAuth: true,
    });
  },

  async getWeeklyLeaderboard(): Promise<{ success: boolean; data: WeeklyLeaderboardResponse }> {
    return apiRequest('/challenges/leaderboard/weekly', {
      method: 'GET',
      requiresAuth: true,
    });
  },

  async getChallengeDetail(slug: string): Promise<{ success: boolean; data: ChallengeDetail }> {
    return apiRequest(`/challenges/${slug}`, {
      method: 'GET',
      requiresAuth: true,
    });
  },

  async joinChallenge(
    slug: string
  ): Promise<{ success: boolean; message: string; data: { joined: boolean; participantCount: number } }> {
    return apiRequest(`/challenges/${slug}/join`, {
      method: 'POST',
      body: {},
      requiresAuth: true,
    });
  },

  async leaveChallenge(
    slug: string
  ): Promise<{ success: boolean; message: string; data: { joined: boolean; participantCount: number } }> {
    return apiRequest(`/challenges/${slug}/leave`, {
      method: 'POST',
      body: {},
      requiresAuth: true,
    });
  },

  async checkInChallenge(
    slug: string,
    payload: {
      value: number;
      source: 'apple_health' | 'google_fit' | 'health_connect' | 'workout_session' | 'manual';
      dateKey?: string;
    }
  ): Promise<{
    success: boolean;
    message: string;
    data: {
      points: number;
      pointsAwarded: number;
      xpBonus: number;
      badgeUnlocked: string | null;
      checkedInToday: boolean;
    };
  }> {
    return apiRequest(`/challenges/${slug}/check-in`, {
      method: 'POST',
      body: payload,
      requiresAuth: true,
    });
  },
};
