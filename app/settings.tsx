import React, { useContext } from 'react';
import { View, Text, StyleSheet, ScrollView, Switch, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, FontAwesome5 } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeContext, usePalette } from '../src/context/ThemeContext';
import { palettes, PaletteId } from '../src/theme/tokens';
import { PressableScale } from '../src/components/PressableScale';
import { EntranceView } from '../src/components/EntranceView';
import { APP_VERSION } from '../src/utils/version';

const PALETTE_LIST: PaletteId[] = ['tailwindBlue', 'mangoSunset', 'onyx', 'forestRun', 'indigoPulse'];

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme, toggleTheme, paletteId, setPaletteId, dashboardStyle, setDashboardStyle } = useContext(ThemeContext);
  const { palette } = usePalette();
  const c = palette[theme];
  const isDark = theme === 'dark';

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

        {/* ───── APPEARANCE ───── */}
        <EntranceView delay={40}>
          <Text style={[styles.sectionLabel, { color: c.textSecondary }]}>APPEARANCE</Text>
          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            <View style={styles.row}>
              <View style={styles.rowLeft}>
                <Ionicons name={isDark ? 'moon' : 'sunny'} size={18} color={palette.primary} style={{ marginRight: 12 }} />
                <Text style={[styles.rowLabel, { color: c.textPrimary }]}>Dark mode</Text>
              </View>
              <Switch
                value={isDark}
                onValueChange={toggleTheme}
                trackColor={{ false: '#cbd5e1', true: palette.primary }}
                thumbColor={'#fff'}
              />
            </View>
          </View>

          {/* Color palette picker */}
          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, marginTop: 12 }]}>
            <Text style={[styles.cardTitle, { color: c.textPrimary }]}>Color theme</Text>
            <Text style={[styles.cardSub, { color: c.textSecondary }]}>{palette.description}</Text>
            <View style={styles.themeRow}>
              {PALETTE_LIST.map(id => {
                const p = palettes[id];
                const active = paletteId === id;
                return (
                  <PressableScale
                    key={id}
                    onPress={() => setPaletteId(id)}
                    style={[
                      styles.themeCard,
                      {
                        borderColor: active ? p.primary : c.border,
                        backgroundColor: active ? (isDark ? 'rgba(255,255,255,0.04)' : '#f8fafc') : 'transparent',
                      },
                    ]}
                  >
                    <View style={styles.swatchRow}>
                      {p.swatch.map((color, i) => (
                        <View key={i} style={[styles.swatch, { backgroundColor: color, marginLeft: i === 0 ? 0 : -8, zIndex: 3 - i }]} />
                      ))}
                    </View>
                    <Text style={[styles.themeName, { color: active ? p.primary : c.textPrimary }]} numberOfLines={1}>{p.name}</Text>
                    {active && (
                      <View style={[styles.themeActiveBadge, { backgroundColor: p.primary }]}>
                        <FontAwesome5 name="check" size={8} color="#fff" />
                      </View>
                    )}
                  </PressableScale>
                );
              })}
            </View>
          </View>

          {/* Dashboard style picker */}
          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, marginTop: 12 }]}>
            <Text style={[styles.cardTitle, { color: c.textPrimary }]}>Dashboard style</Text>
            <Text style={[styles.cardSub, { color: c.textSecondary }]}>How your daily progress is shown.</Text>
            <View style={styles.styleRow}>
              <PressableScale
                onPress={() => setDashboardStyle('classic')}
                style={[
                  styles.styleCard,
                  {
                    borderColor: dashboardStyle === 'classic' ? palette.primary : c.border,
                    backgroundColor: dashboardStyle === 'classic' ? palette.primary + '10' : 'transparent',
                  },
                ]}
              >
                {/* Classic preview */}
                <View style={styles.stylePreview}>
                  <View style={[styles.stylePreviewBar, { width: '70%', backgroundColor: palette.primary }]} />
                  <View style={[styles.stylePreviewBar, { width: '40%', backgroundColor: '#14b8a6', marginTop: 6 }]} />
                  <View style={[styles.stylePreviewBar, { width: '60%', backgroundColor: '#f59e0b', marginTop: 6 }]} />
                </View>
                <Text style={[styles.styleName, { color: dashboardStyle === 'classic' ? palette.primary : c.textPrimary }]}>Classic</Text>
                <Text style={[styles.styleSub, { color: c.textSecondary }]}>Bars + chips</Text>
                {dashboardStyle === 'classic' && (
                  <View style={[styles.themeActiveBadge, { backgroundColor: palette.primary }]}>
                    <FontAwesome5 name="check" size={8} color="#fff" />
                  </View>
                )}
              </PressableScale>

              <PressableScale
                onPress={() => setDashboardStyle('rings')}
                style={[
                  styles.styleCard,
                  {
                    borderColor: dashboardStyle === 'rings' ? palette.primary : c.border,
                    backgroundColor: dashboardStyle === 'rings' ? palette.primary + '10' : 'transparent',
                  },
                ]}
              >
                {/* Rings preview — three concentric circles */}
                <View style={styles.stylePreview}>
                  <View style={styles.previewRingWrap}>
                    <View style={[styles.previewRing, { width: 50, height: 50, borderColor: palette.primary }]} />
                    <View style={[styles.previewRing, { width: 36, height: 36, top: 7, left: 7, borderColor: '#14b8a6' }]} />
                    <View style={[styles.previewRing, { width: 22, height: 22, top: 14, left: 14, borderColor: '#f59e0b' }]} />
                  </View>
                </View>
                <Text style={[styles.styleName, { color: dashboardStyle === 'rings' ? palette.primary : c.textPrimary }]}>Rings</Text>
                <Text style={[styles.styleSub, { color: c.textSecondary }]}>Animated rings</Text>
                {dashboardStyle === 'rings' && (
                  <View style={[styles.themeActiveBadge, { backgroundColor: palette.primary }]}>
                    <FontAwesome5 name="check" size={8} color="#fff" />
                  </View>
                )}
              </PressableScale>
            </View>
          </View>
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

  themeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  themeCard: { flexBasis: '31%', flexGrow: 1, padding: 10, borderRadius: 12, borderWidth: 1, alignItems: 'center', minHeight: 70 },
  swatchRow: { flexDirection: 'row', marginBottom: 6 },
  swatch: { width: 14, height: 14, borderRadius: 7 },
  themeName: { fontSize: 10, fontWeight: '800' },
  themeActiveBadge: {
    position: 'absolute', top: 4, right: 4,
    width: 14, height: 14, borderRadius: 7,
    justifyContent: 'center', alignItems: 'center',
  },

  styleRow: { flexDirection: 'row', gap: 10 },
  styleCard: {
    flex: 1, padding: 12, borderRadius: 12,
    borderWidth: 1, alignItems: 'center', minHeight: 110,
  },
  stylePreview: { height: 56, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  stylePreviewBar: { height: 6, borderRadius: 3 },
  previewRingWrap: { width: 50, height: 50, position: 'relative' },
  previewRing: { position: 'absolute', borderWidth: 4, borderRadius: 25 },
  styleName: { fontSize: 13, fontWeight: '900' },
  styleSub: { fontSize: 10, fontWeight: '500', marginTop: 2 },
});
