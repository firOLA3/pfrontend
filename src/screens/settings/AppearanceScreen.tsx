import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../types/navigation.types';
import { AppearanceMode, useAppPreferences } from '../../context/PreferencesContext';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { CheckIcon } from '../../components/icons';

type Props = NativeStackScreenProps<RootStackParamList, 'AppearanceSettings'>;

export const AppearanceScreen: React.FC<Props> = () => {
  const { appearance, setAppearance, themeColors, t } = useAppPreferences();

  const deviceTerm = Platform.OS === 'ios' ? 'iPhone' : 'device';

  const options: Array<{ key: AppearanceMode; label: string; subtitle?: string }> = [
    { key: 'light', label: t('appearanceLight') },
    { key: 'dark', label: t('appearanceDark') },
    {
      key: 'system',
      label: t('appearanceSystem'),
      subtitle: `Switch automatically with your ${deviceTerm}`,
    },
  ];

  const handleSelect = async (mode: AppearanceMode) => {
    await setAppearance(mode);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      <ScreenHeader title={t('appearanceTitle')} />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Two Side-by-Side Preview Cards (Figma #2420:1238) */}
        <View style={styles.previewRow}>
          <TouchableOpacity
            style={styles.previewOption}
            onPress={() => handleSelect('light')}
            activeOpacity={0.85}
          >
            <View
              style={[
                styles.miniScreenCard,
                styles.miniLightScreen,
                appearance === 'light' && { borderColor: '#FE2E31', borderWidth: 2 },
              ]}
            >
              <View style={styles.miniLightHeader} />
              <View style={styles.miniLightCard}>
                <View style={styles.miniRedDot} />
                <View style={styles.miniLightLines}>
                  <View style={styles.miniLightBarWide} />
                  <View style={styles.miniLightBarShort} />
                </View>
              </View>
              <View style={styles.miniLightPill} />
            </View>
            <Text
              style={[
                styles.previewLabel,
                {
                  color:
                    appearance === 'light' ? themeColors.primary : themeColors.textHeading,
                  fontWeight: appearance === 'light' ? '700' : '500',
                },
              ]}
            >
              {t('appearanceLight')}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.previewOption}
            onPress={() => handleSelect('dark')}
            activeOpacity={0.85}
          >
            <View
              style={[
                styles.miniScreenCard,
                styles.miniDarkScreen,
                appearance === 'dark' && { borderColor: '#FE2E31', borderWidth: 2 },
              ]}
            >
              <View style={styles.miniDarkHeader} />
              <View style={styles.miniDarkCard}>
                <View style={styles.miniRedDot} />
                <View style={styles.miniLightLines}>
                  <View style={styles.miniDarkBarWide} />
                  <View style={styles.miniDarkBarShort} />
                </View>
              </View>
              <View style={styles.miniDarkPill} />
            </View>
            <Text
              style={[
                styles.previewLabel,
                {
                  color:
                    appearance === 'dark' ? themeColors.primary : themeColors.textHeading,
                  fontWeight: appearance === 'dark' ? '700' : '500',
                },
              ]}
            >
              {t('appearanceDark')}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Selection Rows (Figma #2423:362) */}
        <View
          style={[
            styles.listCard,
            { backgroundColor: themeColors.surface, borderColor: themeColors.border },
          ]}
        >
          {options.map((item, idx) => {
            const selected = appearance === item.key;
            return (
              <React.Fragment key={item.key}>
                <TouchableOpacity
                  style={styles.optionRow}
                  onPress={() => handleSelect(item.key)}
                  activeOpacity={0.75}
                >
                  <View style={styles.optionTextCol}>
                    <Text
                      style={[
                        styles.optionTitle,
                        { color: selected ? themeColors.primary : themeColors.textHeading },
                      ]}
                    >
                      {item.label}
                    </Text>
                    {item.subtitle ? (
                      <Text style={[styles.optionSub, { color: themeColors.textMuted }]}>
                        {item.subtitle}
                      </Text>
                    ) : null}
                  </View>
                  {selected ? <CheckIcon size={18} color={themeColors.primary} /> : null}
                </TouchableOpacity>
                {idx < options.length - 1 ? (
                  <View style={[styles.divider, { backgroundColor: themeColors.border }]} />
                ) : null}
              </React.Fragment>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 40,
  },
  previewRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 28,
  },
  previewOption: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
  },
  miniScreenCard: {
    width: '100%',
    height: 112,
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 12,
    justifyContent: 'space-between',
  },
  miniLightScreen: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E5E5EA',
  },
  miniDarkScreen: {
    backgroundColor: '#141419',
    borderColor: '#2C2C36',
  },
  miniLightHeader: {
    width: '45%',
    height: 8,
    borderRadius: 4,
    backgroundColor: '#111111',
  },
  miniDarkHeader: {
    width: '45%',
    height: 8,
    borderRadius: 4,
    backgroundColor: '#F5F5F7',
  },
  miniLightCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFF5F5',
    borderRadius: 10,
    padding: 8,
  },
  miniDarkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#23232B',
    borderRadius: 10,
    padding: 8,
  },
  miniRedDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#FE2E31',
  },
  miniLightLines: {
    flex: 1,
    gap: 4,
  },
  miniLightBarWide: {
    width: '85%',
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D0D0D6',
  },
  miniLightBarShort: {
    width: '55%',
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E5E5EA',
  },
  miniDarkBarWide: {
    width: '85%',
    height: 6,
    borderRadius: 3,
    backgroundColor: '#6C6C78',
  },
  miniDarkBarShort: {
    width: '55%',
    height: 6,
    borderRadius: 3,
    backgroundColor: '#484854',
  },
  miniLightPill: {
    width: '100%',
    height: 12,
    borderRadius: 6,
    backgroundColor: '#FE2E31',
  },
  miniDarkPill: {
    width: '100%',
    height: 12,
    borderRadius: 6,
    backgroundColor: '#FE2E31',
  },
  previewLabel: {
    fontSize: 13,
  },
  listCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    gap: 12,
  },
  optionTextCol: {
    flex: 1,
    gap: 3,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  optionSub: {
    fontSize: 13,
  },
  divider: {
    height: 1,
  },
});
