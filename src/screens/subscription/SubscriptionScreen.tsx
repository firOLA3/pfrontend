import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../types/navigation.types';
import { useAuth } from '../../context/AuthContext';
import { useAppPreferences } from '../../context/PreferencesContext';
import { userService } from '../../services/user.service';
import { billingService } from '../../services/billing.service';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { CrownIcon } from '../../components/icons';

type Props = NativeStackScreenProps<RootStackParamList, 'Subscription'>;

export const SubscriptionScreen: React.FC<Props> = ({ navigation }) => {
  const { user, updateUser } = useAuth();
  const { themeColors, t } = useAppPreferences();
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const sub = user?.subscription;
  const plan = sub?.plan || null;
  const status = sub?.status || 'none';
  const hasEntitlement = sub?.tier === 'premium' && status !== 'none' && status !== 'expired';

  const platformStoreName = Platform.OS === 'ios' ? 'Apple ID' : 'Google Play';
  const billedThroughLabel =
    sub?.provider === 'apple'
      ? 'Apple ID'
      : sub?.provider === 'google'
        ? 'Google Play'
        : sub?.provider === 'revenuecat'
          ? `${platformStoreName} (RevenueCat)`
          : `PulseFit Preview (${Platform.OS === 'ios' ? 'iOS' : 'Android'})`;

  const formatDate = (iso?: string) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const getTrialDaysLeft = () => {
    if (!sub?.trialEndsAt) return 7;
    const msLeft = new Date(sub.trialEndsAt).getTime() - Date.now();
    return Math.max(0, Math.ceil(msLeft / (1000 * 60 * 60 * 24)));
  };

  const getSummarySubtitle = () => {
    const planLabel = plan === 'monthly' ? 'Monthly' : 'Yearly';
    if (status === 'trialing') {
      const daysLeft = getTrialDaysLeft();
      return `${planLabel} · Free trial, ${daysLeft} day${daysLeft === 1 ? '' : 's'} left`;
    }
    if (status === 'canceled') {
      return `${planLabel} · Canceled (ends ${formatDate(sub?.renewsAt || sub?.trialEndsAt)})`;
    }
    if (status === 'active') {
      return `${planLabel} · Active`;
    }
    return 'Free Tier · Core workouts unlocked';
  };

  const handleChangePlan = () => {
    const nextPlan: 'monthly' | 'yearly' = plan === 'yearly' ? 'monthly' : 'yearly';
    const nextPrice = nextPlan === 'yearly' ? '$59.99 / year' : '$9.99 / month';

    Alert.alert(
      'Change Plan',
      `Switch your subscription to the ${nextPlan === 'yearly' ? 'Yearly' : 'Monthly'} plan (${nextPrice})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: `Switch to ${nextPlan === 'yearly' ? 'Yearly' : 'Monthly'}`,
          onPress: async () => {
            try {
              setBusyAction('change');
              if (
                sub?.provider &&
                sub.provider !== 'sandbox' &&
                billingService.isLiveBillingAvailable()
              ) {
                const res = await billingService.purchasePlan(nextPlan, user?.id);
                if (res.cancelled) return;
                if (res.user) updateUser(res.user);
                Alert.alert('Plan Updated', `Switched subscription plan to ${nextPlan}.`);
              } else {
                const res = await userService.changeSubscriptionPlan(nextPlan);
                if (res.data) updateUser(res.data);
                Alert.alert('Plan Updated', res.message);
              }
            } catch (err: any) {
              Alert.alert('Update Failed', err?.message || 'Could not change plan right now.');
            } finally {
              setBusyAction(null);
            }
          },
        },
      ]
    );
  };

  const handleRestore = async () => {
    try {
      setBusyAction('restore');
      const res = await billingService.restorePurchases(user?.id);
      if (res.user) updateUser(res.user);
      Alert.alert(res.restored ? 'Purchases Restored' : 'Restore Purchases', res.message);
    } catch (err: any) {
      Alert.alert('Restore Failed', err?.message || 'Unable to verify purchases right now.');
    } finally {
      setBusyAction(null);
    }
  };

  const openStoreSubscriptions = () => {
    const url =
      Platform.OS === 'ios'
        ? 'https://apps.apple.com/account/subscriptions'
        : 'https://play.google.com/store/account/subscriptions';
    Linking.openURL(url).catch(() => {
      Alert.alert(
        'Manage Subscriptions',
        `Open your ${platformStoreName} account settings to view or cancel active subscriptions.`
      );
    });
  };

  const handleCancelSubscription = () => {
    if (sub?.provider === 'sandbox' || !sub?.provider) {
      Alert.alert(
        'Cancel Subscription',
        'Cancel your preview Premium renewal? You will keep access until the end of the current period.',
        [
          { text: 'Keep Subscription', style: 'cancel' },
          {
            text: 'Cancel Renewal',
            style: 'destructive',
            onPress: async () => {
              try {
                setBusyAction('cancel');
                const res = await userService.cancelSubscription();
                if (res.data) updateUser(res.data);
                Alert.alert('Subscription Canceled', res.message);
              } catch (err: any) {
                Alert.alert('Error', err?.message || 'Unable to cancel subscription.');
              } finally {
                setBusyAction(null);
              }
            },
          },
        ]
      );
      return;
    }

    openStoreSubscriptions();
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      <ScreenHeader title={t('subscriptionTitle')} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Status Summary Card (Figma #2426:1681) */}
        <View
          style={[
            styles.summaryCard,
            { backgroundColor: themeColors.primarySoft, borderColor: themeColors.primaryBorder },
          ]}
        >
          <View style={styles.summaryHeaderRow}>
            <View style={[styles.summaryIconBox, { backgroundColor: themeColors.surface }]}>
              <CrownIcon size={20} color="#FE2E31" />
            </View>
            <View style={styles.summaryTextCol}>
              <Text style={[styles.summaryTitle, { color: themeColors.textHeading }]}>
                {hasEntitlement ? 'PulseFit Premium' : 'PulseFit Free'}
              </Text>
              <Text style={[styles.summarySubtitle, { color: themeColors.textMuted }]}>
                {getSummarySubtitle()}
              </Text>
            </View>
          </View>
        </View>

        {hasEntitlement ? (
          <>
            {/* Key / Value Rows (Figma #2426:1688) */}
            <View
              style={[
                styles.detailsCard,
                { backgroundColor: themeColors.surface, borderColor: themeColors.border },
              ]}
            >
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: themeColors.textMuted }]}>Plan</Text>
                <Text style={[styles.detailValue, { color: themeColors.textHeading }]}>
                  {plan === 'monthly' ? 'Monthly' : 'Yearly'}
                </Text>
              </View>
              <View style={[styles.divider, { backgroundColor: themeColors.border }]} />

              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: themeColors.textMuted }]}>Price</Text>
                <Text style={[styles.detailValue, { color: themeColors.textHeading }]}>
                  {plan === 'monthly' ? '$9.99 / month' : '$59.99 / year'}
                </Text>
              </View>
              <View style={[styles.divider, { backgroundColor: themeColors.border }]} />

              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: themeColors.textMuted }]}>
                  {status === 'canceled' ? 'Access ends on' : 'Renews on'}
                </Text>
                <Text style={[styles.detailValue, { color: themeColors.textHeading }]}>
                  {formatDate(sub?.renewsAt || sub?.trialEndsAt)}
                </Text>
              </View>
              <View style={[styles.divider, { backgroundColor: themeColors.border }]} />

              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: themeColors.textMuted }]}>
                  Billed through
                </Text>
                <Text style={[styles.detailValue, { color: themeColors.textHeading }]}>
                  {billedThroughLabel}
                </Text>
              </View>
            </View>

            {/* Primary CTA: Change plan */}
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleChangePlan}
              disabled={busyAction !== null}
              activeOpacity={0.88}
            >
              {busyAction === 'change' ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryButtonText}>Change plan</Text>
              )}
            </TouchableOpacity>

            {/* Secondary CTA: Restore purchases */}
            <TouchableOpacity
              style={[
                styles.secondaryButton,
                { backgroundColor: themeColors.surface, borderColor: themeColors.border },
              ]}
              onPress={handleRestore}
              disabled={busyAction !== null}
              activeOpacity={0.85}
            >
              {busyAction === 'restore' ? (
                <ActivityIndicator size="small" color={themeColors.textHeading} />
              ) : (
                <Text style={[styles.secondaryButtonText, { color: themeColors.textHeading }]}>
                  Restore purchases
                </Text>
              )}
            </TouchableOpacity>

            {/* Bottom Cancellation Block (Figma #2426:1725) */}
            {status !== 'canceled' ? (
              <View style={styles.cancelFooter}>
                <TouchableOpacity
                  onPress={handleCancelSubscription}
                  disabled={busyAction !== null}
                  activeOpacity={0.7}
                >
                  <Text style={styles.cancelLinkText}>Cancel subscription</Text>
                </TouchableOpacity>
                <Text style={[styles.cancelSubtext, { color: themeColors.textMuted }]}>
                  Opens your {platformStoreName} subscriptions or ends preview renewal.
                </Text>
              </View>
            ) : (
              <View style={styles.cancelFooter}>
                <TouchableOpacity onPress={openStoreSubscriptions} activeOpacity={0.7}>
                  <Text style={styles.cancelLinkText}>Open {platformStoreName} subscriptions</Text>
                </TouchableOpacity>
                <Text style={[styles.cancelSubtext, { color: themeColors.textMuted }]}>
                  Your trial/period auto-renewal has been canceled.
                </Text>
              </View>
            )}
          </>
        ) : (
          <>
            <View
              style={[
                styles.freeInfoCard,
                { backgroundColor: themeColors.surface, borderColor: themeColors.border },
              ]}
            >
              <Text style={[styles.freeInfoTitle, { color: themeColors.textHeading }]}>
                Get more with PulseFit Premium
              </Text>
              <Text style={[styles.freeInfoText, { color: themeColors.textSecondary }]}>
                Start a 7-day free trial to unlock unlimited programs, adaptive weekly schedules, and
                advanced progress insights.
              </Text>
            </View>

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => navigation.navigate('Premium')}
              activeOpacity={0.88}
            >
              <Text style={styles.primaryButtonText}>Start 7-day free trial</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.secondaryButton,
                { backgroundColor: themeColors.surface, borderColor: themeColors.border },
              ]}
              onPress={handleRestore}
              disabled={busyAction !== null}
              activeOpacity={0.85}
            >
              {busyAction === 'restore' ? (
                <ActivityIndicator size="small" color={themeColors.textHeading} />
              ) : (
                <Text style={[styles.secondaryButtonText, { color: themeColors.textHeading }]}>
                  Restore purchases
                </Text>
              )}
            </TouchableOpacity>
          </>
        )}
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
    paddingBottom: 40,
  },
  summaryCard: {
    backgroundColor: '#FFFBFB',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: 'rgba(254, 46, 49, 0.25)',
    padding: 18,
    marginBottom: 24,
  },
  summaryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  summaryIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#FFF5F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryTextCol: {
    flex: 1,
    gap: 3,
  },
  summaryTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: '#111111',
  },
  summarySubtitle: {
    fontSize: 13,
    color: '#5C5C5C',
  },
  detailsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    paddingHorizontal: 16,
    marginBottom: 28,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    gap: 12,
  },
  detailLabel: {
    fontSize: 15,
    color: '#5C5C5C',
  },
  detailValue: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111111',
    textAlign: 'right',
    flexShrink: 1,
  },
  divider: {
    height: 1,
    backgroundColor: '#F2F2F2',
  },
  freeInfoCard: {
    backgroundColor: '#FFFBFB',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    padding: 18,
    marginBottom: 24,
    gap: 8,
  },
  freeInfoTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111111',
  },
  freeInfoText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#5C5C5C',
  },
  primaryButton: {
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FE2E31',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  secondaryButton: {
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E8E8E8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111111',
  },
  cancelFooter: {
    alignItems: 'center',
    marginTop: 40,
    gap: 8,
  },
  cancelLinkText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FE2E31',
  },
  cancelSubtext: {
    fontSize: 12,
    color: '#5C5C5C',
    textAlign: 'center',
  },
});
