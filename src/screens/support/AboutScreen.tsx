import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../types/navigation.types';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { useAppPreferences } from '../../context/PreferencesContext';
import {
  ArrowRightIcon,
  InfoCircleIcon,
  PulseFitLogoIcon,
} from '../../components/icons';

type Props = NativeStackScreenProps<RootStackParamList, 'About'>;

export const AboutScreen: React.FC<Props> = ({ navigation }) => {
  const { themeColors, t } = useAppPreferences();
  const rows: Array<{ label: string; route: keyof RootStackParamList }> = [
    { label: t('termsTitle'), route: 'TermsOfService' },
    { label: t('privacyTitle'), route: 'PrivacyPolicy' },
    { label: t('healthDataTitle'), route: 'HealthDataNotice' },
    { label: t('rateAppTitle'), route: 'RateApp' },
    { label: t('sendFeedbackTitle'), route: 'SendFeedback' },
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      <ScreenHeader title={t('aboutTitle')} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Brand Identity Hero (Figma #2420:499) */}
        <View style={styles.brandHero}>
          <View
            style={[
              styles.logoMark,
              { backgroundColor: themeColors.primarySoft, borderColor: themeColors.primaryBorder },
            ]}
          >
            <PulseFitLogoIcon width={62} height={36} color="#FE2E31" />
          </View>
          <View style={styles.wordmarkRow}>
            <Text style={[styles.wordmarkPulse, { color: themeColors.textPrimary }]}>Pulse</Text>
            <Text style={styles.wordmarkFit}>Fit</Text>
          </View>
          <Text style={[styles.versionText, { color: themeColors.textMuted }]}>Version 1.0.0 (100)</Text>
        </View>

        {/* Legal & Action Rows (Figma #2420:673) */}
        <View
          style={[
            styles.linksCard,
            { backgroundColor: themeColors.surface, borderColor: themeColors.border },
          ]}
        >
          {rows.map((item, idx) => (
            <React.Fragment key={item.label}>
              <TouchableOpacity
                style={styles.linkRow}
                onPress={() => navigation.navigate(item.route as any)}
                activeOpacity={0.7}
              >
                <Text style={[styles.linkRowLabel, { color: themeColors.textHeading }]}>
                  {item.label}
                </Text>
                <ArrowRightIcon size={18} color={themeColors.textMuted} />
              </TouchableOpacity>
              {idx < rows.length - 1 ? (
                <View style={[styles.divider, { backgroundColor: themeColors.border }]} />
              ) : null}
            </React.Fragment>
          ))}
        </View>

        {/* RepDB Exercise Library Attribution Card */}
        <View
          style={[
            styles.attributionCard,
            { backgroundColor: themeColors.surface, borderColor: themeColors.border },
          ]}
        >
          <Text style={[styles.cardHeading, { color: themeColors.textHeading }]}>
            Exercise Library Attribution
          </Text>
          <Text style={[styles.cardBody, { color: themeColors.textMuted }]}>
            Exercise illustrations, anatomical visuals, and form guidance within PulseFit are
            powered in part by RepDB exercise data resources.
          </Text>
        </View>

        {/* Bottom Medical Notice Card (Figma #2420:567) */}
        <View
          style={[
            styles.noticeCard,
            { backgroundColor: themeColors.primarySoft, borderColor: themeColors.primaryBorder },
          ]}
        >
          <View style={styles.noticeHeader}>
            <InfoCircleIcon size={18} color="#FE2E31" />
            <Text style={[styles.cardHeading, { color: themeColors.textHeading }]}>
              Medical notice
            </Text>
          </View>
          <Text style={[styles.cardBody, { color: themeColors.textMuted }]}>
            PulseFit doesn’t give medical advice. Check with your doctor before starting a new
            exercise program.
          </Text>
        </View>

        <Text style={[styles.copyrightText, { color: themeColors.textMuted }]}>© 2026 PulseFit</Text>
      </ScrollView>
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
    paddingTop: 12,
    paddingBottom: 36,
  },
  brandHero: {
    alignItems: 'center',
    paddingVertical: 18,
    marginBottom: 16,
  },
  logoMark: {
    width: 72,
    height: 72,
    borderRadius: 24,
    backgroundColor: '#FFF5F5',
    borderWidth: 1,
    borderColor: '#FFC9CA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  wordmarkPulse: {
    fontSize: 28,
    fontWeight: '800',
    color: '#000000',
  },
  wordmarkFit: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FE2E31',
  },
  versionText: {
    fontSize: 13,
    color: '#5C5C5C',
  },
  linksCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    paddingHorizontal: 16,
    marginBottom: 18,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
  },
  linkRowLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#111111',
  },
  divider: {
    height: 1,
    backgroundColor: '#F2F2F2',
  },
  attributionCard: {
    backgroundColor: '#FFFBFB',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    padding: 16,
    marginBottom: 14,
    gap: 6,
  },
  noticeCard: {
    backgroundColor: '#FFF5F5',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FFC9CA',
    padding: 16,
    marginBottom: 24,
    gap: 6,
  },
  noticeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardHeading: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111111',
  },
  cardBody: {
    fontSize: 13,
    lineHeight: 19,
    color: '#5C5C5C',
  },
  copyrightText: {
    fontSize: 12,
    color: '#5C5C5C',
    textAlign: 'center',
  },
});
