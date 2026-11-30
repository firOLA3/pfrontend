import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Share,
  Modal,
  Platform,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Contacts from 'expo-contacts';
import { RootStackParamList } from '../../types/navigation.types';
import { CommunityUserSummary } from '../../types/community.types';
import { useAppPreferences } from '../../context/PreferencesContext';
import { communityService } from '../../services/community.service';
import { sha256Hex } from '../../utils/sha256';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { UserAvatar } from '../../components/common/UserAvatar';
import {
  CloseIcon,
  DevicesIcon,
  InviteFriendsIcon,
  SearchIcon,
} from '../../components/icons';

type Props = NativeStackScreenProps<RootStackParamList, 'FindFriends'>;

export const FindFriendsScreen: React.FC<Props> = ({ navigation }) => {
  const { themeColors, t } = useAppPreferences();

  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<CommunityUserSummary[] | null>(null);
  const [suggestions, setSuggestions] = useState<CommunityUserSummary[]>([]);
  const [matchedContacts, setMatchedContacts] = useState<CommunityUserSummary[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);

  // Privacy-preserving SHA-256 contact check modal
  const [contactsModalVisible, setContactsModalVisible] = useState(false);
  const [emailsInput, setEmailsInput] = useState('');
  const [matchingContacts, setMatchingContacts] = useState(false);

  const loadSuggestions = useCallback(async () => {
    try {
      setLoading(true);
      const res = await communityService.getSuggestions();
      if (res.success && Array.isArray(res.data)) {
        setSuggestions(res.data);
      }
    } catch {
      // Silent fallback
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSuggestions();
  }, [loadSuggestions]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults(null);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setSearching(true);
        const res = await communityService.searchUsers(trimmed);
        if (res.success) setSearchResults(res.data);
      } catch {
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  const handleToggleFollow = async (target: CommunityUserSummary) => {
    const updateList = (list: CommunityUserSummary[] | null) =>
      list
        ? list.map((u) => (u.id === target.id ? { ...u, isFollowing: !target.isFollowing } : u))
        : null;

    setSuggestions((prev) => updateList(prev) || prev);
    setSearchResults((prev) => updateList(prev));
    setMatchedContacts((prev) => updateList(prev));

    try {
      if (target.isFollowing) {
        await communityService.unfollowUser(target.id);
      } else {
        await communityService.followUser(target.id);
      }
    } catch {
      loadSuggestions();
    }
  };

  const handleShareInvite = async () => {
    try {
      await Share.share({
        title: 'Join me on PulseFit',
        message: 'Train with me on PulseFit! https://pulsefit.app/invite',
      });
    } catch {}
  };

  const handleCopyInviteLink = () => {
    Alert.alert('Invite Link Ready', 'https://pulsefit.app/invite — share it with workout buddies!');
  };

  const matchNormalizedEmails = async (emails: string[]): Promise<CommunityUserSummary[]> => {
    const uniqueNormalized = Array.from(
      new Set(
        emails
          .map((e) => e.trim().toLowerCase())
          .filter((e) => e.includes('@'))
      )
    );

    if (uniqueNormalized.length === 0) return [];

    const hashes = uniqueNormalized.map((email) => sha256Hex(email));
    const matchedById = new Map<string, CommunityUserSummary>();

    // Chunk to stay under backend 500-hash limit per request
    const BATCH_SIZE = 400;
    for (let i = 0; i < hashes.length; i += BATCH_SIZE) {
      const chunk = hashes.slice(i, i + BATCH_SIZE);
      const res = await communityService.matchContacts(chunk);
      if (res.success && Array.isArray(res.data)) {
        res.data.forEach((userItem) => {
          matchedById.set(userItem.id, userItem);
        });
      }
    }

    return Array.from(matchedById.values());
  };

  const handleSyncDeviceContacts = async () => {
    if (Platform.OS === 'web') {
      setContactsModalVisible(true);
      return;
    }

    try {
      setMatchingContacts(true);
      const perm = await Contacts.requestPermissionsAsync();
      if (perm.status !== 'granted') {
        Alert.alert(
          'Contacts Access Denied',
          'You can enable Contacts in settings, or paste friend email addresses manually.',
          [
            { text: 'Enter Manually', onPress: () => setContactsModalVisible(true) },
            { text: 'Open Settings', onPress: () => Linking.openSettings().catch(() => {}) },
            { text: 'Cancel', style: 'cancel' },
          ]
        );
        return;
      }

      const details = await Contacts.Contact.getAllDetails([Contacts.ContactField.EMAILS]);
      const extractedEmails: string[] = [];
      for (const person of details) {
        if (Array.isArray(person.emails)) {
          for (const emailEntry of person.emails) {
            if (emailEntry?.address) {
              extractedEmails.push(emailEntry.address);
            }
          }
        }
      }

      if (extractedEmails.length === 0) {
        Alert.alert(
          'No Contact Emails Found',
          'None of the contacts on this device have saved email addresses. Would you like to check specific emails manually?',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Check Manually', onPress: () => setContactsModalVisible(true) },
          ]
        );
        return;
      }

      const matches = await matchNormalizedEmails(extractedEmails);
      setMatchedContacts(matches);
      if (matches.length === 0) {
        Alert.alert(
          'No Matches Found',
          `Checked ${extractedEmails.length} contact email${extractedEmails.length === 1 ? '' : 's'} — none have a verified PulseFit account yet.`
        );
      }
    } catch {
      setContactsModalVisible(true);
    } finally {
      setMatchingContacts(false);
    }
  };

  const handleAllowContactsPrompt = () => {
    Alert.alert(
      'Find Friends in Contacts',
      'Only SHA-256 hashes of contact email addresses are sent to PulseFit — your address book and names stay private on your device.',
      [
        { text: 'Not now', style: 'cancel' },
        { text: 'Enter manually', onPress: () => setContactsModalVisible(true) },
        { text: 'Allow', onPress: handleSyncDeviceContacts },
      ]
    );
  };

  const handleRunHashedMatch = async () => {
    const entries = emailsInput
      .split(/[\s,;]+/)
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.includes('@'));

    if (entries.length === 0) {
      Alert.alert('Enter Contact Emails', 'Paste one or more friend emails separated by commas or lines.');
      return;
    }

    try {
      setMatchingContacts(true);
      const matches = await matchNormalizedEmails(entries);
      setMatchedContacts(matches);
      setContactsModalVisible(false);
      if (matches.length === 0) {
        Alert.alert('No Matches Found', 'None of those contacts have a verified PulseFit account yet.');
      }
    } catch (err: any) {
      Alert.alert('Match Failed', err?.message || 'Unable to check contacts right now.');
    } finally {
      setMatchingContacts(false);
    }
  };

  const renderUserRow = (u: CommunityUserSummary) => (
    <TouchableOpacity
      key={u.id}
      style={[
        styles.userRow,
        { backgroundColor: themeColors.surface, borderColor: themeColors.border },
      ]}
      onPress={() => navigation.navigate('UserProfile', { userId: u.id })}
      activeOpacity={0.8}
    >
      <UserAvatar avatarUrl={u.avatarUrl} name={u.name} size={46} />
      <View style={styles.userInfoCol}>
        <Text style={[styles.userName, { color: themeColors.textHeading }]}>{u.name}</Text>
        <Text style={[styles.userSub, { color: themeColors.textMuted }]}>
          {u.isOfficial ? 'Coach · ' : u.mutualCount ? `${u.mutualCount} mutual · ` : ''}
          @{u.username} · Level {u.level}
        </Text>
      </View>
      <TouchableOpacity
        style={[
          styles.followPill,
          u.isFollowing
            ? { backgroundColor: themeColors.background, borderWidth: 1, borderColor: themeColors.border }
            : { backgroundColor: '#FE2E31' },
        ]}
        onPress={() => handleToggleFollow(u)}
        activeOpacity={0.8}
      >
        <Text
          style={[
            styles.followPillText,
            { color: u.isFollowing ? themeColors.textHeading : '#FFFFFF' },
          ]}
        >
          {u.isFollowing ? 'Following' : 'Follow'}
        </Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      <ScreenHeader title={t('findFriendsTitle')} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Search Input (Figma #2362:3058) */}
        <View
          style={[
            styles.searchBar,
            { backgroundColor: themeColors.surfaceSecondary, borderColor: themeColors.border },
          ]}
        >
          <SearchIcon size={18} color={themeColors.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: themeColors.textHeading }]}
            placeholder="Search name or @username"
            placeholderTextColor={themeColors.textMuted}
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
          />
          {query.length > 0 ? (
            <TouchableOpacity onPress={() => setQuery('')}>
              <CloseIcon size={16} color={themeColors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        {searchResults !== null ? (
          <View style={styles.sectionBlock}>
            <Text style={[styles.sectionTitle, { color: themeColors.textHeading }]}>
              Search results
            </Text>
            {searching ? (
              <ActivityIndicator size="small" color="#FE2E31" style={{ marginVertical: 16 }} />
            ) : searchResults.length === 0 ? (
              <Text style={[styles.emptySub, { color: themeColors.textMuted }]}>
                No PulseFit athletes matched "{query}".
              </Text>
            ) : (
              <View style={{ gap: 10 }}>{searchResults.map(renderUserRow)}</View>
            )}
          </View>
        ) : (
          <>
            {/* Invite Card (Figma #2362:3069) */}
            <View
              style={[
                styles.inviteCard,
                { backgroundColor: themeColors.surface, borderColor: themeColors.border },
              ]}
            >
              <Text style={[styles.inviteTitle, { color: themeColors.textHeading }]}>
                Invite friends to PulseFit
              </Text>
              <Text style={[styles.inviteSub, { color: themeColors.textMuted }]}>
                Train together and cheer each other on.
              </Text>
              <View style={styles.inviteBtnRow}>
                <TouchableOpacity
                  style={styles.shareBtn}
                  onPress={handleShareInvite}
                  activeOpacity={0.85}
                >
                  <Text style={styles.shareBtnText}>Share invite</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.copyBtn,
                    { backgroundColor: themeColors.background, borderColor: themeColors.border },
                  ]}
                  onPress={handleCopyInviteLink}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.copyBtnText, { color: themeColors.textHeading }]}>
                    Copy link
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Find Friends in Contacts (Figma #2362:3085) */}
            <View
              style={[
                styles.contactsCard,
                { backgroundColor: themeColors.surface, borderColor: themeColors.border },
              ]}
            >
              <View style={[styles.contactsIconCircle, { backgroundColor: themeColors.primarySoft }]}>
                <InviteFriendsIcon size={20} color="#FE2E31" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.contactsTitle, { color: themeColors.textHeading }]}>
                  Find friends in your contacts
                </Text>
                <Text style={[styles.contactsSub, { color: themeColors.textMuted }]}>
                  Only matched people are shown.
                </Text>
              </View>
              <TouchableOpacity onPress={handleAllowContactsPrompt}>
                <Text style={styles.allowLink}>Allow</Text>
              </TouchableOpacity>
            </View>

            {matchedContacts && matchedContacts.length > 0 ? (
              <View style={styles.sectionBlock}>
                <Text style={[styles.sectionTitle, { color: themeColors.textHeading }]}>
                  Matched contacts
                </Text>
                <View style={{ gap: 10 }}>{matchedContacts.map(renderUserRow)}</View>
              </View>
            ) : null}

            {/* Suggested For You (Figma #2362:3106) */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionTitle, { color: themeColors.textHeading }]}>
                Suggested for you
              </Text>
              {loading ? (
                <ActivityIndicator size="small" color="#FE2E31" style={{ marginVertical: 16 }} />
              ) : (
                <View style={{ gap: 10 }}>{suggestions.map(renderUserRow)}</View>
              )}
            </View>
          </>
        )}
      </ScrollView>

      {/* Hashed Contact Lookup Modal */}
      <Modal
        visible={contactsModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setContactsModalVisible(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: themeColors.overlay }]}>
          <View style={[styles.modalCard, { backgroundColor: themeColors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: themeColors.textHeading }]}>
                Match friend emails safely
              </Text>
              <TouchableOpacity onPress={() => setContactsModalVisible(false)}>
                <CloseIcon size={20} color={themeColors.textHeading} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.modalSub, { color: themeColors.textMuted }]}>
              Addresses are SHA-256 hashed on your device before matching; raw contacts are never
              stored.
            </Text>
            <TextInput
              style={[
                styles.modalInput,
                {
                  backgroundColor: themeColors.background,
                  borderColor: themeColors.border,
                  color: themeColors.textHeading,
                },
              ]}
              placeholder="friend@example.com, buddy@example.com"
              placeholderTextColor={themeColors.textMuted}
              value={emailsInput}
              onChangeText={setEmailsInput}
              multiline
              autoCapitalize="none"
            />
            <TouchableOpacity
              style={styles.modalSubmitBtn}
              onPress={handleRunHashedMatch}
              disabled={matchingContacts}
            >
              {matchingContacts ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.shareBtnText}>Find matches</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 40,
    gap: 18,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
  },
  inviteCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    gap: 6,
  },
  inviteTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  inviteSub: {
    fontSize: 13,
    marginBottom: 10,
  },
  inviteBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  shareBtn: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#FE2E31',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  copyBtn: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  contactsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  contactsIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactsTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  contactsSub: {
    fontSize: 12,
    marginTop: 2,
  },
  allowLink: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FE2E31',
  },
  sectionBlock: {
    gap: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  userInfoCol: {
    flex: 1,
    gap: 2,
  },
  userName: {
    fontSize: 15,
    fontWeight: '700',
  },
  userSub: {
    fontSize: 12,
  },
  followPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 18,
  },
  followPillText: {
    fontSize: 13,
    fontWeight: '700',
  },
  emptySub: {
    fontSize: 14,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: 20,
    padding: 20,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  modalSub: {
    fontSize: 13,
    lineHeight: 19,
  },
  modalInput: {
    minHeight: 84,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  modalSubmitBtn: {
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FE2E31',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
