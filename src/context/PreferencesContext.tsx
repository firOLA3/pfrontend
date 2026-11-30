import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './AuthContext';
import { userService } from '../services/user.service';
import { darkColors, lightColors, ThemeColors } from '../theme/colors';

export type SupportedLanguage = 'en' | 'es' | 'fr' | 'pt' | 'de' | 'it';
export type AppearanceMode = 'light' | 'dark' | 'system';

const STORAGE_LANG_KEY = '@pulsefit_language';
const STORAGE_APPEARANCE_KEY = '@pulsefit_appearance';

export interface LanguageOption {
  code: SupportedLanguage;
  label: string;
  englishName: string;
  sublabel?: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English', englishName: 'English', sublabel: 'Default' },
  { code: 'es', label: 'Español', englishName: 'Spanish' },
  { code: 'fr', label: 'Français', englishName: 'French' },
  { code: 'pt', label: 'Português', englishName: 'Portuguese' },
  { code: 'de', label: 'Deutsch', englishName: 'German' },
  { code: 'it', label: 'Italiano', englishName: 'Italian' },
];

type TranslationKey =
  | 'tabHome'
  | 'tabExplore'
  | 'tabProgress'
  | 'tabCommunity'
  | 'tabProfile'
  | 'settingsTitle'
  | 'notificationsTitle'
  | 'languageTitle'
  | 'appearanceTitle'
  | 'profileTitle'
  | 'menuTitle'
  | 'preferences'
  | 'account'
  | 'dangerZone'
  | 'appearanceLight'
  | 'appearanceDark'
  | 'appearanceSystem';

const TRANSLATIONS: Record<SupportedLanguage, Record<TranslationKey, string>> = {
  en: {
    tabHome: 'Home',
    tabExplore: 'Explore',
    tabProgress: 'Progress',
    tabCommunity: 'Community',
    tabProfile: 'Profile',
    settingsTitle: 'Settings',
    notificationsTitle: 'Notifications',
    languageTitle: 'Language',
    appearanceTitle: 'Appearance',
    profileTitle: 'Profile',
    menuTitle: 'Menu',
    preferences: 'Preferences',
    account: 'Account',
    dangerZone: 'Danger Zone',
    appearanceLight: 'Light',
    appearanceDark: 'Dark',
    appearanceSystem: 'Match system',
  },
  es: {
    tabHome: 'Inicio',
    tabExplore: 'Explorar',
    tabProgress: 'Progreso',
    tabCommunity: 'Comunidad',
    tabProfile: 'Perfil',
    settingsTitle: 'Ajustes',
    notificationsTitle: 'Notificaciones',
    languageTitle: 'Idioma',
    appearanceTitle: 'Apariencia',
    profileTitle: 'Perfil',
    menuTitle: 'Menú',
    preferences: 'Preferencias',
    account: 'Cuenta',
    dangerZone: 'Zona de peligro',
    appearanceLight: 'Claro',
    appearanceDark: 'Oscuro',
    appearanceSystem: 'Según el sistema',
  },
  fr: {
    tabHome: 'Accueil',
    tabExplore: 'Explorer',
    tabProgress: 'Progrès',
    tabCommunity: 'Communauté',
    tabProfile: 'Profil',
    settingsTitle: 'Paramètres',
    notificationsTitle: 'Notifications',
    languageTitle: 'Langue',
    appearanceTitle: 'Apparence',
    profileTitle: 'Profil',
    menuTitle: 'Menu',
    preferences: 'Préférences',
    account: 'Compte',
    dangerZone: 'Zone de danger',
    appearanceLight: 'Clair',
    appearanceDark: 'Sombre',
    appearanceSystem: 'Système',
  },
  pt: {
    tabHome: 'Início',
    tabExplore: 'Explorar',
    tabProgress: 'Progresso',
    tabCommunity: 'Comunidade',
    tabProfile: 'Perfil',
    settingsTitle: 'Configurações',
    notificationsTitle: 'Notificações',
    languageTitle: 'Idioma',
    appearanceTitle: 'Aparência',
    profileTitle: 'Perfil',
    menuTitle: 'Menu',
    preferences: 'Preferências',
    account: 'Conta',
    dangerZone: 'Zona de perigo',
    appearanceLight: 'Claro',
    appearanceDark: 'Escuro',
    appearanceSystem: 'Sistema',
  },
  de: {
    tabHome: 'Start',
    tabExplore: 'Entdecken',
    tabProgress: 'Fortschritt',
    tabCommunity: 'Community',
    tabProfile: 'Profil',
    settingsTitle: 'Einstellungen',
    notificationsTitle: 'Benachrichtigungen',
    languageTitle: 'Sprache',
    appearanceTitle: 'Erscheinungsbild',
    profileTitle: 'Profil',
    menuTitle: 'Menü',
    preferences: 'Einstellungen',
    account: 'Konto',
    dangerZone: 'Gefahrenbereich',
    appearanceLight: 'Hell',
    appearanceDark: 'Dunkel',
    appearanceSystem: 'System',
  },
  it: {
    tabHome: 'Home',
    tabExplore: 'Esplora',
    tabProgress: 'Progressi',
    tabCommunity: 'Community',
    tabProfile: 'Profilo',
    settingsTitle: 'Impostazioni',
    notificationsTitle: 'Notifiche',
    languageTitle: 'Lingua',
    appearanceTitle: 'Aspetto',
    profileTitle: 'Profilo',
    menuTitle: 'Menu',
    preferences: 'Preferenze',
    account: 'Account',
    dangerZone: 'Zona pericolosa',
    appearanceLight: 'Chiaro',
    appearanceDark: 'Scuro',
    appearanceSystem: 'Sistema',
  },
};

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
