import React from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { useAppPreferences } from '../../context/PreferencesContext';
import { BackArrowIcon } from '../icons';
import { ScalePressable } from './Motion';

interface BackButtonProps {
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  backgroundColor?: string;
  iconColor?: string;
}

/**
 * Canonical top-left back button used uniformly across Auth, Onboarding, and App sub-screens.
 * Pairs the Figma chevron icon (#2425:875) with a 36x36 soft pill container and tactile feedback.
 */
export const BackButton: React.FC<BackButtonProps> = ({
  onPress,
  style,
  accessibilityLabel = 'Go back',
  backgroundColor,
  iconColor,
}) => {
  const navigation = useNavigation<any>();
  const { isAuthenticated } = useAuth();
  const { themeColors } = useAppPreferences();

  const handlePress = () => {
    if (onPress) {
      onPress();
      return;
    }
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate(isAuthenticated ? 'Main' : 'Auth');
    }
  };

  return (
    <ScalePressable
      onPress={handlePress}
      pressedScale={0.92}
      haptic="light"
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.button,
        { backgroundColor: backgroundColor ?? themeColors.primaryLight },
        style,
      ]}
    >
      <BackArrowIcon size={20} color={iconColor ?? themeColors.textHeading} />
    </ScalePressable>
  );
};

const styles = StyleSheet.create({
  button: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
