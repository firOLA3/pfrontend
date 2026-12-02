import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import appConfig from '../../app.json';
import { apiRequest } from './api';

const LAST_ERROR_STORAGE_KEY = '@pulsefit_last_client_error';

let handlerInstalled = false;

export interface TelemetryErrorContext {
  screen?: string;
  isFatal?: boolean;
}

/**
 * Records non-PII unhandled JS / boundary crash diagnostics locally and submits
 * to PulseFit backend telemetry cleanly without throwing secondary errors.
 */
export const reportClientError = async (
  err: unknown,
  context: TelemetryErrorContext = {}
): Promise<void> => {
  try {
    const errorObj = err instanceof Error ? err : new Error(String(err || 'Unknown client error'));
    const payload = {
      message: (errorObj.message || 'Unknown client error').slice(0, 500),
      stack: errorObj.stack ? errorObj.stack.slice(0, 2000) : undefined,
      screen: context.screen?.slice(0, 80),
      platform: Platform.OS,
      appVersion: appConfig?.expo?.version || '1.0.0',
      isFatal: Boolean(context.isFatal),
      recordedAt: new Date().toISOString(),
    };

    await AsyncStorage.setItem(LAST_ERROR_STORAGE_KEY, JSON.stringify(payload)).catch(() => {});

    await apiRequest('/support/client-errors', {
      method: 'POST',
      body: {
        message: payload.message,
        stack: payload.stack,
        screen: payload.screen,
        platform: payload.platform,
        appVersion: payload.appVersion,
        isFatal: payload.isFatal,
      },
      requiresAuth: true,
    }).catch(() => {});
  } catch {
    // Telemetry failures must never crash the app
  }
};

/**
 * Installs a single global React Native ErrorUtils exception observer while
 * preserving the default Expo/Metro error handler.
 */
export const installGlobalErrorHandler = (): void => {
  if (handlerInstalled) return;
  const errorUtils = (globalThis as any)?.ErrorUtils;
  if (!errorUtils?.getGlobalHandler || !errorUtils?.setGlobalHandler) {
    return;
  }

  handlerInstalled = true;
  const previousHandler = errorUtils.getGlobalHandler();

  errorUtils.setGlobalHandler((error: any, isFatal?: boolean) => {
    reportClientError(error, { isFatal: Boolean(isFatal), screen: 'GlobalErrorHandler' }).catch(
      () => {}
    );
    if (typeof previousHandler === 'function') {
      previousHandler(error, isFatal);
    }
  });
};
