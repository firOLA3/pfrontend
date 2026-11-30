import React, { useState } from 'react';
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
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../types/navigation.types';
import { useAuth } from '../../context/AuthContext';
import { useAppPreferences } from '../../context/PreferencesContext';
import { supportService } from '../../services/support.service';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { CloseIcon, PhotoLibraryIcon } from '../../components/icons';

type Props = NativeStackScreenProps<RootStackParamList, 'ContactSupport'>;

const SUPPORT_TOPICS = ['Account', 'Workouts', 'Billing', 'Bug', 'Other'];

export const ContactSupportScreen: React.FC<Props> = ({ navigation, route }) => {
  const { user } = useAuth();
  const { themeColors, t } = useAppPreferences();
  const initialTopic = route.params?.initialTopic || 'Account';

  const [selectedTopic, setSelectedTopic] = useState<string>(
    SUPPORT_TOPICS.includes(initialTopic) ? initialTopic : 'Account'
  );
  const [email, setEmail] = useState(user?.email || '');
  const [message, setMessage] = useState('');
  const [screenshot, setScreenshot] = useState<{
    uri: string;
    base64: string;
    mimeType: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handlePickScreenshot = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Permission Required',
          'Allow Photo Library access so you can attach a screenshot.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.7,
        base64: true,
      });

      if (!result.canceled && result.assets?.length) {
        const asset = result.assets[0];
        if (!asset.base64) {
          Alert.alert('Attachment Error', 'Could not read image data from this file.');
          return;
        }
        setScreenshot({
          uri: asset.uri,
          base64: asset.base64,
          mimeType: asset.mimeType || 'image/jpeg',
        });
      }
    } catch (err: any) {
      Alert.alert('Attachment Failed', err?.message || 'Unable to select a screenshot.');
    }
  };

  const handleSubmit = async () => {
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      Alert.alert('Valid Email Required', 'Please enter a valid email address for our reply.');
      return;
    }
    if (trimmedMessage.length < 5) {
      Alert.alert('Message Too Short', 'Please describe your issue (at least 5 characters).');
      return;
    }

    try {
      setSubmitting(true);
      const res = await supportService.contactSupport({
        topic: selectedTopic,
        email: trimmedEmail,
        message: trimmedMessage,
        screenshot: screenshot?.base64,
        screenshotMimeType: screenshot?.mimeType,
      });

      if (res.success) {
        Alert.alert('Message Sent', res.message, [
          {
            text: 'OK',
            onPress: () => {
              if (navigation.canGoBack()) {
                navigation.goBack();
              } else {
                navigation.navigate('Main');
              }
            },
          },
        ]);
      }
    } catch (err: any) {
      Alert.alert('Could Not Send', err?.message || 'Please try again in a moment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      <ScreenHeader title={t('contactSupportTitle')} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={[styles.introText, { color: themeColors.textMuted }]}>
            Tell us what’s going on and we’ll get back to you by email.
          </Text>

          {/* Topic Selector (Figma #2427:2338) */}
          <Text style={[styles.fieldLabel, { color: themeColors.textHeading }]}>Topic</Text>
          <View style={styles.chipWrap}>
            {SUPPORT_TOPICS.map((topic) => {
              const active = selectedTopic === topic;
              return (
                <TouchableOpacity
                  key={topic}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? themeColors.primarySoft : themeColors.surface,
                      borderColor: active ? themeColors.primary : themeColors.border,
                    },
                  ]}
                  onPress={() => setSelectedTopic(topic)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: active ? themeColors.primary : themeColors.textHeading },
                      active && styles.chipTextActive,
                    ]}
                  >
                    {topic}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Email */}
          <Text style={[styles.fieldLabel, { color: themeColors.textHeading }]}>Email</Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: themeColors.surface,
                borderColor: themeColors.border,
                color: themeColors.textHeading,
              },
            ]}
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor={themeColors.textMuted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />

          {/* Message */}
          <Text style={[styles.fieldLabel, { color: themeColors.textHeading }]}>Message</Text>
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
            placeholder="Describe the problem…"
            placeholderTextColor={themeColors.textMuted}
            multiline
            textAlignVertical="top"
            maxLength={3000}
          />

          {/* Optional Screenshot Picker (Figma #2427:2375) */}
          {screenshot ? (
            <View
              style={[
                styles.attachedCard,
                { backgroundColor: themeColors.surface, borderColor: themeColors.border },
              ]}
            >
              <Image source={{ uri: screenshot.uri }} style={styles.thumbnail} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.attachedTitle, { color: themeColors.textHeading }]}>
                  Screenshot attached
                </Text>
                <Text style={[styles.attachedSub, { color: themeColors.textMuted }]}>
                  Included with your message
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setScreenshot(null)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <CloseIcon size={18} color={themeColors.textMuted} />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={[
                styles.attachCard,
                { backgroundColor: themeColors.surface, borderColor: themeColors.border },
              ]}
              onPress={handlePickScreenshot}
              activeOpacity={0.75}
            >
              <PhotoLibraryIcon size={20} color="#FE2E31" />
              <Text style={[styles.attachLabel, { color: themeColors.textHeading }]}>
                Attach a screenshot{' '}
              </Text>
              <Text style={[styles.attachOptional, { color: themeColors.textMuted }]}>(optional)</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.primaryButton, submitting && styles.buttonDisabled]}
            onPress={handleSubmit}
            disabled={submitting}
            activeOpacity={0.88}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryButtonText}>Send message</Text>
            )}
          </TouchableOpacity>

          <Text style={[styles.responseNote, { color: themeColors.textMuted }]}>
            We usually reply within 24 hours.
          </Text>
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
    paddingTop: 8,
    paddingBottom: 40,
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
    marginBottom: 8,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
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
  input: {
    height: 54,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    fontSize: 15,
    color: '#111111',
    marginBottom: 18,
  },
  textarea: {
    minHeight: 132,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: '#111111',
    marginBottom: 18,
  },
  attachCard: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 64,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#E0E0E0',
    backgroundColor: '#FFFBFB',
    paddingHorizontal: 16,
    marginBottom: 32,
    gap: 10,
  },
  attachLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111111',
  },
  attachOptional: {
    fontSize: 14,
    color: '#5C5C5C',
  },
  attachedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    backgroundColor: '#FFFBFB',
    padding: 12,
    marginBottom: 32,
  },
  thumbnail: {
    width: 48,
    height: 48,
    borderRadius: 8,
  },
  attachedTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111111',
  },
  attachedSub: {
    fontSize: 12,
    color: '#5C5C5C',
  },
  primaryButton: {
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FE2E31',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  responseNote: {
    fontSize: 12,
    color: '#5C5C5C',
    textAlign: 'center',
    marginTop: 12,
  },
});
