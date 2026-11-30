import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ViewStyle } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { useAppPreferences } from '../../context/PreferencesContext';
import { ArrowRightIcon } from '../icons';

interface ScreenHeaderProps {
  title?: string;
  onBack?: () => void;
  rightElement?: React.ReactNode;
  style?: ViewStyle;
}

/**
 * Shared sub-screen header matching the PulseFit Figma navigation bar
 * with safe fallback when the navigation stack cannot pop.
 */
export const ScreenHeader: React.FC<ScreenHeaderProps> = ({
  title,
  onBack,
  rightElement,
  style,
}) => {
  const navigation = useNavigation<any>();
  const { isAuthenticated } = useAuth();
  const { themeColors } = useAppPreferences();

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate(isAuthenticated ? 'Main' : 'Auth');
    }
  };

  return (
    <View style={[styles.header, { backgroundColor: themeColors.background }, style]}>
      <View style={styles.leftGroup}>
        <TouchableOpacity
          style={[styles.backButton, { backgroundColor: themeColors.primaryLight }]}
          onPress={handleBack}
          activeOpacity={0.75}
          accessibilityLabel="Go back"
        >
          <View style={styles.rotatedArrow}>
            <ArrowRightIcon size={20} color={themeColors.textHeading} />
          </View>
        </TouchableOpacity>
        {title ? (
          <Text style={[styles.title, { color: themeColors.textHeading }]} numberOfLines={1}>
            {title}
          </Text>
        ) : null}
      </View>
      {rightElement ? <View>{rightElement}</View> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
    backgroundColor: '#FFFFFF',
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 14,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 14,
    backgroundColor: '#FFEAEA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rotatedArrow: {
    transform: [{ rotate: '180deg' }],
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111111',
    flexShrink: 1,
  },
});
