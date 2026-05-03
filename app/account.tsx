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
 * Friendly export summary — what we surface at the top of the export modal
 * so users see a readable digest of their data instead of raw JSON.
 */
interface ExportSummary {
  daysLogged: number;
  totalMeals: number;
  totalKcal: number;
  totalProtein: number;
  oldestDate?: string;
  newestDate?: string;
  weightEntries: number;
  customFoodCount: number;
  mealTemplateCount: number;
  hasProfile: boolean;
}

function computeExportSummary(data: Record<string, any>): ExportSummary {
  const logKeys = Object.keys(data).filter(k => k.startsWith('@nutrino_logs_'));
  let totalMeals = 0;
  let totalKcal = 0;
  let totalProtein = 0;
  let daysLogged = 0;
  const datesWithMeals: string[] = [];
  for (const k of logKeys) {
    const log = data[k];
    if (log && Array.isArray(log.foods) && log.foods.length > 0) {
      daysLogged++;
      totalMeals += log.foods.length;
      totalKcal += log.totalCalories || 0;
      totalProtein += log.totalProtein || 0;
      const date = k.replace('@nutrino_logs_', '');
      datesWithMeals.push(date);
    }
  }
  datesWithMeals.sort();
  const weights = data['@nutrino_weights'];
  const customFoods = data['@nutrino_custom_foods'];
  const mealTemplates = data['@nutrino_meal_templates'];
  return {
    daysLogged,
    totalMeals,
    totalKcal: Math.round(totalKcal),
    totalProtein: Math.round(totalProtein),
    oldestDate: datesWithMeals[0],
    newestDate: datesWithMeals[datesWithMeals.length - 1],
    weightEntries: Array.isArray(weights) ? weights.length : 0,
    customFoodCount: Array.isArray(customFoods) ? customFoods.length : 0,
    mealTemplateCount: Array.isArray(mealTemplates) ? mealTemplates.length : 0,
    hasProfile: !!data['@nutrino_profile'],
  };
}

function fmtDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

