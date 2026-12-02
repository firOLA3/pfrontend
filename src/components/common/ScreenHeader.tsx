import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { useAppPreferences } from '../../context/PreferencesContext';
import { BackButton } from './BackButton';

interface ScreenHeaderProps {
  title?: string;
  onBack?: () => void;
  rightElement?: React.ReactNode;
  style?: ViewStyle;
}

/**
 * Shared sub-screen header matching the PulseFit Figma navigation bar
 * with unified BackButton and safe fallback when the navigation stack cannot pop.
 */
export const ScreenHeader: React.FC<ScreenHeaderProps> = ({
  title,
  onBack,
  rightElement,
  style,
}) => {
  const { themeColors } = useAppPreferences();

  return (
    <View style={[styles.header, { backgroundColor: themeColors.background }, style]}>
      <View style={styles.leftGroup}>
        <BackButton onPress={onBack} />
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
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111111',
    flexShrink: 1,
  },
});
