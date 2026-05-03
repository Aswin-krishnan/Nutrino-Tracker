import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Modal, SafeAreaView, Platform } from 'react-native';
import { showNutrinoAlert } from '../src/components/NutrinoAlert';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, FontAwesome5 } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { sendPasswordResetEmail, signOut, deleteUser } from 'firebase/auth';
import { collection, doc, deleteDoc, getDocs } from 'firebase/firestore';

import { auth, db } from '../src/config/firebase';
import { getAuthState, clearAllLocalData, forceCloudSync } from '../src/utils/storage';
import { usePalette } from '../src/context/ThemeContext';
import { APP_VERSION } from '../src/utils/version';
import { PressableScale } from '../src/components/PressableScale';

/**
 * Account screen — separate from Profile so the user-data / privacy stuff
 * (email, password reset, export, account deletion, sign out, version) sits
 * in one focused place. Reachable via the cog icon on the Profile header.
 */
export default function AccountScreen() {
  const router = useRouter();
  const { palette, theme } = usePalette();
  const c = palette[theme];
  const insets = useSafeAreaInsets();

  const [email, setEmail] = useState<string>('');
  const [isResetting, setIsResetting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isWiping, setIsWiping] = useState(false);
  const [exportVisible, setExportVisible] = useState(false);
  const [exportData, setExportData] = useState('');

  useEffect(() => {
    getAuthState().then(e => setEmail(e || auth.currentUser?.email || ''));
  }, []);

  // ─── Actions ────────────────────────────────────────────────────────

  const handleResetPassword = () => {
    if (!email) {
      showNutrinoAlert({
        title: 'No email on file',
        message: "Couldn't find your email — try signing out and back in.",
        tone: 'error',
      });
      return;
    }
    showNutrinoAlert({
      title: 'Reset password',
      message: `We'll send a reset link to ${email}.`,
      tone: 'info',
      icon: 'key',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send link',
          onPress: async () => {
            setIsResetting(true);
            try {
              await sendPasswordResetEmail(auth, email);
              showNutrinoAlert({
                title: 'Link sent',
                message: 'Check your inbox (and spam folder).',
                tone: 'success',
                icon: 'mail',
              });
            } catch (e: any) {
              showNutrinoAlert({
                title: 'Failed',
                message: e.message || "Couldn't send reset link.",
                tone: 'error',
              });
            } finally {
              setIsResetting(false);
            }
          },
        },
      ],
    });
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const nutrinoKeys = allKeys.filter(k => k.startsWith('@nutrino_'));
      const data: Record<string, any> = {};
      for (const k of nutrinoKeys) {
        const v = await AsyncStorage.getItem(k);
        try {
          data[k] = v ? JSON.parse(v) : v;
        } catch {
          data[k] = v;
        }
      }
      setExportData(JSON.stringify({ exportedAt: new Date().toISOString(), version: APP_VERSION, data }, null, 2));
      setExportVisible(true);
    } catch (e: any) {
      showNutrinoAlert({ title: 'Export failed', message: e.message || 'Try again.', tone: 'error' });
    } finally {
      setIsExporting(false);
    }
  };

  const handleDelete = () => {
    showNutrinoAlert({
      title: 'Delete account?',
      message: 'This permanently removes your account, profile, and all logged data. This cannot be undone.',
      tone: 'error',
      icon: 'trash',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete forever',
          style: 'destructive',
          onPress: () => {
            showNutrinoAlert({
              title: 'Are you absolutely sure?',
              message: 'Last chance. Your meals, weight history, custom foods, and account credentials will all be erased.',
              tone: 'error',
              icon: 'warning',
              buttons: [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Yes, delete', style: 'destructive', onPress: actuallyDelete },
              ],
            });
          },
        },
      ],
    });
  };

  const actuallyDelete = async () => {
    const user = auth.currentUser;
    if (!user) {
      showNutrinoAlert({ title: 'Not signed in', message: 'Sign in again, then try deleting.', tone: 'error' });
      return;
    }
    setIsDeleting(true);
    try {
      const uid = user.uid;
      // Best-effort cleanup of Firestore subcollections. If any fail, we
      // still continue — orphaned docs are unreadable thanks to security rules.
      const subcollections = ['logs', 'custom_foods', 'weights'];
      for (const sub of subcollections) {
        try {
          const snap = await getDocs(collection(db, 'users', uid, sub));
          await Promise.all(snap.docs.map(d => deleteDoc(d.ref).catch(() => {})));
        } catch {}
      }
      await deleteDoc(doc(db, 'users', uid, 'data', 'profile')).catch(() => {});

      // Auth deletion — this is the irreversible one.
      await deleteUser(user);

      await clearAllLocalData();
      router.replace('/login');
    } catch (e: any) {
      if (e?.code === 'auth/requires-recent-login') {
        showNutrinoAlert({
          title: 'Sign in again',
          message: 'For security, account deletion requires a recent sign-in. Sign out, sign back in, then try again.',
          tone: 'warning',
        });
      } else {
        showNutrinoAlert({ title: 'Delete failed', message: e?.message || 'Something went wrong.', tone: 'error' });
      }
    } finally {
      setIsDeleting(false);
    }
  };

  /**
   * Sign out — non-destructive. Local data is preserved so that re-login
   * is fast and offline-capable. If the user wants to wipe the local cache
   * (e.g., handing the phone to someone else), they use the separate
   * "Wipe local data" action below.
   */
  const handleSignOut = () => {
    showNutrinoAlert({
      title: 'Sign out?',
      message: 'You can sign back in anytime. Your local data stays on this device for fast re-login.',
      tone: 'info',
      icon: 'log-out',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign out',
          style: 'destructive',
          onPress: async () => {
            try {
              await signOut(auth);
              router.replace('/login');
            } catch (e: any) {
              showNutrinoAlert({ title: 'Sign-out failed', message: e.message || 'Try again.', tone: 'error' });
            }
          },
        },
      ],
    });
  };

  /**
   * Push every locally-cached document to Firestore. Useful when cloud
   * sync was failing in the background — gives the user explicit
   * confirmation that everything is backed up.
   */
  const handleForceCloudSync = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    try {
      const result = await forceCloudSync();
      if (!result.signedIn) {
        showNutrinoAlert({ title: 'Not signed in', message: 'Sign in first, then try syncing.', tone: 'error' });
      } else if (result.failed > 0) {
        showNutrinoAlert({
          title: 'Sync partially failed',
          message: `Uploaded ${result.synced} item(s); ${result.failed} failed. This usually means your Firestore Security Rules aren't deployed yet. Run "firebase deploy --only firestore:rules" from your Mac.`,
          tone: 'warning',
        });
      } else {
        showNutrinoAlert({
          title: 'All synced',
          message: `${result.synced} item(s) uploaded to the cloud.`,
          tone: 'success',
          icon: 'cloud-done',
        });
      }
    } finally {
      setIsSyncing(false);
    }
  };

  /**
   * Wipe everything in the local AsyncStorage cache. Stays signed in. Useful
   * when handing the phone to someone else, or if you want to test the
   * cold-start cloud-restore path.
   *
   * Two-step confirmation because it's destructive.
   */
  const handleWipeLocal = () => {
    showNutrinoAlert({
      title: 'Wipe local data?',
      message: 'Deletes everything stored on this device. If your data is backed up to the cloud, it will be re-downloaded on next launch. If it is NOT backed up, it will be permanently lost.',
      tone: 'warning',
      icon: 'warning',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Force sync first', onPress: async () => { await handleForceCloudSync(); } },
        {
          text: 'Wipe anyway',
          style: 'destructive',
          onPress: async () => {
            setIsWiping(true);
            try {
              await clearAllLocalData();
              showNutrinoAlert({
                title: 'Wiped',
                message: 'Local cache cleared. Pull-to-refresh on the dashboard to re-download from cloud.',
                tone: 'success',
              });
            } finally {
              setIsWiping(false);
            }
          },
        },
      ],
    });
  };

  // ─── Render ─────────────────────────────────────────────────────────

  return (
    <LinearGradient colors={c.background} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 }]}>
        {/* Header */}
        <View style={styles.headerRow}>
          <PressableScale onPress={() => router.back()} style={[styles.backBtn, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Ionicons name="chevron-back" size={22} color={c.textPrimary} />
          </PressableScale>
          <Text style={[styles.title, { color: c.textPrimary }]}>Account</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* ACCOUNT */}
        <Text style={[styles.sectionLabel, { color: c.textSecondary }]}>ACCOUNT</Text>
        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowLabel, { color: c.textSecondary }]}>Email</Text>
              <Text style={[styles.rowValue, { color: c.textPrimary }]} numberOfLines={1}>{email || '…'}</Text>
            </View>
          </View>
          <View style={[styles.divider, { backgroundColor: c.border }]} />
          <PressableScale onPress={handleResetPassword} disabled={isResetting} style={styles.actionRow}>
            <View style={[styles.actionIcon, { backgroundColor: palette.primary + '22' }]}>
              <Ionicons name="key-outline" size={16} color={palette.primary} />
            </View>
            <Text style={[styles.actionText, { color: c.textPrimary }]}>Reset password</Text>
            {isResetting
              ? <ActivityIndicator size="small" color={palette.primary} />
              : <Ionicons name="chevron-forward" size={18} color={c.textMuted} />}
          </PressableScale>
        </View>

        {/* DATA */}
        <Text style={[styles.sectionLabel, { color: c.textSecondary }]}>DATA</Text>
        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
          <PressableScale onPress={handleForceCloudSync} disabled={isSyncing} style={styles.actionRow}>
            <View style={[styles.actionIcon, { backgroundColor: palette.primary + '22' }]}>
              <Ionicons name="cloud-upload-outline" size={16} color={palette.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.actionText, { color: c.textPrimary }]}>Force cloud sync</Text>
              <Text style={[styles.actionSub, { color: c.textMuted }]}>Pushes all local data to Firestore now</Text>
            </View>
            {isSyncing
              ? <ActivityIndicator size="small" color={palette.primary} />
              : <Ionicons name="chevron-forward" size={18} color={c.textMuted} />}
          </PressableScale>
          <View style={[styles.divider, { backgroundColor: c.border }]} />
          <PressableScale onPress={handleExport} disabled={isExporting} style={styles.actionRow}>
            <View style={[styles.actionIcon, { backgroundColor: palette.primary + '22' }]}>
              <Ionicons name="download-outline" size={16} color={palette.primary} />
            </View>
            <Text style={[styles.actionText, { color: c.textPrimary }]}>Export my data</Text>
            {isExporting
              ? <ActivityIndicator size="small" color={palette.primary} />
              : <Ionicons name="chevron-forward" size={18} color={c.textMuted} />}
          </PressableScale>
          <View style={[styles.divider, { backgroundColor: c.border }]} />
          <PressableScale onPress={handleWipeLocal} disabled={isWiping} style={styles.actionRow}>
            <View style={[styles.actionIcon, { backgroundColor: '#f59e0b22' }]}>
              <Ionicons name="layers-outline" size={16} color="#f59e0b" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.actionText, { color: c.textPrimary }]}>Wipe local data</Text>
              <Text style={[styles.actionSub, { color: c.textMuted }]}>Clears this device's cache. Cloud copy is kept.</Text>
            </View>
            {isWiping
              ? <ActivityIndicator size="small" color="#f59e0b" />
              : <Ionicons name="chevron-forward" size={18} color={c.textMuted} />}
          </PressableScale>
          <View style={[styles.divider, { backgroundColor: c.border }]} />
          <PressableScale onPress={handleDelete} disabled={isDeleting} style={styles.actionRow}>
            <View style={[styles.actionIcon, { backgroundColor: '#ef444422' }]}>
              <Ionicons name="trash-outline" size={16} color="#ef4444" />
            </View>
            <Text style={[styles.actionText, { color: '#ef4444' }]}>Delete my account</Text>
            {isDeleting
              ? <ActivityIndicator size="small" color="#ef4444" />
              : <Ionicons name="chevron-forward" size={18} color="#ef4444" />}
          </PressableScale>
        </View>

        {/* Sign out */}
        <PressableScale onPress={handleSignOut} style={[styles.signOutBtn, { borderColor: '#ef4444' }]}>
          <Ionicons name="log-out-outline" size={16} color="#ef4444" style={{ marginRight: 8 }} />
          <Text style={styles.signOutText}>Sign out</Text>
        </PressableScale>

        {/* Version footer */}
        <Text style={[styles.version, { color: c.textMuted }]}>Nutrino · v{APP_VERSION}</Text>
      </ScrollView>

      {/* Export modal */}
      <Modal visible={exportVisible} animationType="slide" onRequestClose={() => setExportVisible(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: c.background[0] }}>
          <LinearGradient colors={c.background} style={{ flex: 1 }}>
            <View style={{ padding: 20, flex: 1 }}>
              <View style={styles.exportHeaderRow}>
                <Text style={[styles.title, { color: c.textPrimary, fontSize: 20 }]}>Your data</Text>
                <PressableScale onPress={() => setExportVisible(false)} style={[styles.backBtn, { backgroundColor: c.surface, borderColor: c.border }]}>
                  <Ionicons name="close" size={20} color={c.textPrimary} />
                </PressableScale>
              </View>
              <Text style={[styles.rowLabel, { color: c.textSecondary, marginBottom: 12 }]}>
                Long-press the text below to copy. Save it somewhere safe.
              </Text>
              <ScrollView style={[styles.exportArea, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}>
                <Text selectable style={[styles.exportText, { color: c.textPrimary }]}>
                  {exportData}
                </Text>
              </ScrollView>
            </View>
          </LinearGradient>
        </SafeAreaView>
      </Modal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 },
  backBtn: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', borderWidth: 1, flexDirection: 'row' },
  title: { fontSize: 28, fontWeight: '900', letterSpacing: -0.5 },

  sectionLabel: { fontSize: 11, fontWeight: '900', letterSpacing: 1.5, marginBottom: 10, marginLeft: 4, marginTop: 8 },

  card: { borderRadius: 18, paddingHorizontal: 4, paddingVertical: 4, borderWidth: 1, marginBottom: 18 },
  row: { paddingVertical: 14, paddingHorizontal: 14 },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 14 },
  rowLabel: { fontSize: 12, fontWeight: '700', marginBottom: 2 },
  rowValue: { fontSize: 15, fontWeight: '700' },

  actionRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 14 },
  actionIcon: { width: 32, height: 32, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  actionText: { flex: 1, fontSize: 15, fontWeight: '700' },
  actionSub: { fontSize: 11, fontWeight: '500', marginTop: 2 },

  signOutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 14, paddingVertical: 14, marginTop: 4 },
  signOutText: { color: '#ef4444', fontWeight: '800', fontSize: 14 },

  version: { textAlign: 'center', fontSize: 11, fontWeight: '700', marginTop: 24, letterSpacing: 0.5 },

  exportHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  exportArea: { flex: 1, borderRadius: 12, borderWidth: 1, padding: 12 },
  exportText: { fontSize: 11, fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }) },
});
