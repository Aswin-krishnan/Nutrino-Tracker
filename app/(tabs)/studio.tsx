import React, { useContext } from 'react';
import { View, Text, StyleSheet, ScrollView, Switch } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, FontAwesome5 } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeContext, usePalette, GreetingStyle, Density, WeekStart, NumberFormat } from '../../src/context/ThemeContext';
import { palettes, PaletteId } from '../../src/theme/tokens';
import { PressableScale } from '../../src/components/PressableScale';
import { EntranceView } from '../../src/components/EntranceView';
import { useSwipeBetweenTabs } from '../../src/hooks/useSwipeBetweenTabs';
import { MeshGradientBackground } from '../../src/components/MeshGradientBackground';
import { timeOfDayTint } from '../../src/utils/timeOfDay';

const PALETTE_LIST: PaletteId[] = ['tailwindBlue', 'mangoSunset', 'onyx', 'forestRun', 'indigoPulse'];

/**
 * "Studio" tab — Nutrino's appearance & customization centre.
 *
 * One-stop home for everything visual: dark mode, color palette, dashboard
 * style, and (eventually) any future "make Nutrino feel like yours" knob.
 * Lives as a top-level tab so users can re-skin the app in two taps instead
 * of digging through Profile → Settings.
 */
export default function StudioScreen() {
  const insets = useSafeAreaInsets();
  const {
    theme, toggleTheme,
    paletteId, setPaletteId,
    dashboardStyle, setDashboardStyle,
    greetingStyle, setGreetingStyle,
    density, setDensity,
    weekStart, setWeekStart,
    numberFormat, setNumberFormat,
    showDailyQuote, setShowDailyQuote,
  } = useContext(ThemeContext);
  const { palette } = usePalette();
  const c = palette[theme];
  const isDark = theme === 'dark';
  const swipeHandlers = useSwipeBetweenTabs(4); // Studio is index 4

  // Mini-segment picker — shared with multiple new feature cards below.
  const Segments = <T extends string>({ value, options, onChange }: {
    value: T;
    options: { v: T; label: string; sub?: string }[];
    onChange: (v: T) => void;
  }) => (
    <View style={styles.segmentRow}>
      {options.map(o => {
        const active = value === o.v;
        return (
          <PressableScale
            key={o.v}
            onPress={() => onChange(o.v)}
            style={[
              styles.segment,
              {
                borderColor: active ? palette.primary : c.border,
                backgroundColor: active ? palette.primary + '14' : 'transparent',
              },
            ]}
          >
            <Text style={[styles.segmentLabel, { color: active ? palette.primary : c.textPrimary }]}>{o.label}</Text>
            {o.sub && <Text style={[styles.segmentSub, { color: c.textSecondary }]}>{o.sub}</Text>}
          </PressableScale>
        );
      })}
    </View>
  );

  const previewGreeting = (() => {
    const name = 'Aswin';
    switch (greetingStyle) {
      case 'formal': return `Good evening, ${name}.`;
      case 'casual': return `Hey ${name} 👋`;
      case 'hype':   return `Let's GO ${name}! 🔥`;
      default:       return `Hi ${name}`;
    }
  })();

  return (
    <LinearGradient colors={c.background} style={{ flex: 1 }} {...swipeHandlers}>
      <MeshGradientBackground />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: timeOfDayTint() }]} />
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <EntranceView>
          <View style={styles.headerBlock}>
            <View style={styles.headerTopRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.eyebrow, { color: palette.primary }]}>STUDIO</Text>
                <Text style={[styles.title, { color: c.textPrimary }]}>Make it yours</Text>
              </View>
              <View style={[styles.brushPill, { backgroundColor: palette.primary + '18', borderColor: palette.primary + '40' }]}>
                <Ionicons name="color-palette" size={14} color={palette.primary} style={{ marginRight: 6 }} />
                <Text style={[styles.brushPillText, { color: palette.primary }]}>{palette.name}</Text>
              </View>
            </View>
            <Text style={[styles.subtext, { color: c.textSecondary }]}>
              Tweak the look, switch the layout, pick a vibe. All changes save instantly.
            </Text>
          </View>
        </EntranceView>

        {/* Live preview card */}
        <EntranceView delay={50}>
          <LivePreview
            palette={palette}
            theme={theme}
            dashboardStyle={dashboardStyle}
          />
        </EntranceView>

        {/* ───────── MODE ───────── */}
        <Text style={[styles.sectionLabel, { color: c.textSecondary, marginTop: 22 }]}>MODE</Text>
        <EntranceView delay={80}>
          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            <View style={styles.row}>
              <View style={styles.rowLeft}>
                <View style={[styles.rowIconWrap, { backgroundColor: isDark ? 'rgba(99,102,241,0.18)' : '#e0e7ff' }]}>
                  <Ionicons name={isDark ? 'moon' : 'sunny'} size={18} color={isDark ? '#a5b4fc' : '#f59e0b'} />
                </View>
                <View style={{ marginLeft: 12 }}>
                  <Text style={[styles.rowLabel, { color: c.textPrimary }]}>{isDark ? 'Dark mode' : 'Light mode'}</Text>
                  <Text style={[styles.rowSub, { color: c.textSecondary }]}>
                    {isDark ? 'Easy on the eyes after sundown' : 'Bright and crisp for daytime'}
                  </Text>
                </View>
              </View>
              <Switch
                value={isDark}
                onValueChange={toggleTheme}
                trackColor={{ false: '#cbd5e1', true: palette.primary }}
                thumbColor={'#fff'}
              />
            </View>
          </View>
        </EntranceView>

        {/* ───────── COLOR PALETTE ───────── */}
        <Text style={[styles.sectionLabel, { color: c.textSecondary, marginTop: 22 }]}>COLOR THEME</Text>
        <EntranceView delay={120}>
          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Text style={[styles.cardTitle, { color: c.textPrimary }]}>{palette.name}</Text>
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
        </EntranceView>

        {/* ───────── DASHBOARD STYLE ───────── */}
        <Text style={[styles.sectionLabel, { color: c.textSecondary, marginTop: 22 }]}>DASHBOARD STYLE</Text>
        <EntranceView delay={160}>
          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Text style={[styles.cardTitle, { color: c.textPrimary }]}>How your day looks</Text>
            <Text style={[styles.cardSub, { color: c.textSecondary }]}>Same data, four flavours.</Text>

            {/* 2x2 grid of style options. */}
            <View style={styles.styleGrid}>
              {/* Classic */}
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

              {/* Rings */}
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
                <View style={styles.stylePreview}>
                  <View style={styles.previewRingWrap}>
                    <View style={[styles.previewRing, { width: 50, height: 50, borderColor: '#14b8a6' }]} />
                    <View style={[styles.previewRing, { width: 36, height: 36, top: 7, left: 7, borderColor: palette.primary }]} />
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

              {/* Minimal */}
              <PressableScale
                onPress={() => setDashboardStyle('minimal')}
                style={[
                  styles.styleCard,
                  {
                    borderColor: dashboardStyle === 'minimal' ? palette.primary : c.border,
                    backgroundColor: dashboardStyle === 'minimal' ? palette.primary + '10' : 'transparent',
                  },
                ]}
              >
                <View style={styles.stylePreview}>
                  <Text style={[styles.previewBigNum, { color: c.textPrimary }]}>1,847</Text>
                  <View style={[styles.previewHairline, { backgroundColor: palette.primary }]} />
                </View>
                <Text style={[styles.styleName, { color: dashboardStyle === 'minimal' ? palette.primary : c.textPrimary }]}>Minimal</Text>
                <Text style={[styles.styleSub, { color: c.textSecondary }]}>Just the number</Text>
                {dashboardStyle === 'minimal' && (
                  <View style={[styles.themeActiveBadge, { backgroundColor: palette.primary }]}>
                    <FontAwesome5 name="check" size={8} color="#fff" />
                  </View>
                )}
              </PressableScale>

              {/* Bento */}
              <PressableScale
                onPress={() => setDashboardStyle('bento')}
                style={[
                  styles.styleCard,
                  {
                    borderColor: dashboardStyle === 'bento' ? palette.primary : c.border,
                    backgroundColor: dashboardStyle === 'bento' ? palette.primary + '10' : 'transparent',
                  },
                ]}
              >
                <View style={styles.stylePreview}>
                  <View style={styles.previewBentoGrid}>
                    <View style={[styles.previewBentoBig, { backgroundColor: palette.primary }]} />
                    <View style={styles.previewBentoSmallRow}>
                      <View style={[styles.previewBentoSmall, { backgroundColor: '#14b8a6' }]} />
                      <View style={[styles.previewBentoSmall, { backgroundColor: palette.primary + '88' }]} />
                      <View style={[styles.previewBentoSmall, { backgroundColor: '#f59e0b' }]} />
                    </View>
                  </View>
                </View>
                <Text style={[styles.styleName, { color: dashboardStyle === 'bento' ? palette.primary : c.textPrimary }]}>Bento</Text>
                <Text style={[styles.styleSub, { color: c.textSecondary }]}>Stat tiles</Text>
                {dashboardStyle === 'bento' && (
                  <View style={[styles.themeActiveBadge, { backgroundColor: palette.primary }]}>
                    <FontAwesome5 name="check" size={8} color="#fff" />
                  </View>
                )}
              </PressableScale>
            </View>
          </View>
        </EntranceView>

        {/* ───────── GREETING STYLE ───────── */}
        <Text style={[styles.sectionLabel, { color: c.textSecondary, marginTop: 22 }]}>GREETING</Text>
        <EntranceView delay={200}>
          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Text style={[styles.cardTitle, { color: c.textPrimary }]}>How Nutrino says hi</Text>
            <Text style={[styles.cardSub, { color: c.textSecondary }]}>Pick the vibe of your dashboard greeting.</Text>

            {/* Live preview */}
            <View style={[styles.greetingPreview, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}>
              <Text style={[styles.greetingPreviewLabel, { color: c.textMuted }]}>PREVIEW</Text>
              <Text style={[styles.greetingPreviewText, { color: c.textPrimary }]} numberOfLines={1}>
                {previewGreeting}
              </Text>
            </View>

            <Segments<GreetingStyle>
              value={greetingStyle}
              onChange={setGreetingStyle}
              options={[
                { v: 'classic', label: 'Classic', sub: 'Hi Aswin' },
                { v: 'formal',  label: 'Formal',  sub: 'Good evening' },
                { v: 'casual',  label: 'Casual',  sub: 'Hey 👋' },
                { v: 'hype',    label: 'Hype',    sub: "Let's GO 🔥" },
              ]}
            />
          </View>
        </EntranceView>

        {/* ───────── LAYOUT ───────── */}
        <Text style={[styles.sectionLabel, { color: c.textSecondary, marginTop: 22 }]}>LAYOUT</Text>
        <EntranceView delay={240}>
          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Text style={[styles.cardTitle, { color: c.textPrimary }]}>Density</Text>
            <Text style={[styles.cardSub, { color: c.textSecondary }]}>How much breathing room cards have.</Text>
            <Segments<Density>
              value={density}
              onChange={setDensity}
              options={[
                { v: 'comfy',   label: 'Comfy',   sub: 'Spacious' },
                { v: 'compact', label: 'Compact', sub: 'See more at once' },
              ]}
            />
          </View>

          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, marginTop: 12 }]}>
            <Text style={[styles.cardTitle, { color: c.textPrimary }]}>Week starts on</Text>
            <Text style={[styles.cardSub, { color: c.textSecondary }]}>The 7-day chart's first column.</Text>
            <Segments<WeekStart>
              value={weekStart}
              onChange={setWeekStart}
              options={[
                { v: 'sun', label: 'Sunday' },
                { v: 'mon', label: 'Monday' },
              ]}
            />
          </View>

          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, marginTop: 12 }]}>
            <Text style={[styles.cardTitle, { color: c.textPrimary }]}>Number style</Text>
            <Text style={[styles.cardSub, { color: c.textSecondary }]}>How big numbers display.</Text>
            <Segments<NumberFormat>
              value={numberFormat}
              onChange={setNumberFormat}
              options={[
                { v: 'full',    label: 'Full',    sub: '1,847' },
                { v: 'compact', label: 'Compact', sub: '1.8k' },
              ]}
            />
          </View>
        </EntranceView>

        {/* ───────── EXTRAS ───────── */}
        <Text style={[styles.sectionLabel, { color: c.textSecondary, marginTop: 22 }]}>EXTRAS</Text>
        <EntranceView delay={280}>
          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            <View style={styles.row}>
              <View style={styles.rowLeft}>
                <View style={[styles.rowIconWrap, { backgroundColor: '#a855f720' }]}>
                  <FontAwesome5 name="quote-left" size={14} color="#a855f7" />
                </View>
                <View style={{ marginLeft: 12, flex: 1 }}>
                  <Text style={[styles.rowLabel, { color: c.textPrimary }]}>Quote of the day</Text>
                  <Text style={[styles.rowSub, { color: c.textSecondary }]}>A motivational line on your dashboard.</Text>
                </View>
              </View>
              <Switch
                value={showDailyQuote}
                onValueChange={setShowDailyQuote}
                trackColor={{ false: '#cbd5e1', true: '#a855f7' }}
                thumbColor={'#fff'}
              />
            </View>
          </View>
        </EntranceView>

        {/* ───────── COMING SOON ───────── */}
        <Text style={[styles.sectionLabel, { color: c.textSecondary, marginTop: 22 }]}>COMING SOON</Text>
        <EntranceView delay={320}>
          <View style={styles.comingSoonGrid}>
            <ComingSoonCard icon="image" label="App icons" sub="Multiple icon variants" c={c} />
            <ComingSoonCard icon="text-fields" label="Fonts" sub="Inter · Mono · Serif" c={c} useMaterial />
            <ComingSoonCard icon="musical-notes" label="Sound packs" sub="Subtle UI sounds" c={c} />
            <ComingSoonCard icon="contrast" label="High contrast" sub="Accessibility mode" c={c} />
          </View>
        </EntranceView>

        {/* Footer hint */}
        <Text style={[styles.footHint, { color: c.textMuted }]}>
          More personalization is in the lab. Got an idea? Tap a thumbs-down on any chat reply to send feedback.
        </Text>
      </ScrollView>
    </LinearGradient>
  );
}

