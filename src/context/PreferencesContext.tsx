import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './AuthContext';
import { userService } from '../services/user.service';
import { darkColors, lightColors, ThemeColors } from '../theme/colors';
import {
  AppearanceMode,
  SUPPORTED_LANGUAGES,
  SupportedLanguage,
  TRANSLATIONS,
  TranslationKey,
} from '../constants/translations';

export {
  SUPPORTED_LANGUAGES,
  TRANSLATIONS,
  type AppearanceMode,
  type SupportedLanguage,
  type TranslationKey,
  type LanguageOption,
} from '../constants/translations';

const STORAGE_LANG_KEY = '@pulsefit_language';
const STORAGE_APPEARANCE_KEY = '@pulsefit_appearance';

interface PreferencesContextType {
  language: SupportedLanguage;
  languageLabel: string;
  appearance: AppearanceMode;
  appearanceLabel: string;
  isDark: boolean;
  themeColors: ThemeColors;
  t: (key: TranslationKey) => string;
  setLanguage: (lang: SupportedLanguage) => Promise<void>;
  setAppearance: (mode: AppearanceMode) => Promise<void>;
}

const PreferencesContext = createContext<PreferencesContextType | undefined>(undefined);

export const PreferencesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAuthenticated, updateUser } = useAuth();
  const systemScheme = useColorScheme();

  const [language, setLanguageState] = useState<SupportedLanguage>(
    user?.preferences?.language || 'en'
  );
  const [appearance, setAppearanceState] = useState<AppearanceMode>(
    user?.preferences?.appearance || 'light'
  );

  // Load locally cached choices immediately on cold start
  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(STORAGE_LANG_KEY),
      AsyncStorage.getItem(STORAGE_APPEARANCE_KEY),
    ])
      .then(([savedLang, savedAppearance]) => {
        if (savedLang && SUPPORTED_LANGUAGES.some((item) => item.code === savedLang)) {
          setLanguageState(savedLang as SupportedLanguage);
        }
        if (
          savedAppearance === 'light' ||
          savedAppearance === 'dark' ||
          savedAppearance === 'system'
        ) {
          setAppearanceState(savedAppearance);
        }
      })
      .catch(() => {});
  }, []);

  // Reconcile when backend user profile loads/refreshes
  useEffect(() => {
    if (user?.preferences?.language) {
      setLanguageState(user.preferences.language);
      AsyncStorage.setItem(STORAGE_LANG_KEY, user.preferences.language).catch(() => {});
    }
    if (user?.preferences?.appearance) {
      setAppearanceState(user.preferences.appearance);
      AsyncStorage.setItem(STORAGE_APPEARANCE_KEY, user.preferences.appearance).catch(() => {});
    }
  }, [user?.preferences?.language, user?.preferences?.appearance]);

  const setLanguage = async (nextLang: SupportedLanguage) => {
    setLanguageState(nextLang);
    await AsyncStorage.setItem(STORAGE_LANG_KEY, nextLang).catch(() => {});
    if (isAuthenticated) {
      try {
        const res = await userService.updatePreferences({ language: nextLang });
        if (res.success && res.data) {
          updateUser(res.data);
        }
      } catch {
        // Optimistic local state already persisted
      }
    }
  };

  const setAppearance = async (nextMode: AppearanceMode) => {
    setAppearanceState(nextMode);
    await AsyncStorage.setItem(STORAGE_APPEARANCE_KEY, nextMode).catch(() => {});
    if (isAuthenticated) {
      try {
        const res = await userService.updatePreferences({ appearance: nextMode });
        if (res.success && res.data) {
          updateUser(res.data);
        }
      } catch {
        // Optimistic local state already persisted
      }
    }
  };

  const isDark = useMemo(() => {
    if (appearance === 'dark') return true;
    if (appearance === 'light') return false;
    return systemScheme === 'dark';
  }, [appearance, systemScheme]);

  const themeColors = isDark ? darkColors : lightColors;

  const languageLabel = useMemo(() => {
    return SUPPORTED_LANGUAGES.find((item) => item.code === language)?.label || 'English';
  }, [language]);

  const t = (key: TranslationKey): string => {
    return TRANSLATIONS[language]?.[key] || TRANSLATIONS.en[key];
  };

  const appearanceLabel =
    appearance === 'dark'
      ? t('appearanceDark')
      : appearance === 'system'
        ? t('appearanceSystem')
        : t('appearanceLight');

  return (
    <PreferencesContext.Provider
      value={{
        language,
        languageLabel,
        appearance,
        appearanceLabel,
        isDark,
        themeColors,
        t,
        setLanguage,
        setAppearance,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
};

export const useAppPreferences = () => {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('useAppPreferences must be used within PreferencesProvider');
  }
  return ctx;
};
