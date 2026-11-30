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
  | 'appearanceSystem'
  | 'progressTitle'
  | 'exploreTitle'
  | 'myPlanTitle'
  | 'savedWorkoutsTitle'
  | 'workoutHistoryTitle'
  | 'achievementsTitle'
  | 'connectedDevicesTitle'
  | 'editProfileTitle'
  | 'premiumTitle'
  | 'subscriptionTitle'
  | 'aboutTitle'
  | 'helpSupportTitle'
  | 'contactSupportTitle'
  | 'rateAppTitle'
  | 'sendFeedbackTitle'
  | 'termsTitle'
  | 'privacyTitle'
  | 'healthDataTitle'
  | 'findFriendsTitle'
  | 'challengesTitle'
  | 'leaderboardTitle'
  | 'forYouTab'
  | 'followingTab'
  | 'challengesTab'
  | 'logOut'
  | 'cancel'
  | 'save'
  | 'deleteAccount'
  | 'downloadMyData'
  | 'unitsLabel'
  | 'metric'
  | 'imperial'
  | 'startWorkout'
  | 'searchWorkouts'
  | 'workoutsForYou'
  | 'viewAll'
  | 'weekLabel'
  | 'monthLabel'
  | 'yearLabel'
  | 'quietHours';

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
    progressTitle: 'Progress',
    exploreTitle: 'Explore',
    myPlanTitle: 'My Plan',
    savedWorkoutsTitle: 'Saved Workouts',
    workoutHistoryTitle: 'Workout History',
    achievementsTitle: 'Achievements',
    connectedDevicesTitle: 'Connected Devices',
    editProfileTitle: 'Edit Profile',
    premiumTitle: 'PulseFit Premium',
    subscriptionTitle: 'Subscription',
    aboutTitle: 'About PulseFit',
    helpSupportTitle: 'Help & Support',
    contactSupportTitle: 'Contact Support',
    rateAppTitle: 'Rate PulseFit',
    sendFeedbackTitle: 'Send Feedback',
    termsTitle: 'Terms of Service',
    privacyTitle: 'Privacy Policy',
    healthDataTitle: 'Health Data Notice',
    findFriendsTitle: 'Find Friends',
    challengesTitle: 'Challenges',
    leaderboardTitle: 'Weekly Leaderboard',
    forYouTab: 'For You',
    followingTab: 'Following',
    challengesTab: 'Challenges',
    logOut: 'Log Out',
    cancel: 'Cancel',
    save: 'Save',
    deleteAccount: 'Delete Account',
    downloadMyData: 'Download My Data',
    unitsLabel: 'Units',
    metric: 'Metric',
    imperial: 'Imperial',
    startWorkout: 'Start Workout',
    searchWorkouts: 'Search workouts',
    workoutsForYou: 'Workouts for you',
    viewAll: 'View All',
    weekLabel: 'Week',
    monthLabel: 'Month',
    yearLabel: 'Year',
    quietHours: 'QUIET HOURS',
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
    progressTitle: 'Progreso',
    exploreTitle: 'Explorar',
    myPlanTitle: 'Mi Plan',
    savedWorkoutsTitle: 'Guardados',
    workoutHistoryTitle: 'Historial',
    achievementsTitle: 'Logros',
    connectedDevicesTitle: 'Dispositivos',
    editProfileTitle: 'Editar Perfil',
    premiumTitle: 'PulseFit Premium',
    subscriptionTitle: 'Suscripción',
    aboutTitle: 'Acerca de',
    helpSupportTitle: 'Ayuda y Soporte',
    contactSupportTitle: 'Contactar Soporte',
    rateAppTitle: 'Calificar App',
    sendFeedbackTitle: 'Enviar Opinión',
    termsTitle: 'Términos de Servicio',
    privacyTitle: 'Privacidad',
    healthDataTitle: 'Datos de Salud',
    findFriendsTitle: 'Buscar Amigos',
    challengesTitle: 'Retos',
    leaderboardTitle: 'Clasificación Semanal',
    forYouTab: 'Para Ti',
    followingTab: 'Siguiendo',
    challengesTab: 'Retos',
    logOut: 'Cerrar Sesión',
    cancel: 'Cancelar',
    save: 'Guardar',
    deleteAccount: 'Eliminar Cuenta',
    downloadMyData: 'Descargar Mis Datos',
    unitsLabel: 'Unidades',
    metric: 'Métrico',
    imperial: 'Imperial',
    startWorkout: 'Iniciar Entreno',
    searchWorkouts: 'Buscar entrenamientos',
    workoutsForYou: 'Para ti',
    viewAll: 'Ver Todo',
    weekLabel: 'Semana',
    monthLabel: 'Mes',
    yearLabel: 'Año',
    quietHours: 'HORAS DE SILENCIO',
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
    progressTitle: 'Progrès',
    exploreTitle: 'Explorer',
    myPlanTitle: 'Mon Programme',
    savedWorkoutsTitle: 'Séances Sauvées',
    workoutHistoryTitle: 'Historique',
    achievementsTitle: 'Succès',
    connectedDevicesTitle: 'Appareils Connectés',
    editProfileTitle: 'Modifier le Profil',
    premiumTitle: 'PulseFit Premium',
    subscriptionTitle: 'Abonnement',
    aboutTitle: 'À propos',
    helpSupportTitle: 'Aide & Support',
    contactSupportTitle: 'Contacter le Support',
    rateAppTitle: 'Noter l’App',
    sendFeedbackTitle: 'Envoyer un Avis',
    termsTitle: 'Conditions d’Utilisation',
    privacyTitle: 'Confidentialité',
    healthDataTitle: 'Données de Santé',
    findFriendsTitle: 'Trouver des Amis',
    challengesTitle: 'Défis',
    leaderboardTitle: 'Classement Hebdo',
    forYouTab: 'Pour Vous',
    followingTab: 'Abonnements',
    challengesTab: 'Défis',
    logOut: 'Se Déconnecter',
    cancel: 'Annuler',
    save: 'Enregistrer',
    deleteAccount: 'Supprimer le Compte',
    downloadMyData: 'Télécharger Mes Données',
    unitsLabel: 'Unités',
    metric: 'Métrique',
    imperial: 'Impérial',
    startWorkout: 'Démarrer',
    searchWorkouts: 'Rechercher des séances',
    workoutsForYou: 'Séances pour vous',
    viewAll: 'Tout Voir',
    weekLabel: 'Semaine',
    monthLabel: 'Mois',
    yearLabel: 'Année',
    quietHours: 'HEURES SILENCIEUSES',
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
    progressTitle: 'Progresso',
    exploreTitle: 'Explorar',
    myPlanTitle: 'Meu Plano',
    savedWorkoutsTitle: 'Treinos Salvos',
    workoutHistoryTitle: 'Histórico',
    achievementsTitle: 'Conquistas',
    connectedDevicesTitle: 'Dispositivos',
    editProfileTitle: 'Editar Perfil',
    premiumTitle: 'PulseFit Premium',
    subscriptionTitle: 'Assinatura',
    aboutTitle: 'Sobre',
    helpSupportTitle: 'Ajuda e Suporte',
    contactSupportTitle: 'Falar com Suporte',
    rateAppTitle: 'Avaliar App',
    sendFeedbackTitle: 'Enviar Feedback',
    termsTitle: 'Termos de Serviço',
    privacyTitle: 'Privacidade',
    healthDataTitle: 'Dados de Saúde',
    findFriendsTitle: 'Encontrar Amigos',
    challengesTitle: 'Desafios',
    leaderboardTitle: 'Ranking Semanal',
    forYouTab: 'Para Você',
    followingTab: 'Seguindo',
    challengesTab: 'Desafios',
    logOut: 'Sair',
    cancel: 'Cancelar',
    save: 'Salvar',
    deleteAccount: 'Excluir Conta',
    downloadMyData: 'Baixar Meus Dados',
    unitsLabel: 'Unidades',
    metric: 'Métrico',
    imperial: 'Imperial',
    startWorkout: 'Iniciar Treino',
    searchWorkouts: 'Buscar treinos',
    workoutsForYou: 'Treinos para você',
    viewAll: 'Ver Tudo',
    weekLabel: 'Semana',
    monthLabel: 'Mês',
    yearLabel: 'Ano',
    quietHours: 'MODO SILENCIOSO',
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
    progressTitle: 'Fortschritt',
    exploreTitle: 'Entdecken',
    myPlanTitle: 'Mein Plan',
    savedWorkoutsTitle: 'Gespeicherte Workouts',
    workoutHistoryTitle: 'Trainingsverlauf',
    achievementsTitle: 'Erfolge',
    connectedDevicesTitle: 'Verbundene Geräte',
    editProfileTitle: 'Profil bearbeiten',
    premiumTitle: 'PulseFit Premium',
    subscriptionTitle: 'Abo',
    aboutTitle: 'Über PulseFit',
    helpSupportTitle: 'Hilfe & Support',
    contactSupportTitle: 'Support kontaktieren',
    rateAppTitle: 'App bewerten',
    sendFeedbackTitle: 'Feedback senden',
    termsTitle: 'Nutzungsbedingungen',
    privacyTitle: 'Datenschutz',
    healthDataTitle: 'Gesundheitsdaten',
    findFriendsTitle: 'Freunde finden',
    challengesTitle: 'Challenges',
    leaderboardTitle: 'Wochenrangliste',
    forYouTab: 'Für dich',
    followingTab: 'Folge ich',
    challengesTab: 'Challenges',
    logOut: 'Abmelden',
    cancel: 'Abbrechen',
    save: 'Speichern',
    deleteAccount: 'Konto löschen',
    downloadMyData: 'Daten herunterladen',
    unitsLabel: 'Einheiten',
    metric: 'Metrisch',
    imperial: 'Imperial',
    startWorkout: 'Training starten',
    searchWorkouts: 'Workouts suchen',
    workoutsForYou: 'Für dich empfohlen',
    viewAll: 'Alle anzeigen',
    weekLabel: 'Woche',
    monthLabel: 'Monat',
    yearLabel: 'Jahr',
    quietHours: 'RUHEZEITEN',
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
    progressTitle: 'Progressi',
    exploreTitle: 'Esplora',
    myPlanTitle: 'Il Mio Piano',
    savedWorkoutsTitle: 'Allenamenti Salvati',
    workoutHistoryTitle: 'Cronologia',
    achievementsTitle: 'Traguardi',
    connectedDevicesTitle: 'Dispositivi Connessi',
    editProfileTitle: 'Modifica Profilo',
    premiumTitle: 'PulseFit Premium',
    subscriptionTitle: 'Abbonamento',
    aboutTitle: 'Informazioni',
    helpSupportTitle: 'Aiuto e Supporto',
    contactSupportTitle: 'Contatta Supporto',
    rateAppTitle: 'Valuta App',
    sendFeedbackTitle: 'Invia Feedback',
    termsTitle: 'Termini di Servizio',
    privacyTitle: 'Privacy',
    healthDataTitle: 'Dati sulla Salute',
    findFriendsTitle: 'Trova Amici',
    challengesTitle: 'Sfide',
    leaderboardTitle: 'Classifica Settimanale',
    forYouTab: 'Per Te',
    followingTab: 'Seguiti',
    challengesTab: 'Sfide',
    logOut: 'Esci',
    cancel: 'Annulla',
    save: 'Salva',
    deleteAccount: 'Elimina Account',
    downloadMyData: 'Scarica i Miei Dati',
    unitsLabel: 'Unità',
    metric: 'Metrico',
    imperial: 'Imperiale',
    startWorkout: 'Inizia Allenamento',
    searchWorkouts: 'Cerca allenamenti',
    workoutsForYou: 'Per te',
    viewAll: 'Vedi Tutto',
    weekLabel: 'Settimana',
    monthLabel: 'Mese',
    yearLabel: 'Anno',
    quietHours: 'ORE DI SILENZIO',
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
