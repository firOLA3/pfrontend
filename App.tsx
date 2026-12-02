import React, { useCallback, useEffect, useRef } from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { AuthProvider } from './src/context/AuthContext';
import { PreferencesProvider, useAppPreferences } from './src/context/PreferencesContext';
import { RootNavigator } from './src/navigation/RootNavigator';
import { AppErrorBoundary } from './src/components/common/AppErrorBoundary';
import { installGlobalErrorHandler } from './src/services/telemetry.service';

SplashScreen.preventAutoHideAsync().catch(() => {});
installGlobalErrorHandler();

const AppShell: React.FC = () => {
  const { isDark, themeColors } = useAppPreferences();
  const splashHiddenRef = useRef(false);

  const hideNativeSplash = useCallback(() => {
    if (splashHiddenRef.current) return;
    splashHiddenRef.current = true;
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(hideNativeSplash, 1500);
    return () => clearTimeout(timer);
  }, [hideNativeSplash]);

  const navTheme = isDark
    ? {
        ...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          background: themeColors.background,
          card: themeColors.surface,
          text: themeColors.textPrimary,
          border: themeColors.border,
          primary: themeColors.primary,
        },
      }
    : {
        ...DefaultTheme,
        colors: {
          ...DefaultTheme.colors,
          background: themeColors.background,
          card: themeColors.surface,
          text: themeColors.textPrimary,
          border: themeColors.border,
          primary: themeColors.primary,
        },
      };

  return (
    <View style={{ flex: 1, backgroundColor: '#FE2E31' }} onLayout={hideNativeSplash}>
      <NavigationContainer theme={navTheme} onReady={hideNativeSplash}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <RootNavigator />
      </NavigationContainer>
    </View>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <AppErrorBoundary>
        <AuthProvider>
          <PreferencesProvider>
            <AppShell />
          </PreferencesProvider>
        </AuthProvider>
      </AppErrorBoundary>
    </SafeAreaProvider>
  );
}
