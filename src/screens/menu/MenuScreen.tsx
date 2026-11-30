import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../types/navigation.types';
import { useAuth } from '../../context/AuthContext';
import { useAppPreferences } from '../../context/PreferencesContext';
import { UserAvatar } from '../../components/common/UserAvatar';
import {
  CloseIcon,
  FlameIcon,
  PlanIcon,
  BookmarkIcon,
  TrophyMenuIcon,
  FlagChallengeIcon,
  DevicesIcon,
  InviteFriendsIcon,
  InfoCircleIcon,
  GearSettingsIcon,
  HelpCircleIcon,
  LogoutIcon,
  ArrowRightIcon,
  CrownIcon,
} from '../../components/icons';
import { colors } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Menu'>;

export const MenuScreen: React.FC<Props> = ({ navigation }) => {
  const { user, logout } = useAuth();
  const { themeColors, t } = useAppPreferences();

  const displayName = user?.name || 'PulseFit Member';
  const username = user?.username
    ? user.username.replace(/^@/, '')
    : user?.name
      ? user.name.toLowerCase().replace(/\s+/g, '')
      : 'member';
  const streakDays = user?.stats?.streakDays || 0;
  const userLevel = user?.level || 1;
  const unlockedBadgesCount = user?.unlockedBadges?.length || 0;

  const handleLogout = () => {
    Alert.alert(
      'Log Out',
      'Are you sure you want to log out of PulseFit?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log Out',
          style: 'destructive',
          onPress: async () => {
            await logout();
          },
        },
      ],
      { cancelable: true }
    );
  };

  const handleItemPress = (key: string) => {
    switch (key) {
      case 'plan':
        navigation.navigate('MyPlan');
        break;
      case 'saved':
        navigation.navigate('SavedWorkouts');
        break;
      case 'achievements':
        navigation.navigate('Achievements');
        break;
      case 'settings':
        navigation.navigate('Settings');
        break;
      case 'about':
        navigation.navigate('About');
        break;
      case 'connected-devices':
        navigation.navigate('ConnectedDevices');
        break;
      case 'challenges':
        navigation.navigate('Main', {
          screen: 'Community',
          params: { initialSubTab: 'challenges' },
        });
        break;
      case 'invite-friends':
        navigation.navigate('FindFriends');
        break;
      case 'help':
        navigation.navigate('HelpSupport');
        break;
      case 'subscription': {
        const hasPremium =
          user?.subscription?.tier === 'premium' &&
          user?.subscription?.status !== 'none' &&
          user?.subscription?.status !== 'expired';
        navigation.navigate(hasPremium ? 'Subscription' : 'Premium');
        break;
      }
      default:
        // Feedback alert for future sub-screens
        Alert.alert(
          key.charAt(0).toUpperCase() + key.slice(1).replace('-', ' '),
          'This section is coming soon in your next update!'
        );
        break;
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      {/* Top Header with Close Button */}
      <View style={styles.header}>
        <Text style={[styles.menuHeaderTitle, { color: themeColors.textHeading }]}>
          {t('menuTitle')}
        </Text>
        <TouchableOpacity
          style={styles.closeButton}
          onPress={() => {
            if (navigation.canGoBack()) {
              navigation.goBack();
            } else {
              navigation.navigate('Main');
            }
          }}
          activeOpacity={0.7}
        >
          <CloseIcon size={24} color={themeColors.textHeading} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* User Profile Card (Figma #2425:1241) */}
        <TouchableOpacity
          style={[
            styles.profileCard,
            { backgroundColor: themeColors.surface, borderColor: themeColors.border },
          ]}
          activeOpacity={0.8}
          onPress={() => {
            navigation.navigate('EditProfile');
          }}
        >
          {/* Avatar with photo or initial */}
          <UserAvatar
            avatarUrl={user?.avatarUrl}
            name={displayName}
            size={52}
            maxInitials={1}
            variant="primary"
            style={styles.avatarShadow}
          />

          {/* User Details */}
          <View style={styles.profileInfo}>
            <Text style={[styles.profileName, { color: themeColors.textHeading }]}>
              {displayName}
            </Text>
            <Text style={[styles.profileHandle, { color: themeColors.textSecondary }]}>
              @{username} · Level {userLevel}
            </Text>
            <View style={styles.streakBadge}>
              <FlameIcon size={14} style={{ marginRight: 4 }} />
              <Text style={styles.streakText}>
                {streakDays > 0 ? `${streakDays} day streak` : 'Start streak'}
              </Text>
            </View>
          </View>

          <ArrowRightIcon size={16} color="#999999" />
        </TouchableOpacity>

        {/* Section 1: Main Navigation Items (Figma #2425:1255) */}
        <View style={styles.menuSection}>
          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => handleItemPress('plan')}
          >
            <View style={styles.menuItemLeft}>
              <PlanIcon size={22} color={themeColors.textHeading} />
              <Text style={[styles.menuItemText, { color: themeColors.textHeading }]}>
                {t('myPlanTitle')}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => handleItemPress('saved')}
          >
            <View style={styles.menuItemLeft}>
              <BookmarkIcon size={22} color={themeColors.textHeading} />
              <Text style={[styles.menuItemText, { color: themeColors.textHeading }]}>
                {t('savedWorkoutsTitle')}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => handleItemPress('achievements')}
          >
            <View style={styles.menuItemLeft}>
              <TrophyMenuIcon size={22} color={themeColors.textHeading} />
              <Text style={[styles.menuItemText, { color: themeColors.textHeading }]}>
                {t('achievementsTitle')}
              </Text>
            </View>
            <Text style={[styles.badgeCountText, { color: themeColors.textMuted }]}>
              {unlockedBadgesCount > 0 ? `${unlockedBadgesCount} / 12 badges` : '12 badges'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => handleItemPress('challenges')}
          >
            <View style={styles.menuItemLeft}>
              <FlagChallengeIcon size={22} color={themeColors.textHeading} />
              <Text style={[styles.menuItemText, { color: themeColors.textHeading }]}>
                {t('challengesTitle')}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => handleItemPress('connected-devices')}
          >
            <View style={styles.menuItemLeft}>
              <DevicesIcon size={22} color={themeColors.textHeading} />
              <Text style={[styles.menuItemText, { color: themeColors.textHeading }]}>
                {t('connectedDevicesTitle')}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => handleItemPress('invite-friends')}
          >
            <View style={styles.menuItemLeft}>
              <InviteFriendsIcon size={22} color={themeColors.textHeading} />
              <Text style={[styles.menuItemText, { color: themeColors.textHeading }]}>
                {t('findFriendsTitle')}
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Divider (Figma #2425:1312) */}
        <View style={[styles.divider, { backgroundColor: themeColors.border }]} />

        {/* Section 2: Preferences & Support (Figma #2425:1311) */}
        <View style={styles.menuSection}>
          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => handleItemPress('subscription')}
          >
            <View style={styles.menuItemLeft}>
              <CrownIcon size={22} color="#FE2E31" />
              <Text style={[styles.menuItemText, { color: themeColors.textHeading }]}>
                {user?.subscription?.tier === 'premium' && user?.subscription?.status !== 'expired'
                  ? t('subscriptionTitle')
                  : t('premiumTitle')}
              </Text>
            </View>
            <Text style={[styles.badgeCountText, { color: '#FE2E31', fontWeight: '600' }]}>
              {user?.subscription?.status === 'trialing'
                ? 'Free trial'
                : user?.subscription?.tier === 'premium' && user?.subscription?.status !== 'expired'
                  ? 'Active'
                  : '7 days free'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => handleItemPress('about')}
          >
            <View style={styles.menuItemLeft}>
              <InfoCircleIcon size={22} color={themeColors.textHeading} />
              <Text style={[styles.menuItemText, { color: themeColors.textHeading }]}>
                {t('aboutTitle')}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => handleItemPress('settings')}
          >
            <View style={styles.menuItemLeft}>
              <GearSettingsIcon size={22} color={themeColors.textHeading} />
              <Text style={[styles.menuItemText, { color: themeColors.textHeading }]}>
                {t('settingsTitle')}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => handleItemPress('help')}
          >
            <View style={styles.menuItemLeft}>
              <HelpCircleIcon size={22} color={themeColors.textHeading} />
              <Text style={[styles.menuItemText, { color: themeColors.textHeading }]}>
                {t('helpSupportTitle')}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.menuItem, { marginTop: 4 }]}
            activeOpacity={0.7}
            onPress={handleLogout}
          >
            <View style={styles.menuItemLeft}>
              <LogoutIcon size={22} color="#FE2E31" />
              <Text style={[styles.menuItemText, { color: '#FE2E31' }]}>{t('logOut')}</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Version info footer */}
        <View style={styles.versionFooter}>
          <Text style={styles.versionText}>PulseFit Version 1.0.0 (100)</Text>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 16,
  },
  menuHeaderTitle: {
    fontSize: 22,
    fontWeight: '600',
    color: '#111111',
  },
  closeButton: {
    padding: 6,
    marginRight: -6,
    borderRadius: 8,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 40,
  },

  // User Profile Card
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: '#FFFBFB',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(254, 46, 49, 0.15)',
    marginBottom: 26,
  },
  avatarShadow: {
    shadowColor: '#FE2E31',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  profileInfo: {
    flex: 1,
    marginLeft: 14,
  },
  profileName: {
    fontSize: 17,
    fontWeight: '600',
    color: '#111111',
    marginBottom: 2,
  },
  profileHandle: {
    fontSize: 13,
    color: '#666666',
    marginBottom: 4,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  streakText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FE2E31',
  },

  // Menu Sections
  menuSection: {
    gap: 22,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  menuItemText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#111111',
  },
  badgeCountText: {
    fontSize: 13,
    color: '#888888',
    fontWeight: '400',
  },

  divider: {
    height: 1,
    backgroundColor: '#F0F0F0',
    marginVertical: 24,
  },

  versionFooter: {
    alignItems: 'center',
    marginTop: 36,
    marginBottom: 10,
  },
  versionText: {
    fontSize: 12,
    color: '#AAAAAA',
  },
});
