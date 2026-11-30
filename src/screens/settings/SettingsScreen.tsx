import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../types/navigation.types';
import { useAuth } from '../../context/AuthContext';
import { useAppPreferences } from '../../context/PreferencesContext';
import { userService } from '../../services/user.service';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { ArrowRightIcon, CloseIcon } from '../../components/icons';
import { exportAndShareUserData } from '../../utils/dataExport';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

export const SettingsScreen: React.FC<Props> = ({ navigation }) => {
  const { user, updateUser, logout, deleteAccount } = useAuth();
  const { themeColors, languageLabel, appearanceLabel, t } = useAppPreferences();

  const [units, setUnits] = useState<'metric' | 'imperial'>(
    user?.onboarding?.units ?? 'metric'
  );

  const handleToggleUnits = async () => {
    const nextUnits = units === 'metric' ? 'imperial' : 'metric';
    setUnits(nextUnits);
    try {
      await userService.updateProfile({ units: nextUnits });
      if (user?.onboarding) {
        updateUser({
          onboarding: { ...user.onboarding, units: nextUnits },
        });
      }
    } catch {}
  };

  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deleteInputText, setDeleteInputText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [isExportingData, setIsExportingData] = useState(false);

  const hasPremium =
    user?.subscription?.tier === 'premium' &&
    user?.subscription?.status !== 'none' &&
    user?.subscription?.status !== 'expired';

  const handleDownloadData = async () => {
    try {
      setIsExportingData(true);
      await exportAndShareUserData();
    } finally {
      setIsExportingData(false);
    }
  };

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
      ]
    );
  };

  const handleConfirmDelete = async () => {
    if (deleteInputText.trim() !== 'DELETE') {
      Alert.alert('Confirmation required', 'You must type DELETE in all caps to confirm.');
      return;
    }

    try {
      setIsDeleting(true);
      await deleteAccount('DELETE');
      setDeleteModalVisible(false);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to delete account.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      <ScreenHeader title={t('settingsTitle')} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Section 1: App Settings Hub (Figma #2420:935) */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: themeColors.textMuted }]}>
            {t('preferences')}
          </Text>

          <View
            style={[
              styles.card,
              { backgroundColor: themeColors.surface, borderColor: themeColors.border },
            ]}
          >
            <TouchableOpacity
              style={styles.actionRow}
              onPress={() => navigation.navigate('NotificationSettings')}
              activeOpacity={0.7}
            >
              <Text style={[styles.rowTitle, { color: themeColors.textHeading }]}>
                {t('notificationsTitle')}
              </Text>
              <ArrowRightIcon size={18} color={themeColors.textMuted} />
            </TouchableOpacity>

            <View style={[styles.divider, { backgroundColor: themeColors.border }]} />

            <TouchableOpacity
              style={styles.actionRow}
              onPress={() => navigation.navigate('LanguageSettings')}
              activeOpacity={0.7}
            >
              <Text style={[styles.rowTitle, { color: themeColors.textHeading }]}>
                {t('languageTitle')}
              </Text>
              <View style={styles.rowValueGroup}>
                <Text style={[styles.rowValueText, { color: themeColors.textMuted }]}>
                  {languageLabel}
                </Text>
                <ArrowRightIcon size={18} color={themeColors.textMuted} />
              </View>
            </TouchableOpacity>

            <View style={[styles.divider, { backgroundColor: themeColors.border }]} />

            <TouchableOpacity
              style={styles.actionRow}
              onPress={() => navigation.navigate('AppearanceSettings')}
              activeOpacity={0.7}
            >
              <Text style={[styles.rowTitle, { color: themeColors.textHeading }]}>
                {t('appearanceTitle')}
              </Text>
              <View style={styles.rowValueGroup}>
                <Text style={[styles.rowValueText, { color: themeColors.textMuted }]}>
                  {appearanceLabel}
                </Text>
                <ArrowRightIcon size={18} color={themeColors.textMuted} />
              </View>
            </TouchableOpacity>

            <View style={[styles.divider, { backgroundColor: themeColors.border }]} />

            <View style={styles.toggleRow}>
              <View style={styles.toggleTextCol}>
                <Text style={[styles.rowTitle, { color: themeColors.textHeading }]}>
                  {t('unitsLabel')}
                </Text>
                <Text style={[styles.rowSubtitle, { color: themeColors.textMuted }]}>
                  {units === 'metric' ? `${t('metric')} (kg, cm)` : `${t('imperial')} (lbs, in)`}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.unitToggleBtn, { backgroundColor: themeColors.primarySoft }]}
                onPress={handleToggleUnits}
                activeOpacity={0.8}
              >
                <Text style={styles.unitToggleText}>
                  {units === 'metric' ? 'KG / CM' : 'LBS / IN'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Section 2: Account Actions */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: themeColors.textMuted }]}>
            {t('account')}
          </Text>

          <View
            style={[
              styles.card,
              { backgroundColor: themeColors.surface, borderColor: themeColors.border },
            ]}
          >
            <TouchableOpacity
              style={styles.actionRow}
              onPress={() => navigation.navigate('EditProfile')}
              activeOpacity={0.7}
            >
              <Text style={[styles.rowTitle, { color: themeColors.textHeading }]}>
                {t('editProfileTitle')}
              </Text>
              <ArrowRightIcon size={18} color={themeColors.textMuted} />
            </TouchableOpacity>

            <View style={[styles.divider, { backgroundColor: themeColors.border }]} />

            <TouchableOpacity
              style={styles.actionRow}
              onPress={() => navigation.navigate(hasPremium ? 'Subscription' : 'Premium')}
              activeOpacity={0.7}
            >
              <Text style={[styles.rowTitle, { color: themeColors.textHeading }]}>
                {hasPremium ? t('subscriptionTitle') : t('premiumTitle')}
              </Text>
              <ArrowRightIcon size={18} color={themeColors.textMuted} />
            </TouchableOpacity>

            <View style={[styles.divider, { backgroundColor: themeColors.border }]} />

            <TouchableOpacity
              style={styles.actionRow}
              onPress={handleDownloadData}
              disabled={isExportingData}
              activeOpacity={0.7}
            >
              <Text style={[styles.rowTitle, { color: themeColors.textHeading }]}>
                {isExportingData ? 'Preparing Your Data...' : t('downloadMyData')}
              </Text>
              {isExportingData ? (
                <ActivityIndicator size="small" color="#FE2E31" />
              ) : (
                <ArrowRightIcon size={18} color={themeColors.textMuted} />
              )}
            </TouchableOpacity>

            <View style={[styles.divider, { backgroundColor: themeColors.border }]} />

            <TouchableOpacity
              style={styles.actionRow}
              onPress={handleLogout}
              activeOpacity={0.7}
            >
              <Text style={[styles.rowTitle, { color: '#FE2E31' }]}>{t('logOut')}</Text>
              <ArrowRightIcon size={18} color="#FE2E31" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Danger Zone: Delete Account (Figma #2420:1296) */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: '#D32F2F' }]}>{t('dangerZone')}</Text>
          <TouchableOpacity
            style={[
              styles.deleteCardBtn,
              { backgroundColor: themeColors.primarySoft, borderColor: themeColors.primaryBorder },
            ]}
            onPress={() => {
              setDeleteInputText('');
              setDeleteModalVisible(true);
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.deleteCardBtnText}>{t('deleteAccount')}</Text>
            <Text style={[styles.deleteCardBtnSub, { color: themeColors.textMuted }]}>
              Permanently remove your profile and all workout history
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Delete Account Modal (Figma #2420:1296) */}
      <Modal
        visible={deleteModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: themeColors.overlay }]}>
          <View style={[styles.modalContent, { backgroundColor: themeColors.surface }]}>
            {/* Close Button */}
            <TouchableOpacity
              style={[styles.modalCloseBtn, { backgroundColor: themeColors.surfaceSecondary }]}
              onPress={() => setDeleteModalVisible(false)}
              activeOpacity={0.7}
            >
              <CloseIcon size={20} color={themeColors.textHeading} />
            </TouchableOpacity>

            {/* Red Warning Circle */}
            <View style={[styles.warningCircle, { backgroundColor: themeColors.primarySoft }]}>
              <Text style={styles.warningExclamation}>!</Text>
            </View>

            {/* Modal Title & Body (Figma #2420:1329) */}
            <Text style={[styles.modalTitle, { color: themeColors.textHeading }]}>
              Delete your account?
            </Text>
            <Text style={[styles.modalDescription, { color: themeColors.textSecondary }]}>
              This permanently removes your profile, workout history, streaks, badges and posts.
              You cannot undo this action.
            </Text>

            <TouchableOpacity
              style={styles.downloadDataLinkBtn}
              onPress={handleDownloadData}
              disabled={isExportingData}
              activeOpacity={0.7}
            >
              <Text style={styles.downloadDataLinkText}>
                {isExportingData ? 'Preparing data export...' : 'Download my data first'}
              </Text>
            </TouchableOpacity>

            {/* Input Label (Figma #2420:1337) */}
            <Text style={[styles.confirmLabel, { color: themeColors.textHeading }]}>
              Type DELETE to confirm
            </Text>
            <TextInput
              style={[
                styles.confirmInput,
                {
                  backgroundColor: themeColors.background,
                  borderColor: themeColors.border,
                  color: themeColors.textHeading,
                },
              ]}
              value={deleteInputText}
              onChangeText={setDeleteInputText}
              placeholder="DELETE"
              placeholderTextColor={themeColors.textMuted}
              autoCapitalize="characters"
              autoCorrect={false}
            />

            <Text style={styles.subNote}>
              {Platform.OS === 'ios'
                ? 'If you subscribed, cancel in your Apple ID settings first.'
                : 'If you subscribed, cancel in your Google Play subscriptions first.'}
            </Text>

            {/* Confirm Button */}
            <TouchableOpacity
              style={[
                styles.confirmDeleteBtn,
                deleteInputText.trim() !== 'DELETE' && styles.confirmDeleteBtnDisabled,
              ]}
              onPress={handleConfirmDelete}
              disabled={deleteInputText.trim() !== 'DELETE' || isDeleting}
              activeOpacity={0.88}
            >
              {isDeleting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.confirmDeleteBtnText}>Permanently delete account</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => setDeleteModalVisible(false)}
              activeOpacity={0.7}
            >
              <Text style={styles.cancelBtnText}>Keep my account</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
    borderBottomWidth: 0.8,
    borderBottomColor: '#F0F0F0',
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111111',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666666',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  card: {
    backgroundColor: '#FFFBFB',
    borderRadius: 14,
    borderWidth: 0.8,
    borderColor: 'rgba(254, 46, 49, 0.16)',
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
  },
  toggleTextCol: {
    flex: 1,
    paddingRight: 12,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '500',
    color: '#111111',
    marginBottom: 2,
  },
  rowSubtitle: {
    fontSize: 12,
    color: '#777777',
  },
  divider: {
    height: 0.8,
    backgroundColor: '#F0F0F0',
  },
  unitToggleBtn: {
    backgroundColor: '#FFF0F0',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 0.8,
    borderColor: 'rgba(254, 46, 49, 0.25)',
  },
  unitToggleText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FE2E31',
  },
  deleteCardBtn: {
    backgroundColor: '#FFF5F5',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(211, 47, 47, 0.3)',
    padding: 16,
  },
  deleteCardBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#D32F2F',
    marginBottom: 4,
  },
  deleteCardBtnSub: {
    fontSize: 12,
    color: '#888888',
    lineHeight: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalContent: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 22,
    alignItems: 'center',
    position: 'relative',
  },
  modalCloseBtn: {
    position: 'absolute',
    top: 16,
    right: 16,
    padding: 6,
  },
  warningCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFEBEE',
    borderWidth: 2,
    borderColor: '#FE2E31',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  warningExclamation: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FE2E31',
    lineHeight: 36,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111111',
    marginBottom: 8,
  },
  modalDescription: {
    fontSize: 13,
    color: '#666666',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 14,
  },
  rowValueGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowValueText: {
    fontSize: 14,
    fontWeight: '500',
  },
  downloadDataLinkBtn: {
    marginBottom: 18,
    paddingVertical: 4,
  },
  downloadDataLinkText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FE2E31',
  },
  confirmLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#111111',
    alignSelf: 'flex-start',
    marginBottom: 6,
  },
  confirmInput: {
    width: '100%',
    height: 48,
    backgroundColor: '#FAFAFA',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    paddingHorizontal: 14,
    fontSize: 15,
    fontWeight: '600',
    color: '#111111',
    marginBottom: 10,
    letterSpacing: 1,
  },
  subNote: {
    fontSize: 11,
    color: '#888888',
    textAlign: 'center',
    marginBottom: 20,
  },
  confirmDeleteBtn: {
    width: '100%',
    height: 50,
    backgroundColor: '#FE2E31',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  confirmDeleteBtnDisabled: {
    backgroundColor: '#CCCCCC',
  },
  confirmDeleteBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  cancelBtn: {
    paddingVertical: 8,
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666666',
  },
});
