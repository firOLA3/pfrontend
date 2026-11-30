import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../types/navigation.types';
import { supportService } from '../../services/support.service';
import { useAppPreferences } from '../../context/PreferencesContext';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { PulseFitLogoIcon, StarIcon } from '../../components/icons';

type Props = NativeStackScreenProps<RootStackParamList, 'RateApp'>;

const RATING_LABELS: Record<number, string> = {
  1: 'Needs work',
  2: 'Could be better',
  3: 'It’s okay',
  4: 'Really good',
  5: 'Love it',
};

export const RateAppScreen: React.FC<Props> = ({ navigation }) => {
  const { themeColors } = useAppPreferences();
  const [rating, setRating] = useState<number>(5);
  const [submitting, setSubmitting] = useState(false);

  const storeButtonLabel =
    Platform.OS === 'ios' ? 'Rate on the App Store' : 'Rate on Google Play';

  const handleClose = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Main');
    }
  };

  const handlePrimaryAction = async () => {
    // Low/mid rating routes to improvement feedback form (Phase 3 UX requirement)
    if (rating <= 3) {
      navigation.replace('SendFeedback', { initialRating: rating });
      return;
    }

    try {
      setSubmitting(true);
      await supportService.submitFeedback({
        type: 'rating',
        rating,
      });

      const storeUrl =
        Platform.OS === 'ios'
          ? 'https://apps.apple.com'
          : 'https://play.google.com/store/apps/details?id=com.pulsefit.app';

      Alert.alert(
        'Thank You!',
        'We appreciate your 5-star support! Would you like to open the store listing?',
        [
          { text: 'Done', onPress: handleClose },
          {
            text: 'Open Store',
            onPress: () => {
              Linking.openURL(storeUrl).catch(() => {});
              handleClose();
            },
          },
        ]
      );
    } catch {
      Alert.alert('Thank You!', 'Your rating was saved.');
      handleClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      <ScreenHeader />

      <View style={styles.content}>
        <View style={styles.topSection}>
          <View
            style={[
              styles.logoCircle,
              { backgroundColor: themeColors.primarySoft, borderColor: themeColors.primaryBorder },
            ]}
          >
            <PulseFitLogoIcon width={62} height={36} color="#FE2E31" />
          </View>

          <Text style={[styles.title, { color: themeColors.textHeading }]}>Enjoying PulseFit?</Text>
          <Text style={[styles.subtitle, { color: themeColors.textMuted }]}>
            Tap a star to rate your experience.
          </Text>

          {/* 5 Interactive Stars (Figma #2427:2120) */}
          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((value) => (
              <TouchableOpacity
                key={value}
                onPress={() => setRating(value)}
                activeOpacity={0.75}
                hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              >
                <StarIcon
                  size={40}
                  color={value <= rating ? '#FE2E31' : themeColors.border}
                  filled={value <= rating}
                />
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.ratingLabel, { color: themeColors.textHeading }]}>
            {RATING_LABELS[rating]}
          </Text>
        </View>

        <View style={styles.actionsBottom}>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={handlePrimaryAction}
            disabled={submitting}
            activeOpacity={0.88}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryButtonText}>
                {rating <= 3 ? 'Share feedback' : storeButtonLabel}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.notNowBtn} onPress={handleClose} activeOpacity={0.7}>
            <Text style={styles.notNowText}>Not now</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingBottom: 36,
    justifyContent: 'space-between',
  },
  topSection: {
    alignItems: 'center',
    paddingTop: 56,
  },
  logoCircle: {
    width: 84,
    height: 84,
    borderRadius: 28,
    backgroundColor: '#FFF5F5',
    borderWidth: 1,
    borderColor: '#FFC9CA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: '#111111',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: '#5C5C5C',
    textAlign: 'center',
    marginBottom: 32,
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  ratingLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111111',
  },
  actionsBottom: {
    width: '100%',
    alignItems: 'center',
    gap: 16,
  },
  primaryButton: {
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FE2E31',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  notNowBtn: {
    paddingVertical: 8,
  },
  notNowText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FE2E31',
  },
});
