import { NativeModules, Platform } from 'react-native';
import Purchases, {
  CustomerInfo,
  LOG_LEVEL,
  PurchasesPackage,
  PURCHASES_ERROR_CODE,
} from 'react-native-purchases';
import { User } from '../types/auth.types';
import { userService } from './user.service';

const ANDROID_API_KEY = (process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY || '').trim();
const IOS_API_KEY = (process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY || '').trim();
const ENTITLEMENT_ID = (process.env.EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID || 'premium').trim();

export interface PlanPricingOption {
  id: 'yearly' | 'monthly';
  priceText: string;
  sublabel: string;
  renewalNote: string;
  pkg?: PurchasesPackage;
}

const DEFAULT_PLANS: Record<'yearly' | 'monthly', PlanPricingOption> = {
  yearly: {
    id: 'yearly',
    priceText: '$59.99 / year',
    sublabel: '$5.00 per month',
    renewalNote: '$59.99 per year',
  },
  monthly: {
    id: 'monthly',
    priceText: '$9.99 / month',
    sublabel: 'Cancel any time',
    renewalNote: '$9.99 per month',
  },
};

const getPlatformApiKey = (): string => {
  if (Platform.OS === 'android') return ANDROID_API_KEY;
  if (Platform.OS === 'ios') return IOS_API_KEY;
  return '';
};

const hasNativePurchasesModule = (): boolean =>
  Platform.OS !== 'web' && Boolean(NativeModules?.RNPurchases);

let configuredForUser: string | null | undefined;

const ensureConfigured = async (appUserId?: string): Promise<boolean> => {
  const apiKey = getPlatformApiKey();
  if (!apiKey || !hasNativePurchasesModule()) {
    return false;
  }

  try {
    const alreadyConfigured = await Purchases.isConfigured();
    if (!alreadyConfigured) {
      if (__DEV__) {
        Purchases.setLogLevel(LOG_LEVEL.INFO).catch(() => {});
      }
      Purchases.configure({
        apiKey,
        appUserID: appUserId || undefined,
      });
      configuredForUser = appUserId || null;
      return true;
    }

    if (appUserId && configuredForUser !== appUserId) {
      await Purchases.logIn(appUserId);
      configuredForUser = appUserId;
    }
    return true;
  } catch {
    return false;
  }
};

const syncCustomerInfoToBackend = async (
  customerInfo: CustomerInfo,
  fallbackPlan?: 'monthly' | 'yearly'
): Promise<{ active: boolean; user?: User }> => {
  const entitlement =
    customerInfo.entitlements.active[ENTITLEMENT_ID] ||
    Object.values(customerInfo.entitlements.active)[0];

  if (!entitlement) {
    const res = await userService.syncRevenueCatSubscription({
      entitlementId: ENTITLEMENT_ID,
      isActive: false,
      willRenew: false,
      plan: fallbackPlan,
    });
    return { active: false, user: res.data };
  }

  const productId = entitlement.productIdentifier || '';
  const plan: 'monthly' | 'yearly' =
    productId.toLowerCase().includes('month')
      ? 'monthly'
      : productId.toLowerCase().includes('year') || productId.toLowerCase().includes('annual')
        ? 'yearly'
        : fallbackPlan || 'yearly';

  const res = await userService.syncRevenueCatSubscription({
    productIdentifier: productId,
    entitlementId: entitlement.identifier || ENTITLEMENT_ID,
    plan,
    store: entitlement.store,
    isActive: entitlement.isActive,
    willRenew: entitlement.willRenew,
    periodType: entitlement.periodType,
    expirationDate: entitlement.expirationDate,
  });

  return { active: Boolean(entitlement.isActive), user: res.data };
};

