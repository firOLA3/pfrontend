export type PostVisibility = 'everyone' | 'followers' | 'only_me';

export interface CommunityAuthor {
  id: string;
  name: string;
  username: string;
  avatarUrl?: string;
  level: number;
  isOfficial?: boolean;
}

export interface PostWorkoutSummary {
  workoutSlug: string;
  workoutTitle: string;
  durationMinutes: number;
  caloriesBurned: number;
}

export interface CommunityPost {
  id: string;
  author: CommunityAuthor;
  text: string;
  hashtags: string[];
  photoUrl?: string;
  workoutSummary?: PostWorkoutSummary;
  badgeId?: string;
  visibility: PostVisibility;
  isOfficial: boolean;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  isOwnPost: boolean;
  isFollowingAuthor: boolean;
  timeAgo: string;
  createdAt: string;
}

export interface CommunityComment {
  id: string;
  postId: string;
  parentCommentId?: string;
  author: CommunityAuthor;
  text: string;
  likeCount: number;
  likedByMe: boolean;
  isOwnComment: boolean;
  timeAgo: string;
  createdAt: string;
}

export interface CommunityUserSummary {
  id: string;
  name: string;
  username: string;
  avatarUrl?: string;
  bio?: string;
  level: number;
  mutualCount?: number;
  isOfficial?: boolean;
  isFollowing: boolean;
}

export interface PublicUserProfile {
  id: string;
  name: string;
  username: string;
  avatarUrl?: string;
  bio: string;
  level: number;
  workoutsCount: number;
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
  isMuted: boolean;
  isSelf: boolean;
  isOfficial?: boolean;
}

export interface ChallengeSummary {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  type: 'fitness' | 'pushups' | 'steps';
  goalValue: number;
  goalUnit: string;
  rewardBadgeId?: string;
  isFeatured: boolean;
  rulesSummary: string;
  participantCount: number;
  dateLabel: string;
  daysRemaining: number;
  joined: boolean;
  myPoints: number;
}

export interface ChallengeParticipantEntry {
  rank: number;
  userId: string;
  name: string;
  username: string;
  avatarUrl?: string;
  level: number;
  points: number;
  isMe: boolean;
}

export interface ChallengeDetail extends ChallengeSummary {
  checkedInToday: boolean;
  topParticipants: ChallengeParticipantEntry[];
}

export interface WeeklyLeaderboardResponse {
  weekLabel: string;
  myRank: number;
  myOrdinal: string;
  myPoints: number;
  summaryText: string;
  entries: Array<ChallengeParticipantEntry & { isFollowing: boolean }>;
}