// Coming-soon teaser card for features that will be built later.
const ComingSoonCard = ({ icon, label, sub, c, useMaterial = false }: any) => (
  <View style={[styles.comingCard, { backgroundColor: c.surface, borderColor: c.border }]}>
    <View style={[styles.comingIconWrap, { backgroundColor: c.surfaceMuted }]}>
      <Ionicons name={icon} size={18} color={c.textSecondary} />
    </View>
    <Text style={[styles.comingLabel, { color: c.textPrimary }]}>{label}</Text>
    <Text style={[styles.comingSub, { color: c.textSecondary }]}>{sub}</Text>
    <View style={[styles.comingBadge, { borderColor: c.border }]}>
      <Text style={[styles.comingBadgeText, { color: c.textMuted }]}>SOON</Text>
    </View>
  </View>
);

// Live preview at the top — a mini "phone screen" showing what the dashboard
// hero looks like with the current settings. Updates instantly as the user
// flips switches below.
const LivePreview = ({ palette, theme, dashboardStyle }: any) => {
  const c = palette[theme];
  const isDark = theme === 'dark';
  return (
    <View style={[previewStyles.frame, { backgroundColor: c.surface, borderColor: c.border }]}>
      {/* Eyebrow */}
      <Text style={[previewStyles.label, { color: c.textSecondary }]}>LIVE PREVIEW</Text>
      <View style={[previewStyles.screen, { backgroundColor: c.background[0] }]}>
        {dashboardStyle === 'rings' ? (
          // Rings preview
          <View style={previewStyles.ringsWrap}>
            <View style={[previewStyles.ringOuter, { borderColor: palette.primary }]} />
            <View style={[previewStyles.ringMid, { borderColor: '#14b8a6' }]} />
            <View style={[previewStyles.ringInner, { borderColor: '#a855f7' }]} />
            <Text style={[previewStyles.ringNum, { color: c.textPrimary }]}>84%</Text>
          </View>
        ) : (
          // Classic preview
          <View style={previewStyles.classicWrap}>
            <View style={[previewStyles.classicHero, { backgroundColor: palette.primary }]}>
              <Text style={previewStyles.classicHeroText}>1,847</Text>
              <Text style={previewStyles.classicHeroSub}>of 2,200 kcal</Text>
              <View style={previewStyles.classicProgressTrack}>
                <View style={[previewStyles.classicProgressFill, { width: '84%' }]} />
              </View>
            </View>
          </View>
        )}
      </View>
    </View>
  );
};

