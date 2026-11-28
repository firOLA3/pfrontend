import { Alert, Share } from 'react-native';
import { userService } from '../services/user.service';

/**
 * Fetches the authenticated user's complete PulseFit export JSON from the backend
 * and opens the native OS share/save sheet so the user can keep a copy.
 */
export const exportAndShareUserData = async (): Promise<boolean> => {
  try {
    const res = await userService.exportUserData();
    if (!res.success || !res.data) {
      Alert.alert('Export Failed', 'Could not prepare your PulseFit data export.');
      return false;
    }

    const formattedJson = JSON.stringify(res.data, null, 2);
    const sessionsCount = Array.isArray(res.data.workoutSessions)
      ? res.data.workoutSessions.length
      : 0;
    const plansCount = Array.isArray(res.data.plans) ? res.data.plans.length : 0;

    await Share.share({
      title: `PulseFit Data Export (${new Date().toISOString().slice(0, 10)})`,
      message: formattedJson,
    });

    Alert.alert(
      'Data Export Ready',
      `Exported your profile, ${plansCount} training plan(s), and ${sessionsCount} workout session(s).`
    );
    return true;
  } catch (err: any) {
    Alert.alert('Export Failed', err?.message || 'Unable to export your data right now.');
    return false;
  }
};
