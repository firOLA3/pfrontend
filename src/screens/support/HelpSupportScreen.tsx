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
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { useAppPreferences } from '../../context/PreferencesContext';
import {
  ArrowRightIcon,
  ChevronDownIcon,
  CloseIcon,
  SearchIcon,
} from '../../components/icons';

type Props = NativeStackScreenProps<RootStackParamList, 'HelpSupport'>;

interface HelpFaqItem {
  id: string;
  topic: string;
  question: string;
  answer: string;
}

const POPULAR_TOPICS = [
  'Getting started',
  'Workouts and plans',
  'Billing and subscription',
  'Account & data',
];

const HELP_FAQS: HelpFaqItem[] = [
  {
    id: 'weekly-schedule',
    topic: 'Workouts and plans',
    question: 'How do I change my weekly schedule?',
    answer:
      'Open Menu > My plan and tap Edit weekly schedule to adjust which days you train, rest days, and your fitness level targets.',
  },
  {
    id: 'steps-sync',
    topic: 'Getting started',
    question: 'Why didn’t my steps sync?',
    answer:
      'Go to Profile > Connected Devices and confirm Apple Health or Google Fit permission switches (Steps & Calories) are enabled, then tap Sync now.',
  },
  {
    id: 'delete-account',
    topic: 'Account & data',
    question: 'How do I delete my account?',
    answer:
      'Open Settings > Danger Zone > Delete Account. You can download a copy of your data first, cancel any active store subscription, and type DELETE to confirm.',
  },
  {
    id: 'subscription-trial',
    topic: 'Billing and subscription',
    question: 'How do trials and subscriptions work?',
    answer:
      'PulseFit offers a 7-day free trial for Yearly and Monthly plans. You can switch plans, restore purchases, or cancel renewal from Menu > Subscription.',
  },
  {
    id: 'export-data',
    topic: 'Account & data',
    question: 'How do I download my workout history?',
    answer:
      'Go to Settings > Account and tap Download my data, or open Privacy Policy and tap Download my data to export your profile, plans, and workout sessions as JSON.',
  },
];

