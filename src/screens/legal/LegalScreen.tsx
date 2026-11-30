import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../types/navigation.types';
import { useAuth } from '../../context/AuthContext';
import { useAppPreferences } from '../../context/PreferencesContext';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { exportAndShareUserData } from '../../utils/dataExport';
import {
  CaloriesIcon,
  HeartPulseIcon,
  InfoCircleIcon,
  ScaleIcon,
  ShieldCheckIcon,
  StepsIcon,
} from '../../components/icons';

type LegalKind = 'terms' | 'privacy' | 'health';

interface LegalSection {
  heading: string;
  body: string;
}

const TERMS_SECTIONS: LegalSection[] = [
  {
    heading: '1. Using PulseFit',
    body: 'By creating an account you agree to these terms. You must be old enough to use the app in your country.',
  },
  {
    heading: '2. Your account',
    body: 'Keep your sign-in details safe. You’re responsible for activity on your account.',
  },
  {
    heading: '3. Subscriptions',
    body: `PulseFit Premium is billed through your ${
      Platform.OS === 'ios' ? 'Apple ID' : 'Google Play account'
    } once live billing is active and renews automatically until you cancel in your account settings.`,
  },
  {
    heading: '4. Community conduct',
    body: 'Be respectful. We may remove content or accounts that harass others or break the law.',
  },
  {
    heading: '5. Health and safety',
    body: 'PulseFit isn’t medical advice. Check with your doctor before starting a new exercise program.',
  },
  {
    heading: '6. Changes and contact',
    body: 'We may update these terms and will tell you about important changes. Questions: support@pulsefit.app.',
  },
];

const PRIVACY_SECTIONS: LegalSection[] = [
  {
    heading: 'What we collect',
    body: 'Account details, workouts you complete, and health data you choose to share, such as steps or weight.',
  },
  {
    heading: 'How we use it',
    body: 'To personalize your training plan, track your progress, and power challenges and achievements.',
  },
  {
    heading: 'Sharing',
    body: 'Your profile and workouts are visible only according to the account and sharing choices you configure. We never sell your personal information.',
  },
  {
    heading: 'Your choices',
    body: 'You can export a full copy of your data or permanently delete your account at any time from Settings.',
  },
  {
    heading: 'Data storage',
    body: 'Your account and workout records are encrypted in transit via HTTPS and stored securely in managed MongoDB Atlas infrastructure until you delete your account.',
  },
  {
    heading: 'Contact',
    body: 'PulseFit LLC · support@pulsefit.app',
  },
];

const HEALTH_DATA_ROWS = [
  {
    key: 'steps',
    title: 'Steps and distance',
    subtitle: 'Shown in your daily activity.',
    icon: <StepsIcon size={20} color="#FE2E31" />,
  },
  {
    key: 'calories',
    title: 'Calories',
    subtitle: 'Used for your calorie ring and progress.',
    icon: <CaloriesIcon size={20} color="#FE2E31" />,
  },
  {
    key: 'weight',
    title: 'Weight and body measurements',
    subtitle: 'Used for weight tracking and goals.',
    icon: <ScaleIcon size={20} color="#FE2E31" />,
  },
  {
    key: 'heart',
    title: 'Heart rate',
    subtitle: 'Shown in your workout history.',
    icon: <HeartPulseIcon size={20} color="#FE2E31" />,
  },
];