export const billingService = {
  /** Returns true when a RevenueCat public SDK key and native module are both available. */
  isLiveBillingAvailable(): boolean {
    return Boolean(getPlatformApiKey()) && hasNativePurchasesModule();
  },

  /** Returns true when a RevenueCat public key is configured for the active platform. */
  hasConfiguredApiKey(): boolean {
    return Boolean(getPlatformApiKey());
  },

  async configureForUser(userId?: string): Promise<boolean> {
    return ensureConfigured(userId);
  },

  async logOutUser(): Promise<void> {
    configuredForUser = null;
    if (!hasNativePurchasesModule() || !getPlatformApiKey()) return;
    try {
      const configured = await Purchases.isConfigured();
      if (configured) {
        await Purchases.logOut();
      }
    } catch {}
  },

  /**
   * Loads localized yearly & monthly offering packages from RevenueCat when configured,
   * falling back cleanly to Figma reference prices in preview/dev setups.
   */
  async getPlanPricing(userId?: string): Promise<{
    liveStoreLoaded: boolean;
    plans: Record<'yearly' | 'monthly', PlanPricingOption>;
  }> {
    const fallback = {
      liveStoreLoaded: false,
      plans: {
        yearly: { ...DEFAULT_PLANS.yearly },
        monthly: { ...DEFAULT_PLANS.monthly },
      },
    };

    const ready = await ensureConfigured(userId);
    if (!ready) return fallback;

    try {
      const offerings = await Purchases.getOfferings();
      const packages = offerings.current?.availablePackages || [];
      if (packages.length === 0) return fallback;

      const annualPkg =
        offerings.current?.annual ||
        packages.find(
          (p) =>
            p.packageType === 'ANNUAL' ||
            p.identifier.toLowerCase().includes('annual') ||
            p.identifier.toLowerCase().includes('year')
        );
      const monthlyPkg =
        offerings.current?.monthly ||
        packages.find(
          (p) =>
            p.packageType === 'MONTHLY' ||
            p.identifier.toLowerCase().includes('month')
        );

      return {
        liveStoreLoaded: Boolean(annualPkg || monthlyPkg),
        plans: {
          yearly: annualPkg
            ? {
                id: 'yearly',
                priceText: `${annualPkg.product.priceString} / year`,
                sublabel: annualPkg.product.pricePerMonthString
                  ? `${annualPkg.product.pricePerMonthString} per month`
                  : DEFAULT_PLANS.yearly.sublabel,
                renewalNote: `${annualPkg.product.priceString} per year`,
                pkg: annualPkg,
              }
            : fallback.plans.yearly,
          monthly: monthlyPkg
            ? {
                id: 'monthly',
                priceText: `${monthlyPkg.product.priceString} / month`,
                sublabel: 'Cancel any time',
                renewalNote: `${monthlyPkg.product.priceString} per month`,
                pkg: monthlyPkg,
              }
            : fallback.plans.monthly,
        },
      };
    } catch {
      return fallback;
    }
  },

  /**
   * Executes a live RevenueCat store purchase and syncs the resulting entitlement
   * with the PulseFit backend.
   */
  async purchasePlan(
    plan: 'yearly' | 'monthly',
    userId?: string,
    preloadedPkg?: PurchasesPackage
  ): Promise<{ cancelled?: boolean; user?: User; mode: 'revenuecat' | 'sandbox' }> {
    const ready = await ensureConfigured(userId);
    if (!ready) {
      const res = await userService.startTrial(plan, 'sandbox');
      return { user: res.data, mode: 'sandbox' };
    }

    let pkg = preloadedPkg;
    if (!pkg) {
      const pricing = await this.getPlanPricing(userId);
      pkg = pricing.plans[plan].pkg;
    }

    if (!pkg) {
      throw new Error(
        'Store subscription products are not configured in RevenueCat Offerings yet.'
      );
    }

    try {
      const result = await Purchases.purchasePackage(pkg);
      const synced = await syncCustomerInfoToBackend(result.customerInfo, plan);
      return { user: synced.user, mode: 'revenuecat' };
    } catch (err: any) {
      if (
        err?.userCancelled ||
        err?.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR
      ) {
        return { cancelled: true, mode: 'revenuecat' };
      }
      throw err;
    }
  },

  /**
   * Restores store receipts via RevenueCat when live billing is active,
   * otherwise validates backend entitlement state directly.
   */
  async restorePurchases(userId?: string): Promise<{
    restored: boolean;
    message: string;
    user?: User;
  }> {
    const ready = await ensureConfigured(userId);
    if (!ready) {
      const res = await userService.restorePurchases(
        Platform.OS === 'ios' ? 'apple' : 'google'
      );
      return {
        restored: res.restored,
        message: res.message,
        user: res.data,
      };
    }

    const customerInfo = await Purchases.restorePurchases();
    const synced = await syncCustomerInfoToBackend(customerInfo);
    return {
      restored: synced.active,
      message: synced.active
        ? 'Your PulseFit Premium store purchase has been restored.'
        : 'No active store subscription was found for this account.',
      user: synced.user,
    };
  },
};