export const HelpSupportScreen: React.FC<Props> = ({ navigation }) => {
  const { themeColors, t } = useAppPreferences();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const filteredFaqs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return HELP_FAQS.filter((item) => {
      const matchesTopic = !selectedTopic || item.topic === selectedTopic;
      const matchesQuery =
        !query ||
        item.question.toLowerCase().includes(query) ||
        item.answer.toLowerCase().includes(query) ||
        item.topic.toLowerCase().includes(query);
      return matchesTopic && matchesQuery;
    });
  }, [searchQuery, selectedTopic]);

  const toggleFaq = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      <ScreenHeader title={t('helpSupportTitle')} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Search Bar (Figma #2420:840) */}
        <View
          style={[
            styles.searchBar,
            { backgroundColor: themeColors.surfaceSecondary, borderColor: themeColors.border },
          ]}
        >
          <SearchIcon size={18} color={themeColors.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: themeColors.textHeading }]}
            placeholder="Search help articles"
            placeholderTextColor={themeColors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
          />
          {searchQuery.length > 0 ? (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <CloseIcon size={16} color={themeColors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Popular Topics */}
        <Text style={[styles.sectionHeading, { color: themeColors.textMuted }]}>POPULAR TOPICS</Text>
        <View
          style={[
            styles.topicsCard,
            { backgroundColor: themeColors.surface, borderColor: themeColors.border },
          ]}
        >
          {POPULAR_TOPICS.map((topic, idx) => {
            const isActive = selectedTopic === topic;
            return (
              <React.Fragment key={topic}>
                <TouchableOpacity
                  style={styles.topicRow}
                  onPress={() => setSelectedTopic(isActive ? null : topic)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.topicLabel,
                      { color: themeColors.textHeading },
                      isActive && styles.topicLabelActive,
                    ]}
                  >
                    {topic}
                  </Text>
                  <ArrowRightIcon size={16} color={isActive ? '#FE2E31' : themeColors.textMuted} />
                </TouchableOpacity>
                {idx < POPULAR_TOPICS.length - 1 ? (
                  <View style={[styles.divider, { backgroundColor: themeColors.border }]} />
                ) : null}
              </React.Fragment>
            );
          })}
        </View>

        {/* Frequently Asked */}
        <View style={styles.faqSectionHeader}>
          <Text style={[styles.sectionHeading, { color: themeColors.textMuted }]}>
            FREQUENTLY ASKED
          </Text>
          {selectedTopic ? (
            <TouchableOpacity onPress={() => setSelectedTopic(null)}>
              <Text style={styles.clearFilterText}>Show all</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.faqList}>
          {filteredFaqs.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: themeColors.surface, borderColor: themeColors.border },
              ]}
            >
              <Text style={[styles.emptyTitle, { color: themeColors.textHeading }]}>
                No matching help articles
              </Text>
              <Text style={[styles.emptySub, { color: themeColors.textMuted }]}>
                Try another search keyword or contact support directly below.
              </Text>
            </View>
          ) : (
            filteredFaqs.map((faq) => {
              const expanded = Boolean(expandedIds[faq.id]);
              return (
                <TouchableOpacity
                  key={faq.id}
                  style={[
                    styles.faqCard,
                    { backgroundColor: themeColors.surface, borderColor: themeColors.border },
                  ]}
                  onPress={() => toggleFaq(faq.id)}
                  activeOpacity={0.85}
                >
                  <View style={styles.faqHeaderRow}>
                    <Text style={[styles.faqQuestion, { color: themeColors.textHeading }]}>
                      {faq.question}
                    </Text>
                    <View style={{ transform: [{ rotate: expanded ? '180deg' : '0deg' }] }}>
                      <ChevronDownIcon size={18} color={themeColors.textMuted} />
                    </View>
                  </View>
                  {expanded ? (
                    <Text style={[styles.faqAnswer, { color: themeColors.textSecondary }]}>
                      {faq.answer}
                    </Text>
                  ) : null}
                </TouchableOpacity>
              );
            })
          )}
        </View>

        {/* Bottom CTAs */}
        <View style={styles.actionsStack}>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => navigation.navigate('ContactSupport')}
            activeOpacity={0.88}
          >
            <Text style={styles.primaryButtonText}>{t('contactSupportTitle')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.secondaryButton,
              { backgroundColor: themeColors.surface, borderColor: themeColors.border },
            ]}
            onPress={() => navigation.navigate('SendFeedback')}
            activeOpacity={0.85}
          >
            <Text style={[styles.secondaryButtonText, { color: themeColors.textHeading }]}>
              {t('sendFeedbackTitle')}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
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
    backgroundColor: '#F7F7F7',
    borderWidth: 1,
    borderColor: '#EDEDED',
    marginBottom: 24,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#111111',
  },
  sectionHeading: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5C5C5C',
    letterSpacing: 0.7,
    marginBottom: 10,
  },
  topicsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  topicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 15,
  },
  topicLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: '#111111',
  },
  topicLabelActive: {
    color: '#FE2E31',
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: '#F2F2F2',
  },
  faqSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  clearFilterText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FE2E31',
    marginBottom: 10,
  },
  faqList: {
    gap: 10,
    marginBottom: 28,
  },
  faqCard: {
    backgroundColor: '#FFFBFB',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    padding: 16,
    gap: 10,
  },
  faqHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  faqQuestion: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#111111',
    lineHeight: 21,
  },
  faqAnswer: {
    fontSize: 14,
    lineHeight: 20,
    color: '#5C5C5C',
  },
  emptyCard: {
    padding: 20,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111111',
  },
  emptySub: {
    fontSize: 13,
    color: '#5C5C5C',
    textAlign: 'center',
  },
  actionsStack: {
    gap: 12,
  },
  primaryButton: {
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FE2E31',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  secondaryButton: {
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E8E8E8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111111',
  },
});