const previewStyles = StyleSheet.create({
  frame: { borderRadius: 18, padding: 14, borderWidth: 1, marginBottom: 8 },
  label: { fontSize: 9, fontWeight: '900', letterSpacing: 1.5, marginBottom: 8 },
  screen: { height: 130, borderRadius: 12, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },

  ringsWrap: { width: 100, height: 100, alignItems: 'center', justifyContent: 'center' },
  ringOuter: { position: 'absolute', width: 100, height: 100, borderRadius: 50, borderWidth: 6 },
  ringMid: { position: 'absolute', width: 76, height: 76, borderRadius: 38, borderWidth: 6 },
  ringInner: { position: 'absolute', width: 52, height: 52, borderRadius: 26, borderWidth: 6 },
  ringNum: { fontSize: 16, fontWeight: '900', letterSpacing: -0.5 },

  classicWrap: { width: '90%' },
  classicHero: { padding: 12, borderRadius: 12, alignItems: 'flex-start' },
  classicHeroText: { color: '#fff', fontSize: 22, fontWeight: '900', letterSpacing: -0.5 },
  classicHeroSub: { color: 'rgba(255,255,255,0.85)', fontSize: 10, fontWeight: '600', marginTop: 2 },
  classicProgressTrack: {
    height: 6, width: '100%', backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: 3, marginTop: 10, overflow: 'hidden',
  },
  classicProgressFill: { height: '100%', backgroundColor: '#fff', borderRadius: 3 },
});

