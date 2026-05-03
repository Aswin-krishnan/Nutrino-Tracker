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

        {/* Appearance moved to its own tab — tell users where to find it */}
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
                Theme, dark mode, dashboard style — all live in the Studio tab now.
              </Text>
            </View>
            <Ionicons name="arrow-forward" size={18} color={palette.primary} />
          </PressableScale>
        </EntranceView>

        {/* ───── DATA & ACCOUNT ───── */}
        <EntranceView delay={80}>
          <Text style={[styles.sectionLabel, { color: c.textSecondary, marginTop: 24 }]}>DATA & ACCOUNT</Text>
          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, padding: 0 }]}>
            <Row
              icon="cloud-upload-outline"
              label="Sync & account"
              sub="Manage cloud sync, sign in/out, wipe local"
              c={c}
              onPress={() => router.push('/account')}
              palette={palette}
            />
            <View style={[styles.divider, { backgroundColor: c.border }]} />
            <Row
              icon="bar-chart-outline"
              label="Insights"
              sub="30-day trends, top foods, heat map"
              c={c}
              onPress={() => router.push('/insights')}
              palette={palette}
            />
            <View style={[styles.divider, { backgroundColor: c.border }]} />
            <Row
              icon="ribbon-outline"
              label="Nutrino Wrapped"
              sub="Your year in food — shareable card"
              c={c}
              onPress={() => router.push('/wrapped')}
              palette={palette}
            />
          </View>
        </EntranceView>

        {/* ───── ABOUT ───── */}
        <EntranceView delay={120}>
          <Text style={[styles.sectionLabel, { color: c.textSecondary, marginTop: 24 }]}>ABOUT</Text>
          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            <View style={styles.row}>
              <View style={styles.rowLeft}>
                <Ionicons name="information-circle-outline" size={18} color={palette.primary} style={{ marginRight: 12 }} />
                <Text style={[styles.rowLabel, { color: c.textPrimary }]}>Version</Text>
              </View>
              <Text style={[styles.rowValue, { color: c.textSecondary }]}>v{APP_VERSION}</Text>
            </View>
          </View>
        </EntranceView>
      </ScrollView>
    </LinearGradient>
  );
}

const Row = ({
  icon, label, sub, c, palette, onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  sub?: string;
  c: any;
  palette: any;
  onPress: () => void;
}) => (
  <TouchableOpacity onPress={onPress} activeOpacity={0.65} style={styles.rowFull}>
    <View style={[styles.rowIconWrap, { backgroundColor: palette.primary + '20' }]}>
      <Ionicons name={icon} size={18} color={palette.primary} />
    </View>
    <View style={{ flex: 1, marginLeft: 12 }}>
      <Text style={[styles.rowLabel, { color: c.textPrimary }]}>{label}</Text>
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
  cardTitle: { fontSize: 14, fontWeight: '900' },
  cardSub: { fontSize: 11, fontWeight: '500', marginTop: 2, marginBottom: 12 },

  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
  rowLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  rowLabel: { fontSize: 14, fontWeight: '700' },
  rowSub: { fontSize: 11, fontWeight: '500', marginTop: 2 },
  rowValue: { fontSize: 13, fontWeight: '700' },
  rowFull: { flexDirection: 'row', alignItems: 'center', padding: 16 },
  rowIconWrap: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 16 },

  // "Studio" promo card pointing users to the dedicated tab
  studioPromo: {
    flexDirection: 'row', alignItems: 'center',
    padding: 14, borderRadius: 16, borderWidth: 1,
    marginBottom: 6,
  },
  studioPromoIcon: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  studioPromoTitle: { fontSize: 15, fontWeight: '900', letterSpacing: -0.2 },
  studioPromoSub: { fontSize: 11, fontWeight: '500', marginTop: 2, lineHeight: 15 },
});
