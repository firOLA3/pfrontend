import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

/**
 * Lightweight tactile feedback helpers wrapped cleanly so web or unsupported devices never throw.
 */
export const hapticLight = (): void => {
  if (Platform.OS === 'web') return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};

export const hapticMedium = (): void => {
  if (Platform.OS === 'web') return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
};

export const hapticSelect = (): void => {
  if (Platform.OS === 'web') return;
  Haptics.selectionAsync().catch(() => {});
};

export const hapticSuccess = (): void => {
  if (Platform.OS === 'web') return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
};
