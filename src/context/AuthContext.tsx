import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User, AuthTokens } from '../types/auth.types';
import { authService } from '../services/auth.service';
import { signOutFromGoogle } from '../services/googleAuth.service';
import { notificationService } from '../services/notification.service';
import { billingService } from '../services/billing.service';
import { clearAllCaches } from '../utils/cache.util';

const ACCESS_TOKEN_KEY = '@pulsefit_access_token';
const REFRESH_TOKEN_KEY = '@pulsefit_refresh_token';
const CACHED_USER_KEY = '@pulsefit_cached_user';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signup: (data: { email: string; password: string; name?: string }) => Promise<any>;
  signin: (data: { email: string; password: string }) => Promise<void>;
  verifyEmail: (data: { email: string; code: string }) => Promise<void>;
  resendCode: (email: string) => Promise<any>;
  forgotPassword: (email: string) => Promise<any>;
  resetPassword: (data: { email: string; code: string; newPassword: string }) => Promise<any>;
  oauthLogin: (data: { provider: 'google' | 'apple'; idToken: string; name?: string; avatarUrl?: string }) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: (confirmText: string) => Promise<void>;
  updateUser: (updatedUser: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    loadStoredSession();
  }, []);

  const syncSessionIntegrations = (activeUser: User) => {
    billingService.configureForUser(activeUser.id).catch(() => {});
    notificationService.registerPushToken().catch(() => {});
    const remindersOn =
      activeUser.notificationSettings?.workoutReminders !== false &&
      activeUser.onboarding?.remindersEnabled !== false;
    const days = activeUser.onboarding?.weeklyDays || [];
    if (remindersOn && days.length > 0) {
      notificationService
        .scheduleWorkoutReminders(days, activeUser.onboarding?.preferredTime || '07:00 AM', true)
        .catch(() => {});
    }
  };

  const persistUser = useCallback(async (nextUser: User | null) => {
    try {
      if (nextUser) {
        await AsyncStorage.setItem(CACHED_USER_KEY, JSON.stringify(nextUser));
      } else {
        await AsyncStorage.removeItem(CACHED_USER_KEY);
      }
    } catch {
      // Ignore storage persistence failures
    }
  }, []);

  const loadStoredSession = async () => {
    let hydratedFromCache = false;
    try {
      const pairs = await AsyncStorage.multiGet([ACCESS_TOKEN_KEY, CACHED_USER_KEY]);
      const accessToken = pairs[0]?.[1];
      const cachedUserRaw = pairs[1]?.[1];

      if (!accessToken) {
        await persistUser(null);
        return;
      }

      if (cachedUserRaw) {
        try {
          const cachedUser = JSON.parse(cachedUserRaw) as User;
          if (cachedUser?.id) {
            setUser(cachedUser);
            setIsLoading(false);
            hydratedFromCache = true;
            syncSessionIntegrations(cachedUser);
          }
        } catch {
          // Malformed cached user; fall through to network fetch
        }
      }

      // Silently refresh user profile in background when hydrated, or await on fresh cache
      try {
        const res = await authService.getMe();
        if (res.success && res.data) {
          setUser(res.data);
          persistUser(res.data);
          if (!hydratedFromCache) {
            syncSessionIntegrations(res.data);
          }
        }
      } catch (err: any) {
        const status = err?.status;
        // Only invalidate session on explicit 401/403; keep cached session if temporarily offline/waking
        if (status === 401 || status === 403 || !hydratedFromCache) {
          if (status === 401 || status === 403) {
            await AsyncStorage.multiRemove([ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, CACHED_USER_KEY]);
            await clearAllCaches();
            setUser(null);
          }
        }
      }
    } finally {
      setIsLoading(false);
    }
  };

  const storeTokens = async (tokens?: AuthTokens) => {
    if (tokens?.accessToken) {
      await AsyncStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
    }
    if (tokens?.refreshToken) {
      await AsyncStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
    }
  };

  const signup = async (data: { email: string; password: string; name?: string }) => {
    return authService.signup(data);
  };

  const signin = async (data: { email: string; password: string }) => {
    const res = await authService.signin(data);
    if (res.tokens) {
      await storeTokens(res.tokens);
    }
    if (res.user) {
      setUser(res.user);
      persistUser(res.user);
      syncSessionIntegrations(res.user);
    }
  };

  const verifyEmail = async (data: { email: string; code: string }) => {
    const res = await authService.verifyEmail(data);
    if (res.tokens) {
      await storeTokens(res.tokens);
    }
    if (res.user) {
      setUser(res.user);
      persistUser(res.user);
      syncSessionIntegrations(res.user);
    }
  };

  const resendCode = async (email: string) => {
    return authService.resendCode({ email });
  };

  const forgotPassword = async (email: string) => {
    return authService.forgotPassword({ email });
  };

  const resetPassword = async (data: { email: string; code: string; newPassword: string }) => {
    return authService.resetPassword(data);
  };

  const oauthLogin = async (data: { provider: 'google' | 'apple'; idToken: string; name?: string; avatarUrl?: string }) => {
    const res = await authService.oauthLogin(data);
    if (res.tokens) {
      await storeTokens(res.tokens);
    }
    if (res.user) {
      setUser(res.user);
      persistUser(res.user);
      syncSessionIntegrations(res.user);
    }
  };

  const logout = async () => {
    try {
      await authService.logout();
    } catch {}
    await signOutFromGoogle();
    await billingService.logOutUser().catch(() => {});
    await notificationService.cancelAllReminders().catch(() => {});
    await AsyncStorage.multiRemove([ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, CACHED_USER_KEY]);
    await clearAllCaches();
    setUser(null);
  };

  const deleteAccount = async (confirmText: string) => {
    await authService.deleteAccount(confirmText);
    await signOutFromGoogle();
    await billingService.logOutUser().catch(() => {});
    await notificationService.cancelAllReminders().catch(() => {});
    await AsyncStorage.multiRemove([ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, CACHED_USER_KEY]);
    await clearAllCaches();
    setUser(null);
  };

  const updateUser = useCallback(
    (updatedFields: Partial<User>) => {
      setUser((prev) => {
        if (!prev) return prev;
        const next = { ...prev, ...updatedFields };
        persistUser(next);
        return next;
      });
    },
    [persistUser]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user && user.isEmailVerified),
        signup,
        signin,
        verifyEmail,
        resendCode,
        forgotPassword,
        resetPassword,
        oauthLogin,
        logout,
        deleteAccount,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