const styles = StyleSheet.create({
  scroll: { padding: 20 },

  headerBlock: { marginTop: 8, marginBottom: 16 },
  headerTopRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  eyebrow: { fontSize: 11, fontWeight: '900', letterSpacing: 1.5, marginBottom: 6 },
  title: { fontSize: 32, fontWeight: '900', letterSpacing: -0.8 },
  subtext: { fontSize: 14, marginTop: 8, lineHeight: 20, fontWeight: '500' },
  brushPill: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: 100, borderWidth: 1, marginTop: 6,
  },
  brushPillText: { fontSize: 11, fontWeight: '900', letterSpacing: 0.3 },

  sectionLabel: { fontSize: 11, fontWeight: '900', letterSpacing: 1.5, marginBottom: 10, paddingHorizontal: 4 },

  card: {
    borderRadius: 18, padding: 16, borderWidth: 1,
    shadowColor: '#000', shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06, shadowRadius: 10, elevation: 2,
  },
  cardTitle: { fontSize: 14, fontWeight: '900', letterSpacing: -0.2 },
  cardSub: { fontSize: 11, fontWeight: '500', marginTop: 2, marginBottom: 12 },

  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  rowIconWrap: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  rowLabel: { fontSize: 14, fontWeight: '800' },
  rowSub: { fontSize: 11, fontWeight: '500', marginTop: 2 },

  themeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  themeCard: {
    flexBasis: '31%', flexGrow: 1, padding: 12,
    borderRadius: 12, borderWidth: 1, alignItems: 'center', minHeight: 76,
  },
  swatchRow: { flexDirection: 'row', marginBottom: 6 },
  swatch: { width: 14, height: 14, borderRadius: 7 },
  themeName: { fontSize: 10, fontWeight: '800' },
  themeActiveBadge: {
    position: 'absolute', top: 4, right: 4,
    width: 14, height: 14, borderRadius: 7,
    justifyContent: 'center', alignItems: 'center',
  },

  styleRow: { flexDirection: 'row', gap: 10 },
  styleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  styleCard: {
    flexBasis: '47%', flexGrow: 1,
    padding: 12, borderRadius: 12,
    borderWidth: 1, alignItems: 'center', minHeight: 120,
  },
  stylePreview: { height: 56, width: 70, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  stylePreviewBar: { height: 6, borderRadius: 3, alignSelf: 'flex-start' },
  previewRingWrap: { width: 50, height: 50, position: 'relative' },
  previewRing: { position: 'absolute', borderWidth: 4, borderRadius: 25 },
  styleName: { fontSize: 13, fontWeight: '900' },
  styleSub: { fontSize: 10, fontWeight: '500', marginTop: 2 },
  // Minimal preview — big number, hairline below
  previewBigNum: { fontSize: 18, fontWeight: '900', letterSpacing: -0.6 },
  previewHairline: { width: 50, height: 2, borderRadius: 1, marginTop: 4 },
  // Bento preview — gradient big tile + 3 small tiles
  previewBentoGrid: { width: 60, gap: 4 },
  previewBentoBig: { height: 22, borderRadius: 4 },
  previewBentoSmallRow: { flexDirection: 'row', gap: 3 },
  previewBentoSmall: { flex: 1, height: 16, borderRadius: 3 },

  footHint: {
    fontSize: 11, fontWeight: '600', textAlign: 'center',
    marginTop: 28, marginBottom: 30, fontStyle: 'italic',
    paddingHorizontal: 30, lineHeight: 16,
  },

  // Segmented multi-option picker (greeting style, density, etc.)
  segmentRow: { flexDirection: 'row', gap: 8 },
  segment: {
    flex: 1, paddingVertical: 10, paddingHorizontal: 8,
    borderRadius: 12, borderWidth: 1, alignItems: 'center', minHeight: 52,
  },
  segmentLabel: { fontSize: 13, fontWeight: '900', letterSpacing: -0.2 },
  segmentSub: { fontSize: 10, fontWeight: '500', marginTop: 2 },

  // Greeting preview block
  greetingPreview: {
    padding: 14, borderRadius: 12, borderWidth: 1, marginBottom: 14,
  },
  greetingPreviewLabel: { fontSize: 9, fontWeight: '900', letterSpacing: 1.2, marginBottom: 4 },
  greetingPreviewText: { fontSize: 18, fontWeight: '900', letterSpacing: -0.3 },

  // Coming-soon grid
  comingSoonGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  comingCard: {
    flexBasis: '47%', flexGrow: 1,
    padding: 14, borderRadius: 14, borderWidth: 1,
    minHeight: 110, position: 'relative',
  },
  comingIconWrap: { width: 32, height: 32, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  comingLabel: { fontSize: 13, fontWeight: '900' },
  comingSub: { fontSize: 11, fontWeight: '500', marginTop: 2 },
  comingBadge: {
    position: 'absolute', top: 10, right: 10,
    paddingHorizontal: 6, paddingVertical: 2,
    borderRadius: 4, borderWidth: 1,
  },
  comingBadgeText: { fontSize: 8, fontWeight: '900', letterSpacing: 0.8 },
});