const LegalDocumentScreen: React.FC<{
  kind: LegalKind;
  navigation: any;
}> = ({ kind, navigation }) => {
  const { isAuthenticated } = useAuth();
  const { themeColors, t } = useAppPreferences();
  const [exporting, setExporting] = useState(false);

  const titleMap: Record<LegalKind, string> = {
    terms: t('termsTitle'),
    privacy: t('privacyTitle'),
    health: t('healthDataTitle'),
  };

  const handleExport = async () => {
    try {
      setExporting(true);
      await exportAndShareUserData();
    } finally {
      setExporting(false);
    }
  };

  if (kind === 'health') {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
        <ScreenHeader title={titleMap.health} />
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <Text style={[styles.introText, { color: themeColors.textSecondary }]}>
            PulseFit only reads the{' '}
            {Platform.OS === 'ios' ? 'Apple Health' : 'Apple Health and Google Fit'} data you allow.
            You can change this at any time.
          </Text>

          <View
            style={[
              styles.healthListCard,
              { backgroundColor: themeColors.surface, borderColor: themeColors.border },
            ]}
          >
            {HEALTH_DATA_ROWS.map((row, idx) => (
              <React.Fragment key={row.key}>
                <View style={styles.healthRow}>
                  <View style={[styles.healthIconCircle, { backgroundColor: themeColors.primarySoft }]}>
                    {row.icon}
                  </View>
                  <View style={styles.healthTextCol}>
                    <Text style={[styles.healthRowTitle, { color: themeColors.textHeading }]}>
                      {row.title}
                    </Text>
                    <Text style={[styles.healthRowSub, { color: themeColors.textMuted }]}>
                      {row.subtitle}
                    </Text>
                  </View>
                </View>
                {idx < HEALTH_DATA_ROWS.length - 1 ? (
                  <View style={[styles.divider, { backgroundColor: themeColors.border }]} />
                ) : null}
              </React.Fragment>
            ))}
          </View>

          {/* How we handle it (Figma #2426:1956) */}
          <View
            style={[
              styles.handlingCard,
              { backgroundColor: themeColors.primarySoft, borderColor: themeColors.primaryBorder },
            ]}
          >
            <View style={styles.handlingTitleRow}>
              <ShieldCheckIcon size={18} color="#FE2E31" />
              <Text style={[styles.handlingTitle, { color: themeColors.textHeading }]}>
                How we handle it
              </Text>
            </View>
            <Text style={[styles.handlingBody, { color: themeColors.textMuted }]}>
              We use health data only to run PulseFit features for you. It is never used for
              advertising and never sold to third parties.
            </Text>
          </View>

          {isAuthenticated ? (
            <TouchableOpacity
              style={[
                styles.inlineLinkBtn,
                { backgroundColor: themeColors.surface, borderColor: themeColors.border },
              ]}
              onPress={() => navigation.navigate('ConnectedDevices')}
              activeOpacity={0.75}
            >
              <Text style={styles.inlineLinkText}>Manage in Connected devices</Text>
            </TouchableOpacity>
          ) : null}

          <View
            style={[
              styles.disclaimerCard,
              { backgroundColor: themeColors.surface, borderColor: themeColors.border },
            ]}
          >
            <View style={styles.handlingTitleRow}>
              <InfoCircleIcon size={18} color="#FE2E31" />
              <Text style={[styles.handlingTitle, { color: themeColors.textHeading }]}>
                Medical notice
              </Text>
            </View>
            <Text style={[styles.disclaimerText, { color: themeColors.textMuted }]}>
              PulseFit doesn’t diagnose or treat health conditions.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const sections = kind === 'terms' ? TERMS_SECTIONS : PRIVACY_SECTIONS;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      <ScreenHeader title={titleMap[kind]} />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={[styles.updatedAt, { color: themeColors.textMuted }]}>Last updated 2026</Text>

        <View style={styles.sectionsList}>
          {sections.map((section) => (
            <View key={section.heading} style={styles.sectionBlock}>
              <Text style={[styles.sectionHeading, { color: themeColors.textHeading }]}>
                {section.heading}
              </Text>
              <Text style={[styles.sectionBody, { color: themeColors.textSecondary }]}>
                {section.body}
              </Text>
            </View>
          ))}
        </View>

        {kind === 'privacy' && isAuthenticated ? (
          <View style={styles.privacyActions}>
            <TouchableOpacity
              style={[
                styles.exportButton,
                { backgroundColor: themeColors.primarySoft, borderColor: themeColors.primaryBorder },
              ]}
              onPress={handleExport}
              disabled={exporting}
              activeOpacity={0.85}
            >
              {exporting ? (
                <ActivityIndicator size="small" color="#FE2E31" />
              ) : (
                <Text style={styles.exportButtonText}>{t('downloadMyData')}</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
};

export const TermsOfServiceScreen: React.FC<
  NativeStackScreenProps<RootStackParamList, 'TermsOfService'>
> = ({ navigation }) => <LegalDocumentScreen kind="terms" navigation={navigation} />;

export const PrivacyPolicyScreen: React.FC<
  NativeStackScreenProps<RootStackParamList, 'PrivacyPolicy'>
> = ({ navigation }) => <LegalDocumentScreen kind="privacy" navigation={navigation} />;

export const HealthDataNoticeScreen: React.FC<
  NativeStackScreenProps<RootStackParamList, 'HealthDataNotice'>
> = ({ navigation }) => <LegalDocumentScreen kind="health" navigation={navigation} />;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 40,
  },
  updatedAt: {
    fontSize: 13,
    color: '#5C5C5C',
    marginBottom: 20,
  },
  sectionsList: {
    gap: 20,
  },
  sectionBlock: {
    gap: 6,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111111',
  },
  sectionBody: {
    fontSize: 14,
    lineHeight: 21,
    color: '#4D4D4D',
  },
  privacyActions: {
    marginTop: 28,
  },
  exportButton: {
    height: 50,
    borderRadius: 25,
    borderWidth: 1.5,
    borderColor: '#FE2E31',
    backgroundColor: '#FFF5F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  exportButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FE2E31',
  },
  // Health Data Notice styles (Figma #2426:1861)
  introText: {
    fontSize: 15,
    lineHeight: 22,
    color: '#111111',
    marginBottom: 20,
  },
  healthListCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  healthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    gap: 14,
  },
  healthIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFF5F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  healthTextCol: {
    flex: 1,
    gap: 2,
  },
  healthRowTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111111',
  },
  healthRowSub: {
    fontSize: 13,
    color: '#5C5C5C',
  },
  divider: {
    height: 1,
    backgroundColor: '#F2F2F2',
  },
  handlingCard: {
    backgroundColor: '#FFFBFB',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    padding: 16,
    gap: 8,
    marginBottom: 16,
  },
  handlingTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  handlingTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111111',
  },
  handlingBody: {
    fontSize: 14,
    lineHeight: 20,
    color: '#4D4D4D',
  },
  inlineLinkBtn: {
    paddingVertical: 8,
    marginBottom: 20,
  },
  inlineLinkText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FE2E31',
  },
  disclaimerCard: {
    backgroundColor: '#FFF5F5',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FFC9CA',
    padding: 16,
    gap: 6,
  },
  disclaimerText: {
    fontSize: 13,
    color: '#5C5C5C',
    lineHeight: 19,
  },
});