const ExportStatTile = ({
  label, value, icon, color, c,
}: {
  label: string; value: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  c: any;
}) => (
  <View style={[styles.exportTile, { backgroundColor: c.surface, borderColor: c.border }]}>
    <View style={[styles.exportTileIconWrap, { backgroundColor: color + '22' }]}>
      <Ionicons name={icon} size={14} color={color} />
    </View>
    <Text style={[styles.exportTileLabel, { color }]}>{label.toUpperCase()}</Text>
    <Text style={[styles.exportTileValue, { color: c.textPrimary }]}>{value}</Text>
  </View>
);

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
  const [exportSummary, setExportSummary] = useState<ExportSummary | null>(null);
  const [showRawExport, setShowRawExport] = useState(false);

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
        try { data[k] = v ? JSON.parse(v) : v; } catch { data[k] = v; }
      }
      // Build a friendly summary for the modal — counts, totals, sample
      // values — so users can see at a glance what's in their backup
      // instead of staring at a wall of JSON.
      const summary = computeExportSummary(data);
      setExportSummary(summary);
      setExportData(JSON.stringify({ exportedAt: new Date().toISOString(), version: APP_VERSION, data }, null, 2));
      setShowRawExport(false);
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

      {/* Export modal — readable summary view (with raw-JSON toggle) */}
      <Modal visible={exportVisible} animationType="slide" onRequestClose={() => setExportVisible(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: c.background[0] }}>
          <LinearGradient colors={c.background} style={{ flex: 1 }}>
            <View style={{ padding: 20, flex: 1 }}>
              <View style={styles.exportHeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.exportEyebrow, { color: palette.primary }]}>YOUR BACKUP</Text>
                  <Text style={[styles.title, { color: c.textPrimary, fontSize: 22, letterSpacing: -0.4 }]}>Data summary</Text>
                </View>
                <PressableScale onPress={() => setExportVisible(false)} style={[styles.backBtn, { backgroundColor: c.surface, borderColor: c.border }]}>
                  <Ionicons name="close" size={20} color={c.textPrimary} />
                </PressableScale>
              </View>

              <ScrollView showsVerticalScrollIndicator={false}>
                {!showRawExport && exportSummary && (
                  <>
                    {/* Hero stats */}
                    <View style={styles.exportHero}>
                      <LinearGradient
                        colors={palette.heroGradient}
                        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                        style={styles.exportHeroCard}
                      >
                        <Text style={styles.exportHeroLabel}>DAYS LOGGED</Text>
                        <Text style={styles.exportHeroBig}>{exportSummary.daysLogged}</Text>
                        <Text style={styles.exportHeroSub}>
                          {exportSummary.oldestDate
                            ? `${fmtDate(exportSummary.oldestDate)} → ${fmtDate(exportSummary.newestDate)}`
                            : 'No meals logged yet'}
                        </Text>
                      </LinearGradient>
                    </View>

                    {/* Stat grid */}
                    <View style={styles.exportStatGrid}>
                      <ExportStatTile label="Total meals" value={exportSummary.totalMeals.toLocaleString()} icon="restaurant" color="#10b981" c={c} />
                      <ExportStatTile label="Total kcal" value={exportSummary.totalKcal.toLocaleString()} icon="flame" color="#f97316" c={c} />
                      <ExportStatTile label="Total protein" value={`${(exportSummary.totalProtein / 1000).toFixed(1)} kg`} icon="fitness" color="#14b8a6" c={c} />
                      <ExportStatTile label="Weigh-ins" value={exportSummary.weightEntries.toString()} icon="speedometer" color="#0ea5e9" c={c} />
                      <ExportStatTile label="Custom foods" value={exportSummary.customFoodCount.toString()} icon="bookmark" color="#a855f7" c={c} />
                      <ExportStatTile label="Meal templates" value={exportSummary.mealTemplateCount.toString()} icon="layers" color="#ec4899" c={c} />
                    </View>

                    {/* Profile presence */}
                    <View style={[styles.exportInfoCard, { backgroundColor: c.surface, borderColor: c.border }]}>
                      <View style={styles.exportInfoRow}>
                        <Ionicons name={exportSummary.hasProfile ? 'checkmark-circle' : 'alert-circle'} size={20} color={exportSummary.hasProfile ? '#10b981' : '#f59e0b'} />
                        <Text style={[styles.exportInfoText, { color: c.textPrimary }]}>
                          {exportSummary.hasProfile ? 'Profile included (name, goals, macros)' : 'No profile in this backup'}
                        </Text>
                      </View>
                    </View>

                    {/* Helpful note */}
                    <View style={[styles.exportInfoCard, { backgroundColor: c.surfaceMuted, borderColor: c.border, marginTop: 12 }]}>
                      <Text style={[styles.exportNoteTitle, { color: c.textPrimary }]}>About your backup</Text>
                      <Text style={[styles.exportNote, { color: c.textSecondary }]}>
                        Your data is also stored in the cloud (Firebase) and pulled down automatically on a fresh install. This export is a manual safety copy — copy or screenshot it if you want a portable record.
                      </Text>
                    </View>

                    {/* Show-raw toggle */}
                    <PressableScale onPress={() => setShowRawExport(true)} style={[styles.exportRawToggle, { backgroundColor: c.surface, borderColor: c.border }]}>
                      <Ionicons name="code-slash" size={16} color={c.textSecondary} style={{ marginRight: 10 }} />
                      <Text style={[styles.exportRawToggleText, { color: c.textPrimary }]}>Show raw JSON</Text>
                      <Text style={[styles.exportRawToggleSub, { color: c.textMuted }]}>For developers</Text>
                    </PressableScale>
                  </>
                )}

                {showRawExport && (
                  <>
                    <PressableScale onPress={() => setShowRawExport(false)} style={[styles.exportBackToSummary, { backgroundColor: c.surface, borderColor: c.border }]}>
                      <Ionicons name="chevron-back" size={16} color={c.textPrimary} style={{ marginRight: 8 }} />
                      <Text style={[styles.exportRawToggleText, { color: c.textPrimary }]}>Back to summary</Text>
                    </PressableScale>
                    <Text style={[styles.rowLabel, { color: c.textSecondary, marginTop: 14, marginBottom: 8 }]}>
                      Long-press the text below to copy the full backup.
                    </Text>
                    <ScrollView style={[styles.exportArea, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}>
                      <Text selectable style={[styles.exportText, { color: c.textPrimary }]}>
                        {exportData}
                      </Text>
                    </ScrollView>
                  </>
                )}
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

  exportHeaderRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 18 },
  exportEyebrow: { fontSize: 10, fontWeight: '900', letterSpacing: 1.4, marginBottom: 4 },

  // Hero card with the headline "days logged" stat
  exportHero: { marginBottom: 14 },
  exportHeroCard: {
    borderRadius: 18, padding: 20,
    shadowColor: '#000', shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18, shadowRadius: 14, elevation: 6,
  },
  exportHeroLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 10, fontWeight: '900', letterSpacing: 1.3 },
  exportHeroBig: { color: '#fff', fontSize: 44, fontWeight: '900', letterSpacing: -1.5, marginTop: 4 },
  exportHeroSub: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '600', marginTop: 4 },

  // Stat tile grid
  exportStatGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },

  // Generic info card (profile presence, helpful note)
  exportInfoCard: { borderRadius: 14, padding: 14, borderWidth: 1 },
  exportInfoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  exportInfoText: { fontSize: 13, fontWeight: '700', flex: 1 },
  exportNoteTitle: { fontSize: 12, fontWeight: '900', letterSpacing: 0.3, marginBottom: 4 },
  exportNote: { fontSize: 11, fontWeight: '500', lineHeight: 16 },

  // "Show raw JSON" entry
  exportRawToggle: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 12,
    borderRadius: 12, borderWidth: 1, marginTop: 14,
  },
  exportRawToggleText: { fontSize: 13, fontWeight: '800', flex: 1 },
  exportRawToggleSub: { fontSize: 11, fontWeight: '600' },
  exportBackToSummary: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 10, borderWidth: 1, alignSelf: 'flex-start',
  },

  exportArea: { flex: 1, borderRadius: 12, borderWidth: 1, padding: 12, minHeight: 300 },
  exportText: { fontSize: 11, fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }) },

  // Stat tile
  exportTile: {
    flexBasis: '47%', flexGrow: 1,
    borderRadius: 14, padding: 14, borderWidth: 1, minHeight: 86,
  },
  exportTileIconWrap: { width: 28, height: 28, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  exportTileLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 0.6, marginBottom: 2 },
  exportTileValue: { fontSize: 18, fontWeight: '900', letterSpacing: -0.4 },
});
