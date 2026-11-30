import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TouchableWithoutFeedback,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useAppPreferences } from '../../context/PreferencesContext';
import { communityService } from '../../services/community.service';
import { BlockIcon, EyeOffIcon, TrashIcon } from '../icons';

interface SafetyTarget {
  type: 'post' | 'user';
  postId?: string;
  userId: string;
  userName: string;
  userHandle: string;
  isOwn?: boolean;
}

interface SafetyActionSheetProps {
  visible: boolean;
  target: SafetyTarget | null;
  onClose: () => void;
  onPostHidden?: (postId: string) => void;
  onPostDeleted?: (postId: string) => void;
  onUserMuted?: (userId: string) => void;
  onUserBlocked?: (userId: string) => void;
}

const REPORT_REASONS: Array<{
  key: 'spam' | 'harassment' | 'inappropriate' | 'misinformation' | 'other';
  label: string;
}> = [
  { key: 'inappropriate', label: 'Inappropriate or abusive content' },
  { key: 'harassment', label: 'Harassment or bullying' },
  { key: 'spam', label: 'Spam or scam links' },
  { key: 'misinformation', label: 'Unsafe health advice / misinformation' },
  { key: 'other', label: 'Other community guideline issue' },
];

export const SafetyActionSheet: React.FC<SafetyActionSheetProps> = ({
  visible,
  target,
  onClose,
  onPostHidden,
  onPostDeleted,
  onUserMuted,
  onUserBlocked,
}) => {
  const { themeColors } = useAppPreferences();
  const [reportStep, setReportStep] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!target) return null;

  const closeAll = () => {
    setReportStep(false);
    onClose();
  };

  const handleHidePost = async () => {
    if (!target.postId) return;
    try {
      setBusy(true);
      await communityService.hidePost(target.postId);
      onPostHidden?.(target.postId);
      closeAll();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Unable to hide post.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePost = () => {
    if (!target.postId) return;
    Alert.alert('Delete post?', 'This permanently removes your post from PulseFit Community.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            setBusy(true);
            await communityService.deletePost(target.postId!);
            onPostDeleted?.(target.postId!);
            closeAll();
          } catch (err: any) {
            Alert.alert('Error', err?.message || 'Unable to delete post.');
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  const handleMute = async () => {
    try {
      setBusy(true);
      const res = await communityService.muteUser(target.userId);
      onUserMuted?.(target.userId);
      closeAll();
      Alert.alert('Muted', res.message);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Unable to mute user.');
    } finally {
      setBusy(false);
    }
  };

  const handleBlock = () => {
    Alert.alert(
      `Block ${target.userName}?`,
      'You will stop seeing each other across feeds, comments, search, and leaderboards.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: async () => {
            try {
              setBusy(true);
              const res = await communityService.blockUser(target.userId);
              onUserBlocked?.(target.userId);
              closeAll();
              Alert.alert('Blocked', res.message);
            } catch (err: any) {
              Alert.alert('Error', err?.message || 'Unable to block user.');
            } finally {
              setBusy(false);
            }
          },
        },
      ]
    );
  };

  const handleSubmitReport = async (
    reason: 'spam' | 'harassment' | 'inappropriate' | 'misinformation' | 'other'
  ) => {
    try {
      setBusy(true);
      const targetType = target.type === 'post' && target.postId ? 'post' : 'user';
      const targetId = targetType === 'post' ? target.postId! : target.userId;
      const res = await communityService.reportTarget({ targetType, targetId, reason });
      if (targetType === 'post' && target.postId) {
        onPostHidden?.(target.postId);
      }
      closeAll();
      Alert.alert('Report Received', res.message);
    } catch (err: any) {
      Alert.alert('Report Failed', err?.message || 'Unable to submit report right now.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={closeAll}>
      <TouchableWithoutFeedback onPress={closeAll}>
        <View style={[styles.backdrop, { backgroundColor: themeColors.overlay }]}>
          <TouchableWithoutFeedback>
            <View style={[styles.sheet, { backgroundColor: themeColors.surface }]}>
              <View style={[styles.handle, { backgroundColor: themeColors.border }]} />

              {busy ? (
                <ActivityIndicator size="small" color="#FE2E31" style={{ marginVertical: 24 }} />
              ) : reportStep ? (
                <>
                  <Text style={[styles.title, { color: themeColors.textHeading }]}>
                    Why are you reporting this?
                  </Text>
                  <View style={styles.optionsList}>
                    {REPORT_REASONS.map((r) => (
                      <TouchableOpacity
                        key={r.key}
                        style={[styles.optionRow, { borderColor: themeColors.border }]}
                        onPress={() => handleSubmitReport(r.key)}
                      >
                        <Text style={[styles.optionText, { color: themeColors.textHeading }]}>
                          {r.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              ) : target.isOwn ? (
                <>
                  <Text style={[styles.title, { color: themeColors.textHeading }]}>Your post</Text>
                  <TouchableOpacity style={styles.optionRow} onPress={handleDeletePost}>
                    <TrashIcon size={20} color="#FE2E31" />
                    <Text style={[styles.optionText, { color: '#FE2E31' }]}>Delete post</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <Text style={[styles.title, { color: themeColors.textHeading }]}>
                    {target.type === 'post' ? `${target.userName}’s post` : target.userName}
                  </Text>

                  <TouchableOpacity
                    style={styles.optionRow}
                    onPress={() => setReportStep(true)}
                  >
                    <BlockIcon size={20} color={themeColors.textHeading} />
                    <Text style={[styles.optionText, { color: themeColors.textHeading }]}>
                      {target.type === 'post' ? 'Report post' : 'Report user'}
                    </Text>
                  </TouchableOpacity>

                  {target.type === 'post' && target.postId ? (
                    <TouchableOpacity style={styles.optionRow} onPress={handleHidePost}>
                      <EyeOffIcon size={20} color={themeColors.textHeading} />
                      <Text style={[styles.optionText, { color: themeColors.textHeading }]}>
                        Hide this post
                      </Text>
                    </TouchableOpacity>
                  ) : null}

                  <TouchableOpacity style={styles.optionRow} onPress={handleMute}>
                    <EyeOffIcon size={20} color={themeColors.textHeading} />
                    <Text style={[styles.optionText, { color: themeColors.textHeading }]}>
                      Mute @{target.userHandle}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.optionRow} onPress={handleBlock}>
                    <BlockIcon size={20} color="#FE2E31" />
                    <Text style={[styles.optionText, { color: '#FE2E31' }]}>
                      Block @{target.userHandle}
                    </Text>
                  </TouchableOpacity>
                </>
              )}

              <TouchableOpacity
                style={[
                  styles.cancelBtn,
                  {
                    backgroundColor: themeColors.background,
                    borderColor: themeColors.border,
                  },
                ]}
                onPress={closeAll}
                activeOpacity={0.85}
              >
                <Text style={[styles.cancelText, { color: themeColors.textHeading }]}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 34,
  },
  handle: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: 2,
    marginBottom: 16,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 16,
  },
  optionsList: {
    gap: 4,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
  },
  optionText: {
    fontSize: 16,
    fontWeight: '500',
  },
  cancelBtn: {
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
