import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../types/navigation.types';
import { useAuth } from '../../context/AuthContext';
import { userService } from '../../services/user.service';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { CheckIcon, CrownIcon, PulseFitLogoIcon } from '../../components/icons';

type Props = NativeStackScreenProps<RootStackParamList, 'Premium'>;

const PREMIUM_FEATURES = [
  'Unlimited workouts and programs',
  'A weekly plan that adapts to you',
  'Advanced stats and weight tracking',
  'Offline workouts',
];

const PLAN_DETAILS = {
  yearly: {
    id: 'yearly' as const,
    title: 'Yearly',
    badge: 'BEST VALUE',
    sublabel: '$5.00 per month',
    priceText: '$59.99 / year',
    renewalNote: '$59.99 per year',
  },
  monthly: {
    id: 'monthly' as const,
    title: 'Monthly',
    badge: undefined,
    sublabel: 'Cancel any time',
    priceText: '$9.99 / month',
    renewalNote: '$9.99 per month',
  },
};

export const PremiumScreen: React.FC<Props> = ({ navigation }) => {
  const { user, updateUser } = useAuth();
  const [selectedPlan, setSelectedPlan] = useState<'yearly' | 'monthly'>('yearly');
  const [submitting, setSubmitting] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [trialStarted, setTrialStarted] = useState(false);

  const isAlreadyPremium =
    user?.subscription?.tier === 'premium' &&
    (user.subscription.status === 'trialing' || user.subscription.status === 'active');

  const storeName = Platform.OS === 'ios' ? 'Apple ID' : 'Google Play';
  const activeDetails = PLAN_DETAILS[selectedPlan];

  const handleStartTrial = async () => {
    try {
      setSubmitting(true);
      const res = await userService.startTrial(selectedPlan, 'sandbox');
      if (res.success && res.data) {
        updateUser(res.data);
        setTrialStarted(true);
      }
    } catch (err: any) {
      Alert.alert(
        'Could Not Start Trial',
        err?.message || 'Unable to start your 7-day free trial right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestore = async () => {
    try {
      setRestoring(true);
      const res = await userService.restorePurchases(
        Platform.OS === 'ios' ? 'apple' : 'google'
      );
      if (res.data) {
        updateUser(res.data);
      }
      Alert.alert(res.restored ? 'Purchases Restored' : 'No Active Purchases', res.message);
      if (res.restored) {
        navigation.replace('Subscription');
      }
    } catch (err: any) {
      Alert.alert('Restore Failed', err?.message || 'Unable to verify purchases right now.');
    } finally {
      setRestoring(false);
    }
  };

  const handleDoneExploring = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Main');
    }
  };

  // Trial Started Confirmation View (Figma #2426:1622)
  if (trialStarted) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.celebrationContainer}>
          <View style={styles.celebrationBadge}>
            <PulseFitLogoIcon width={54} height={32} color="#FE2E31" />
          </View>

          <Text style={styles.celebrationTitle}>Your free trial has started</Text>
          <Text style={styles.celebrationBody}>
            Enjoy 7 days of PulseFit Premium. We’ll remind you 2 days before it ends, then it’s{' '}
            {activeDetails.renewalNote}.
          </Text>

          <View style={styles.previewNoticeBox}>
            <Text style={styles.previewNoticeText}>
              Preview mode active: your Premium entitlement is saved to your PulseFit account with no
              card charge during testing.
            </Text>
          </View>

          <View style={styles.celebrationActions}>
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleDoneExploring}
              activeOpacity={0.88}
            >
              <Text style={styles.primaryButtonText}>Start exploring</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.linkButton}
              onPress={() => navigation.replace('Subscription')}
              activeOpacity={0.7}
            >
              <Text style={styles.linkButtonText}>Manage subscription</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // Paywall View (Figma #2426:1366)
  return (
    <SafeAreaView style={styles.container}>
      <ScreenHeader />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.heroTitle}>Unlock PulseFit Premium</Text>
        <Text style={styles.heroSubtitle}>Train smarter with plans built around you.</Text>

        {/* Feature Checklist */}
        <View style={styles.featureList}>
          {PREMIUM_FEATURES.map((feature) => (
            <View key={feature} style={styles.featureRow}>
              <View style={styles.featureCheckCircle}>
                <CheckIcon size={14} color="#FE2E31" />
              </View>
              <Text style={styles.featureText}>{feature}</Text>
            </View>
          ))}
        </View>

        {/* Plan Selector Cards (Figma #2426:1430 & #2426:1444) */}
        <View style={styles.planCards}>
          {(['yearly', 'monthly'] as const).map((planKey) => {
            const plan = PLAN_DETAILS[planKey];
            const isSelected = selectedPlan === planKey;
            return (
              <TouchableOpacity
                key={plan.id}
                style={[styles.planCard, isSelected && styles.planCardSelected]}
                onPress={() => setSelectedPlan(plan.id)}
                activeOpacity={0.85}
              >
                <View style={styles.planLeftCol}>
                  <View style={styles.planTitleRow}>
                    <Text style={styles.planTitle}>{plan.title}</Text>
                    {plan.badge ? (
                      <View style={styles.bestValueBadge}>
                        <Text style={styles.bestValueText}>{plan.badge}</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.planSublabel}>{plan.sublabel}</Text>
                </View>

                <Text style={styles.planPrice}>{plan.priceText}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Sandbox Billing Transparency Card */}
        <View style={styles.sandboxCard}>
          <CrownIcon size={18} color="#FE2E31" />
          <Text style={styles.sandboxText}>
            Preview entitlement: starting the 7-day trial unlocks Premium features immediately without
            requiring store billing setup.
          </Text>
        </View>

        {/* Active Premium Banner / Main CTA */}
        {isAlreadyPremium ? (
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => navigation.replace('Subscription')}
            activeOpacity={0.88}
          >
            <Text style={styles.primaryButtonText}>Manage current subscription</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.primaryButton, submitting && styles.buttonDisabled]}
            onPress={handleStartTrial}
            disabled={submitting}
            activeOpacity={0.88}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryButtonText}>Start 7-day free trial</Text>
            )}
          </TouchableOpacity>
        )}

        <Text style={styles.billingFootnote}>
          Then {activeDetails.renewalNote}. Cancel any time in your {storeName} settings.
        </Text>

        {/* Footer Utility Links */}
        <View style={styles.footerLinks}>
          <TouchableOpacity onPress={handleRestore} disabled={restoring} activeOpacity={0.7}>
            <Text style={styles.footerLinkText}>
              {restoring ? 'Restoring...' : 'Restore purchases'}
            </Text>
          </TouchableOpacity>
          <Text style={styles.footerDot}>·</Text>
          <TouchableOpacity onPress={() => navigation.navigate('TermsOfService')} activeOpacity={0.7}>
            <Text style={styles.footerLinkText}>Terms</Text>
          </TouchableOpacity>
          <Text style={styles.footerDot}>·</Text>
          <TouchableOpacity onPress={() => navigation.navigate('PrivacyPolicy')} activeOpacity={0.7}>
            <Text style={styles.footerLinkText}>Privacy</Text>
          </TouchableOpacity>
        </View>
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
    paddingTop: 8,
    paddingBottom: 36,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#111111',
    lineHeight: 35,
    marginBottom: 8,
  },
  heroSubtitle: {
    fontSize: 15,
    color: '#5C5C5C',
    marginBottom: 24,
  },
  featureList: {
    gap: 14,
    marginBottom: 28,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  featureCheckCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FFF5F5',
    borderWidth: 1,
    borderColor: '#FFC9CA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#111111',
    flex: 1,
  },
  planCards: {
    gap: 12,
    marginBottom: 20,
  },
  planCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 17,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#E8E8E8',
    backgroundColor: '#FFFFFF',
  },
  planCardSelected: {
    borderColor: '#FE2E31',
    backgroundColor: '#FFFBFB',
  },
  planLeftCol: {
    gap: 4,
    flex: 1,
    paddingRight: 12,
  },
  planTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  planTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111111',
  },
  bestValueBadge: {
    backgroundColor: '#FFF5F5',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  bestValueText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FE2E31',
    letterSpacing: 0.4,
  },
  planSublabel: {
    fontSize: 13,
    color: '#5C5C5C',
  },
  planPrice: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111111',
  },
  sandboxCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#FFF5F5',
    borderRadius: 14,
    padding: 14,
    marginBottom: 28,
  },
  sandboxText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    color: '#5C5C5C',
  },
  primaryButton: {
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FE2E31',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  billingFootnote: {
    fontSize: 12,
    color: '#5C5C5C',
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 18,
  },
  footerLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 22,
  },
  footerLinkText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FE2E31',
  },
  footerDot: {
    fontSize: 13,
    color: '#AAAAAA',
  },
  // Celebration View (#2426:1622)
  celebrationContainer: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 64,
    paddingBottom: 36,
    alignItems: 'center',
  },
  celebrationBadge: {
    width: 98,
    height: 98,
    borderRadius: 49,
    backgroundColor: '#FFF5F5',
    borderWidth: 1.5,
    borderColor: '#FFC9CA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
  },
  celebrationTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111111',
    textAlign: 'center',
    marginBottom: 12,
  },
  celebrationBody: {
    fontSize: 15,
    color: '#5C5C5C',
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 316,
    marginBottom: 24,
  },
  previewNoticeBox: {
    backgroundColor: '#FFFBFB',
    borderWidth: 1,
    borderColor: '#E8E8E8',
    borderRadius: 14,
    padding: 14,
    width: '100%',
  },
  previewNoticeText: {
    fontSize: 12,
    color: '#5C5C5C',
    lineHeight: 18,
    textAlign: 'center',
  },
  celebrationActions: {
    marginTop: 'auto',
    width: '100%',
    alignItems: 'center',
    gap: 16,
  },
  linkButton: {
    paddingVertical: 8,
  },
  linkButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FE2E31',
  },
});
