import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../types/navigation.types';
import { PostVisibility } from '../../types/community.types';
import { useAuth } from '../../context/AuthContext';
import { useAppPreferences } from '../../context/PreferencesContext';
import { communityService } from '../../services/community.service';
import { ISessionRecord, workoutService } from '../../services/workout.service';
import { UserAvatar } from '../../components/common/UserAvatar';
import {
  ArrowRightIcon,
  CloseIcon,
  PhotoLibraryIcon,
  TrophyMenuIcon,
} from '../../components/icons';

type Props = NativeStackScreenProps<RootStackParamList, 'NewPost'>;

const QUICK_HASHTAGS = ['#PulseFit', '#FullBodyBurn', '#Streak'];

const VISIBILITY_OPTIONS: Array<{ key: PostVisibility; label: string }> = [
  { key: 'everyone', label: 'Everyone' },
  { key: 'followers', label: 'Followers only' },
  { key: 'only_me', label: 'Only me' },
];

export const NewPostScreen: React.FC<Props> = ({ navigation }) => {
  const { user } = useAuth();
  const { themeColors } = useAppPreferences();

  const [text, setText] = useState('');
  const [visibility, setVisibility] = useState<PostVisibility>('everyone');
  const [sessions, setSessions] = useState<ISessionRecord[]>([]);
  const [selectedSession, setSelectedSession] = useState<ISessionRecord | null>(null);
  const [selectedBadgeId, setSelectedBadgeId] = useState<string | undefined>(undefined);
  const [photo, setPhoto] = useState<{ uri: string; base64: string; mimeType: string } | null>(
    null
  );
  const [workoutPickerOpen, setWorkoutPickerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const unlockedBadges = user?.unlockedBadges || [];

  useEffect(() => {
    workoutService
      .getSessions(1, 20)
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          setSessions(res.data);
        }
      })
      .catch(() => {});
  }, []);

  const handleClose = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Main');
    }
  };

  const handleAppendHashtag = (tag: string) => {
    if (text.includes(tag)) return;
    const prefix = text.length > 0 && !text.endsWith(' ') ? ' ' : '';
    const candidate = `${text}${prefix}${tag} `;
    if (candidate.length <= 280) {
      setText(candidate);
    }
  };

  const handlePickPhoto = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission Required', 'Allow Photo Library access to attach a photo.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.7,
        base64: true,
      });
      if (!res.canceled && res.assets?.length) {
        const asset = res.assets[0];
        if (!asset.base64) return;
        setPhoto({
          uri: asset.uri,
          base64: asset.base64,
          mimeType: asset.mimeType || 'image/jpeg',
        });
      }
    } catch (err: any) {
      Alert.alert('Photo Error', err?.message || 'Unable to select image.');
    }
  };

  const handleCycleVisibility = () => {
    const idx = VISIBILITY_OPTIONS.findIndex((v) => v.key === visibility);
    const next = VISIBILITY_OPTIONS[(idx + 1) % VISIBILITY_OPTIONS.length];
    setVisibility(next.key);
  };

  const handleSubmit = async () => {
    const trimmed = text.trim();
    if (!trimmed) {
      Alert.alert('Write something first', 'Share a note or update before posting.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await communityService.createPost({
        text: trimmed,
        attachedSessionId: selectedSession?._id,
        badgeId: selectedBadgeId,
        photo: photo?.base64,
        photoMimeType: photo?.mimeType,
        visibility,
      });
      if (res.success) {
        handleClose();
      }
    } catch (err: any) {
      Alert.alert('Post Failed', err?.message || 'Could not publish your post.');
    } finally {
      setSubmitting(false);
    }
  };

  const visibilityLabel =
    VISIBILITY_OPTIONS.find((v) => v.key === visibility)?.label || 'Everyone';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      {/* Figma Header (#2362:2475) */}
      <View style={[styles.header, { borderBottomColor: themeColors.border }]}>
        <TouchableOpacity onPress={handleClose} activeOpacity={0.7}>
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: themeColors.textHeading }]}>New post</Text>
        <TouchableOpacity
          style={[
            styles.postBtn,
            (!text.trim() || submitting) && styles.postBtnDisabled,
          ]}
          onPress={handleSubmit}
          disabled={!text.trim() || submitting}
          activeOpacity={0.85}
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.postBtnText}>Post</Text>
          )}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Composer */}
          <View style={styles.composerRow}>
            <UserAvatar avatarUrl={user?.avatarUrl} name={user?.name} size={44} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.promptLabel, { color: themeColors.textMuted }]}>
                What’s on your mind?
              </Text>
              <TextInput
                style={[styles.input, { color: themeColors.textHeading }]}
                value={text}
                onChangeText={setText}
                placeholder="Share a workout win or training note..."
                placeholderTextColor={themeColors.textMuted}
                multiline
                maxLength={280}
              />
            </View>
          </View>

          <Text style={[styles.counterText, { color: themeColors.textMuted }]}>
            {text.length} / 280
          </Text>

          {/* Attached Real Workout Card */}
          {selectedSession ? (
            <View
              style={[
                styles.attachedBox,
                { backgroundColor: themeColors.primarySoft, borderColor: themeColors.primaryBorder },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.attachedTitle, { color: themeColors.textHeading }]}>
                  {selectedSession.workoutTitle}
                </Text>
                <Text style={[styles.attachedSub, { color: themeColors.textMuted }]}>
                  {Math.max(1, Math.round(selectedSession.durationSeconds / 60))} min ·{' '}
                  {selectedSession.caloriesBurned} kcal
                </Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedSession(null)}>
                <CloseIcon size={18} color={themeColors.textMuted} />
              </TouchableOpacity>
            </View>
          ) : null}

          {/* Attached Photo Preview */}
          {photo ? (
            <View style={styles.photoPreviewBox}>
              <Image source={{ uri: photo.uri }} style={styles.photoPreview} />
              <TouchableOpacity
                style={styles.removePhotoBtn}
                onPress={() => setPhoto(null)}
              >
                <CloseIcon size={16} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          ) : null}

          {/* Hashtag Quick Chips (Figma #2362:2526) */}
          <View style={styles.chipsRow}>
            {QUICK_HASHTAGS.map((tag) => (
              <TouchableOpacity
                key={tag}
                style={[
                  styles.tagChip,
                  { backgroundColor: themeColors.surface, borderColor: themeColors.border },
                ]}
                onPress={() => handleAppendHashtag(tag)}
              >
                <Text style={[styles.tagChipText, { color: themeColors.textHeading }]}>{tag}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Optional Badge Selector */}
          {unlockedBadges.length > 0 ? (
            <View style={styles.badgeSection}>
              <Text style={[styles.subSectionLabel, { color: themeColors.textMuted }]}>
                Attach an earned badge (optional)
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {unlockedBadges.map((b) => {
                  const selected = selectedBadgeId === b.badgeId;
                  return (
                    <TouchableOpacity
                      key={b.badgeId}
                      style={[
                        styles.badgePill,
                        {
                          borderColor: selected ? themeColors.primary : themeColors.border,
                          backgroundColor: selected
                            ? themeColors.primarySoft
                            : themeColors.surface,
                        },
                      ]}
                      onPress={() =>
                        setSelectedBadgeId(selected ? undefined : b.badgeId)
                      }
                    >
                      <TrophyMenuIcon size={14} color="#FE2E31" />
                      <Text style={[styles.badgePillText, { color: themeColors.textHeading }]}>
                        {b.badgeId.replace(/_/g, ' ')}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          {/* Visibility & Attachment Rows */}
          <View
            style={[
              styles.optionsCard,
              { backgroundColor: themeColors.surface, borderColor: themeColors.border },
            ]}
          >
            <TouchableOpacity
              style={styles.optionRow}
              onPress={handleCycleVisibility}
              activeOpacity={0.75}
            >
              <View>
                <Text style={[styles.optionSub, { color: themeColors.textMuted }]}>
                  Who can see this
                </Text>
                <Text style={[styles.optionValue, { color: themeColors.textHeading }]}>
                  {visibilityLabel}
                </Text>
              </View>
              <ArrowRightIcon size={18} color={themeColors.textMuted} />
            </TouchableOpacity>

            <View style={[styles.divider, { backgroundColor: themeColors.border }]} />

            <TouchableOpacity
              style={styles.optionRow}
              onPress={() => setWorkoutPickerOpen(true)}
              activeOpacity={0.75}
            >
              <View>
                <Text style={[styles.optionValue, { color: themeColors.textHeading }]}>
                  Attach completed workout
                </Text>
                <Text style={[styles.optionSub, { color: themeColors.textMuted }]}>
                  {sessions.length > 0
                    ? `${sessions.length} verified workout(s) available`
                    : 'Complete a workout first to attach verified stats'}
                </Text>
              </View>
              <ArrowRightIcon size={18} color={themeColors.textMuted} />
            </TouchableOpacity>

            <View style={[styles.divider, { backgroundColor: themeColors.border }]} />

            <TouchableOpacity
              style={styles.optionRow}
              onPress={handlePickPhoto}
              activeOpacity={0.75}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <PhotoLibraryIcon size={20} color="#FE2E31" />
                <Text style={[styles.optionValue, { color: themeColors.textHeading }]}>
                  Add photo
                </Text>
              </View>
              <ArrowRightIcon size={18} color={themeColors.textMuted} />
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Completed Workout Picker Modal */}
      <Modal
        visible={workoutPickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setWorkoutPickerOpen(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: themeColors.overlay }]}>
          <View style={[styles.modalSheet, { backgroundColor: themeColors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: themeColors.textHeading }]}>
                Select completed workout
              </Text>
              <TouchableOpacity onPress={() => setWorkoutPickerOpen(false)}>
                <CloseIcon size={20} color={themeColors.textHeading} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 20 }}>
              {sessions.length === 0 ? (
                <Text style={[styles.emptyModalText, { color: themeColors.textMuted }]}>
                  No completed workout sessions found yet. Finish a workout to share verified stats.
                </Text>
              ) : (
                sessions.map((s) => (
                  <TouchableOpacity
                    key={s._id}
                    style={[
                      styles.sessionRow,
                      {
                        backgroundColor: themeColors.background,
                        borderColor:
                          selectedSession?._id === s._id
                            ? '#FE2E31'
                            : themeColors.border,
                      },
                    ]}
                    onPress={() => {
                      setSelectedSession(s);
                      setWorkoutPickerOpen(false);
                    }}
                  >
                    <Text style={[styles.attachedTitle, { color: themeColors.textHeading }]}>
                      {s.workoutTitle}
                    </Text>
                    <Text style={[styles.attachedSub, { color: themeColors.textMuted }]}>
                      {Math.max(1, Math.round(s.durationSeconds / 60))} min · {s.caloriesBurned} kcal
                    </Text>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FE2E31',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  postBtn: {
    backgroundColor: '#FE2E31',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 20,
    minWidth: 72,
    alignItems: 'center',
  },
  postBtnDisabled: {
    opacity: 0.45,
  },
  postBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  scrollContent: {
    padding: 20,
    gap: 16,
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  promptLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  input: {
    fontSize: 16,
    lineHeight: 22,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  counterText: {
    fontSize: 12,
    textAlign: 'right',
  },
  attachedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
  },
  attachedTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  attachedSub: {
    fontSize: 13,
    marginTop: 2,
  },
  photoPreviewBox: {
    position: 'relative',
    borderRadius: 14,
    overflow: 'hidden',
  },
  photoPreview: {
    width: '100%',
    height: 190,
  },
  removePhotoBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  tagChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  badgeSection: {
    gap: 8,
  },
  subSectionLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
  },
  badgePillText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  optionsCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 15,
    gap: 12,
  },
  optionSub: {
    fontSize: 12,
    marginBottom: 2,
  },
  optionValue: {
    fontSize: 15,
    fontWeight: '600',
  },
  divider: {
    height: 1,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  sessionRow: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  emptyModalText: {
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 24,
  },
});
