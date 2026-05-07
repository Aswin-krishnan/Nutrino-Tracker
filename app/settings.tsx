import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePalette } from '../src/context/ThemeContext';
import { PressableScale } from '../src/components/PressableScale';
import { EntranceView } from '../src/components/EntranceView';
import { APP_VERSION } from '../src/utils/version';
import { shareApp, openStoreReview, markRatePromptShown } from '../src/utils/growth';

/**
 * Settings — pared down to "About + Growth" now that the IA is consolidated.
 *
 * Every functional preference / surface used to live behind this gear icon
 * and overlapped confusingly with Profile, Studio, and Account. After the
 * IA cleanup:
 *   - Profile = your data + direct links to Insights/Wrapped/Account/Reminders
 *   - Studio  = appearance (theme/dark mode/dashboard style)
 *   - Settings (this) = About + Share + Rate + What's new (small, low-traffic)
 *   - Account (still reachable from Profile) = sign-out / wipe / export
 *
 * The gear icon on Profile still opens this so users have a place to
 * find About, Share, and Rate.
 */
export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette, theme } = usePalette();
  const c = palette[theme];

  return (
    <LinearGradient colors={c.background} style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 30 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <PressableScale onPress={() => router.back()} style={[styles.backBtn, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Ionicons name="chevron-back" size={22} color={c.textPrimary} />
          </PressableScale>
          <Text style={[styles.headerTitle, { color: c.textPrimary }]}>Settings</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Studio promo */}
        <EntranceView delay={40}>
          <PressableScale
            onPress={() => router.push('/(tabs)/studio')}
            style={[styles.studioPromo, { backgroundColor: palette.primary + '14', borderColor: palette.primary + '40' }]}
          >
            <View style={[styles.studioPromoIcon, { backgroundColor: palette.primary + '22' }]}>
              <Ionicons name="color-palette" size={22} color={palette.primary} />
            </View>
            <View style={{ flex: 1, marginLeft: 14 }}>
              <Text style={[styles.studioPromoTitle, { color: palette.primary }]}>Studio</Text>
              <Text style={[styles.studioPromoSub, { color: c.textSecondary }]}>
                Theme, dark mode, dashboard style — all live in the Studio tab.
              </Text>
            </View>
            <Ionicons name="arrow-forward" size={18} color={palette.primary} />
          </PressableScale>
        </EntranceView>

        {/* ───── SUPPORT NUTRINO ───── */}
        <EntranceView delay={80}>
          <Text style={[styles.sectionLabel, { color: c.textSecondary, marginTop: 24 }]}>SUPPORT NUTRINO</Text>
          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, padding: 0 }]}>
            <Row
              icon="share-social-outline"
              label="Share with friends"
              sub="Send Nutrino to someone who'd love it"
              c={c} palette={palette}
              onPress={() => shareApp()}
              accent="#10b981"
            />
            <View style={[styles.divider, { backgroundColor: c.border }]} />
            <Row
              icon="star-outline"
              label="Rate the app"
              sub="If you're enjoying it, a 5-star review helps a ton"
              c={c} palette={palette}
              onPress={async () => {
                await markRatePromptShown('rated');
                openStoreReview();
              }}
              accent="#f59e0b"
            />
          </View>
        </EntranceView>

        {/* ───── ABOUT ───── */}
        <EntranceView delay={120}>
          <Text style={[styles.sectionLabel, { color: c.textSecondary, marginTop: 24 }]}>ABOUT</Text>
          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            <View style={styles.aboutRow}>
              <Ionicons name="information-circle-outline" size={18} color={palette.primary} style={{ marginRight: 12 }} />
              <Text style={[styles.rowLabel, { color: c.textPrimary, flex: 1 }]}>Version</Text>
              <Text style={[styles.rowValue, { color: c.textSecondary }]}>v{APP_VERSION}</Text>
            </View>
          </View>
          <Text style={[styles.footHint, { color: c.textMuted }]}>
            Track what you eat. Hit your goals. Made with care.
          </Text>
        </EntranceView>
      </ScrollView>
    </LinearGradient>
  );
}

const Row = ({ icon, label, sub, c, palette, onPress, accent }: any) => (
  <TouchableOpacity onPress={onPress} activeOpacity={0.65} style={styles.rowFull} hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}>
    <View style={[styles.rowIconWrap, { backgroundColor: (accent || palette.primary) + '22' }]}>
      <Ionicons name={icon} size={18} color={accent || palette.primary} />
    </View>
    <View style={{ flex: 1, marginLeft: 12 }}>
      <Text style={[styles.rowLabel, { color: c.textPrimary, fontWeight: '800' }]}>{label}</Text>
      {sub && <Text style={[styles.rowSub, { color: c.textSecondary }]}>{sub}</Text>}
    </View>
    <Ionicons name="chevron-forward" size={18} color={c.textSecondary} />
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  scroll: { padding: 20 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  backBtn: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
  headerTitle: { fontSize: 22, fontWeight: '900', letterSpacing: -0.5 },

  sectionLabel: { fontSize: 11, fontWeight: '900', letterSpacing: 1.5, marginBottom: 10, paddingHorizontal: 4 },

  card: { borderRadius: 18, padding: 16, borderWidth: 1 },
  rowLabel: { fontSize: 14, fontWeight: '700' },
  rowSub: { fontSize: 11, fontWeight: '500', marginTop: 2 },
  rowValue: { fontSize: 13, fontWeight: '700' },
  rowFull: { flexDirection: 'row', alignItems: 'center', padding: 16 },
  rowIconWrap: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 16 },

  aboutRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },

  studioPromo: {
    flexDirection: 'row', alignItems: 'center',
    padding: 14, borderRadius: 16, borderWidth: 1, marginBottom: 6,
  },
  studioPromoIcon: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  studioPromoTitle: { fontSize: 15, fontWeight: '900', letterSpacing: -0.2 },
  studioPromoSub: { fontSize: 11, fontWeight: '500', marginTop: 2, lineHeight: 15 },

  footHint: { fontSize: 11, fontWeight: '500', textAlign: 'center', marginTop: 20, fontStyle: 'italic' },
});
