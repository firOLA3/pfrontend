import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Switch,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../types/navigation.types';
import { supportService } from '../../services/support.service';
import { useAppPreferences } from '../../context/PreferencesContext';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { StarIcon } from '../../components/icons';

type Props = NativeStackScreenProps<RootStackParamList, 'SendFeedback'>;

const RATING_IMPROVEMENT_CHIPS = ['Workouts', 'Bugs', 'Design', 'Missing feature', 'Other'];
const GENERAL_FEEDBACK_KINDS = ['Idea', 'Problem', 'Compliment'];

export const SendFeedbackScreen: React.FC<Props> = ({ navigation, route }) => {
  const { themeColors, t } = useAppPreferences();
  const initialRating = route.params?.initialRating;
  const isPostRatingFlow = typeof initialRating === 'number';

  const [rating, setRating] = useState<number>(initialRating ?? 0);
  const [selectedTags, setSelectedTags] = useState<string[]>(
    isPostRatingFlow ? [] : ['Idea']
  );
  const [message, setMessage] = useState('');
  const [includeDeviceInfo, setIncludeDeviceInfo] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const chipOptions = isPostRatingFlow ? RATING_IMPROVEMENT_CHIPS : GENERAL_FEEDBACK_KINDS;

  const toggleChip = (label: string) => {
    if (!isPostRatingFlow) {
      setSelectedTags([label]);
      return;
    }
    setSelectedTags((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const navigateAway = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Main');
    }
  };

  const handleSubmit = async () => {
    const trimmedMessage = message.trim();

    if (!trimmedMessage && selectedTags.length === 0 && !rating) {
      Alert.alert(
        'Feedback Needed',
        'Select a category or share a quick note so our team knows how to help.'
      );
      return;
    }

    try {
      setSubmitting(true);
      const res = await supportService.submitFeedback({
        type: 'feedback',
        rating: rating > 0 ? rating : undefined,
        category: !isPostRatingFlow ? selectedTags[0] : undefined,
        tags: selectedTags,
        message: trimmedMessage || undefined,
        includeDeviceInfo: !isPostRatingFlow ? includeDeviceInfo : false,
        deviceInfo:
          !isPostRatingFlow && includeDeviceInfo
            ? {
                platform: Platform.OS,
                osVersion: String(Platform.Version),
                appVersion: '1.0.0 (100)',
              }
            : undefined,
      });

      if (res.success) {
        Alert.alert('Thank You', res.message, [{ text: 'Done', onPress: navigateAway }]);
      }
    } catch (err: any) {
      Alert.alert('Submission Failed', err?.message || 'Unable to send feedback right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      <ScreenHeader title={isPostRatingFlow ? undefined : t('sendFeedbackTitle')} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {isPostRatingFlow ? (
            <>
              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map((value) => (
                  <TouchableOpacity key={value} onPress={() => setRating(value)} activeOpacity={0.75}>
                    <StarIcon
                      size={36}
                      color={value <= rating ? '#FE2E31' : themeColors.border}
                      filled={value <= rating}
                    />
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={[styles.centeredTitle, { color: themeColors.textHeading }]}>
                What could we do better?
              </Text>
              <Text style={[styles.centeredSub, { color: themeColors.textMuted }]}>
                Your feedback goes straight to our team.
              </Text>
            </>
          ) : (
            <>
              <Text style={[styles.introText, { color: themeColors.textMuted }]}>
                Ideas and problems help us make PulseFit better.
              </Text>
              <Text style={[styles.fieldLabel, { color: themeColors.textHeading }]}>
                What kind of feedback?
              </Text>
            </>
          )}

          {/* Category / Improvement Chips */}
          <View style={styles.chipWrap}>
            {chipOptions.map((chip) => {
              const active = selectedTags.includes(chip);
              return (
                <TouchableOpacity
                  key={chip}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? themeColors.primarySoft : themeColors.surface,
                      borderColor: active ? themeColors.primary : themeColors.border,
                    },
                  ]}
                  onPress={() => toggleChip(chip)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: active ? themeColors.primary : themeColors.textHeading },
                      active && styles.chipTextActive,
                    ]}
                  >
                    {chip}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.fieldLabel, { color: themeColors.textHeading }]}>
            {isPostRatingFlow ? 'Tell us more (optional)' : 'Your feedback'}
          </Text>
          <TextInput
            style={[
              styles.textarea,
              {
                backgroundColor: themeColors.surface,
                borderColor: themeColors.border,
                color: themeColors.textHeading,
              },
            ]}
            value={message}
            onChangeText={setMessage}
            placeholder={
              isPostRatingFlow
                ? 'Share your thoughts…'
                : 'What would make PulseFit better for you?'
            }
            placeholderTextColor={themeColors.textMuted}
            multiline
            textAlignVertical="top"
            maxLength={3000}
          />

          {/* Include device info toggle (Figma #2427:2446) */}
          {!isPostRatingFlow ? (
            <View
              style={[
                styles.deviceInfoRow,
                { backgroundColor: themeColors.surface, borderColor: themeColors.border },
              ]}
            >
              <View style={styles.deviceInfoCol}>
                <Text style={[styles.deviceInfoTitle, { color: themeColors.textHeading }]}>
                  Include device info
                </Text>
                <Text style={[styles.deviceInfoSub, { color: themeColors.textMuted }]}>
                  App version and device platform. No personal data.
                </Text>
              </View>
              <Switch
                value={includeDeviceInfo}
                onValueChange={setIncludeDeviceInfo}
                trackColor={{ false: themeColors.border, true: '#FE2E31' }}
                thumbColor="#FFFFFF"
              />
            </View>
          ) : null}

          <TouchableOpacity
            style={[styles.primaryButton, submitting && styles.buttonDisabled]}
            onPress={handleSubmit}
            disabled={submitting}
            activeOpacity={0.88}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryButtonText}>{t('sendFeedbackTitle')}</Text>
            )}
          </TouchableOpacity>

          {isPostRatingFlow ? (
            <TouchableOpacity style={styles.skipBtn} onPress={navigateAway} activeOpacity={0.7}>
              <Text style={[styles.skipText, { color: themeColors.textMuted }]}>Skip</Text>
            </TouchableOpacity>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 40,
  },
  starsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    marginTop: 8,
    marginBottom: 22,
  },
  centeredTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111111',
    textAlign: 'center',
    marginBottom: 8,
  },
  centeredSub: {
    fontSize: 14,
    color: '#5C5C5C',
    textAlign: 'center',
    marginBottom: 22,
  },
  introText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#5C5C5C',
    marginBottom: 20,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111111',
    marginBottom: 10,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 22,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    backgroundColor: '#FFFFFF',
  },
  chipActive: {
    borderColor: '#FE2E31',
    backgroundColor: '#FFF5F5',
  },
  chipText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#111111',
  },
  chipTextActive: {
    color: '#FE2E31',
    fontWeight: '600',
  },
  textarea: {
    minHeight: 150,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: '#111111',
    marginBottom: 22,
  },
  deviceInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#F2F2F2',
    marginBottom: 32,
  },
  deviceInfoCol: {
    flex: 1,
    gap: 3,
  },
  deviceInfoTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111111',
  },
  deviceInfoSub: {
    fontSize: 13,
    color: '#5C5C5C',
    lineHeight: 18,
  },
  primaryButton: {
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FE2E31',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  skipBtn: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  skipText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FE2E31',
  },
});
