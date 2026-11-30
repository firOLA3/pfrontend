import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../types/navigation.types';
import {
  SUPPORTED_LANGUAGES,
  SupportedLanguage,
  useAppPreferences,
} from '../../context/PreferencesContext';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { CheckIcon, CloseIcon, SearchIcon } from '../../components/icons';

type Props = NativeStackScreenProps<RootStackParamList, 'LanguageSettings'>;

export const LanguageScreen: React.FC<Props> = () => {
  const { language, setLanguage, themeColors, t } = useAppPreferences();
  const [search, setSearch] = useState('');

  const filteredLanguages = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return SUPPORTED_LANGUAGES;
    return SUPPORTED_LANGUAGES.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.englishName.toLowerCase().includes(q)
    );
  }, [search]);

  const handleSelect = async (code: SupportedLanguage) => {
    await setLanguage(code);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      <ScreenHeader title={t('languageTitle')} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Search Languages Bar (Figma #2420:1153) */}
        <View
          style={[
            styles.searchBar,
            {
              backgroundColor: themeColors.surfaceSecondary,
              borderColor: themeColors.border,
            },
          ]}
        >
          <SearchIcon size={18} color={themeColors.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: themeColors.textHeading }]}
            placeholder="Search languages"
            placeholderTextColor={themeColors.textMuted}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <CloseIcon size={16} color={themeColors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Language List (Figma #2421:1463) */}
        <View
          style={[
            styles.listCard,
            { backgroundColor: themeColors.surface, borderColor: themeColors.border },
          ]}
        >
          {filteredLanguages.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={[styles.emptyText, { color: themeColors.textMuted }]}>
                No languages match "{search}"
              </Text>
            </View>
          ) : (
            filteredLanguages.map((item, idx) => {
              const selected = language === item.code;
              return (
                <React.Fragment key={item.code}>
                  <TouchableOpacity
                    style={styles.langRow}
                    onPress={() => handleSelect(item.code)}
                    activeOpacity={0.75}
                  >
                    <View style={styles.langTextCol}>
                      <Text
                        style={[
                          styles.langLabel,
                          { color: selected ? themeColors.primary : themeColors.textHeading },
                        ]}
                      >
                        {item.label}
                      </Text>
                      {item.sublabel ? (
                        <Text style={[styles.langSub, { color: themeColors.textMuted }]}>
                          {item.sublabel}
                        </Text>
                      ) : null}
                    </View>
                    {selected ? <CheckIcon size={18} color={themeColors.primary} /> : null}
                  </TouchableOpacity>
                  {idx < filteredLanguages.length - 1 ? (
                    <View style={[styles.divider, { backgroundColor: themeColors.border }]} />
                  ) : null}
                </React.Fragment>
              );
            })
          )}
        </View>

        <Text style={[styles.infoFootnote, { color: themeColors.textMuted }]}>
          Your language choice is saved to your PulseFit account and translates core navigation and
          settings labels. Exercise library names stay in English.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 40,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 22,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
  },
  listCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
  },
  langTextCol: {
    gap: 2,
  },
  langLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  langSub: {
    fontSize: 13,
  },
  divider: {
    height: 1,
  },
  emptyBox: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
  },
  infoFootnote: {
    fontSize: 12,
    lineHeight: 18,
    paddingHorizontal: 4,
  },
});
