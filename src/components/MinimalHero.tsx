import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { AnimatedNumber } from './AnimatedNumber';
import { usePalette } from '../context/ThemeContext';

interface Props {
  kcalConsumed: number;
  kcalTarget: number;
  proteinConsumed: number;
  proteinTarget: number;
  carbsConsumed: number;
  carbsTarget: number;
  fatConsumed: number;
  fatTarget: number;
  name?: string;
}

/**
 * Ultra-clean Apple-Fitness-Plus / Headspace style hero. One huge kcal
 * number front and centre, a hairline progress strip beneath, and a
 * single-line macro summary. The card itself has very little chrome — the
 * typography does all the talking.
 *
 * Goes in the same dashboard slot as Classic and Rings.
 */
export const MinimalHero: React.FC<Props> = ({
  kcalConsumed,
  kcalTarget,
  proteinConsumed,
  proteinTarget,
  carbsConsumed,
  carbsTarget,
  fatConsumed,
  fatTarget,
  name,
}) => {
  const { palette, theme } = usePalette();
  const c = palette[theme];
  const isDark = theme === 'dark';

  const pct = kcalTarget > 0 ? Math.min(1, kcalConsumed / kcalTarget) : 0;
  const remaining = Math.max(0, Math.round(kcalTarget - kcalConsumed));
  const over = kcalConsumed > kcalTarget;

  const proteinPct = Math.round(proteinTarget > 0 ? (proteinConsumed / proteinTarget) * 100 : 0);
  const carbsPct = Math.round(carbsTarget > 0 ? (carbsConsumed / carbsTarget) * 100 : 0);
  const fatPct = Math.round(fatTarget > 0 ? (fatConsumed / fatTarget) * 100 : 0);

  return (
    <View style={[
      styles.card,
      {
        backgroundColor: c.surface,
        borderColor: c.border,
        shadowColor: palette.primary, // palette-tinted shadow for premium feel
      },
    ]}>
      {/* Eyebrow + small target hint */}
      <View style={styles.topRow}>
        <Text style={[styles.eyebrow, { color: palette.primary }]}>TODAY'S CALORIES</Text>
        <Text style={[styles.targetHint, { color: c.textMuted }]}>of {kcalTarget.toLocaleString()}</Text>
      </View>

      {/* Massive number */}
      <View style={styles.numberRow}>
        <AnimatedNumber
          value={Math.round(kcalConsumed)}
          style={[styles.bigNumber, { color: over ? '#ef4444' : c.textPrimary }]}
        />
        <Text style={[styles.unit, { color: c.textSecondary }]}>kcal</Text>
      </View>

      {/* Subline — remaining or over */}
      <Text style={[styles.subline, { color: over ? '#ef4444' : c.textSecondary }]}>
        {over ? `${kcalConsumed - kcalTarget} over goal` : `${remaining.toLocaleString()} to go · ${Math.round(pct * 100)}% of target`}
      </Text>

      {/* Hairline progress strip */}
      <View style={[styles.track, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#f1f5f9' }]}>
        <View style={[styles.fill, { width: `${pct * 100}%`, backgroundColor: over ? '#ef4444' : palette.primary }]} />
      </View>

      {/* Single-line macro summary — uses palette's macro tokens so each
          theme has its own coherent macro triad instead of hardcoded blue/teal/amber. */}
      <View style={styles.macroLine}>
        <MacroDot label="P" value={`${Math.round(proteinConsumed)}/${Math.round(proteinTarget)}g`} pct={proteinPct} color={palette.macroProtein[1]} textPrimary={c.textPrimary} textSecondary={c.textSecondary} />
        <View style={[styles.divider, { backgroundColor: c.border }]} />
        <MacroDot label="C" value={`${Math.round(carbsConsumed)}/${Math.round(carbsTarget)}g`}     pct={carbsPct}   color={palette.macroCarbs[1]}   textPrimary={c.textPrimary} textSecondary={c.textSecondary} />
        <View style={[styles.divider, { backgroundColor: c.border }]} />
        <MacroDot label="F" value={`${Math.round(fatConsumed)}/${Math.round(fatTarget)}g`}         pct={fatPct}     color={palette.macroFats[1]}    textPrimary={c.textPrimary} textSecondary={c.textSecondary} />
      </View>
    </View>
  );
};

const MacroDot = ({
  label, value, pct, color, textPrimary, textSecondary,
}: {
  label: string; value: string; pct: number;
  color: string; textPrimary: string; textSecondary: string;
}) => (
  <View style={styles.macroCol}>
    <View style={styles.macroLabelRow}>
      <View style={[styles.macroDot, { backgroundColor: color }]} />
      <Text style={[styles.macroLetter, { color }]}>{label}</Text>
    </View>
    <Text style={[styles.macroValue, { color: textPrimary }]} numberOfLines={1}>{value}</Text>
    <Text style={[styles.macroPct, { color: textSecondary }]}>{pct}%</Text>
  </View>
);

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    padding: 26,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.10,
    shadowRadius: 18,
    elevation: 4,
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 10 },
  eyebrow: { fontSize: 11, fontWeight: '900', letterSpacing: 1.5 },
  targetHint: { fontSize: 12, fontWeight: '600' },

  numberRow: { flexDirection: 'row', alignItems: 'flex-end' },
  bigNumber: { fontSize: 64, fontWeight: '900', letterSpacing: -3, lineHeight: 68 },
  unit: { fontSize: 18, fontWeight: '800', marginLeft: 10, marginBottom: 12 },

  subline: { fontSize: 12, fontWeight: '700', marginTop: 4 },

  track: { height: 3, borderRadius: 1.5, marginTop: 18, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 1.5 },

  macroLine: { flexDirection: 'row', alignItems: 'center', marginTop: 22 },
  macroCol: { flex: 1, alignItems: 'center' },
  divider: { width: 1, height: 32, marginHorizontal: 4 },
  macroLabelRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  macroDot: { width: 5, height: 5, borderRadius: 2.5, marginRight: 4 },
  macroLetter: { fontSize: 9, fontWeight: '900', letterSpacing: 0.4 },
  macroValue: { fontSize: 12, fontWeight: '900', letterSpacing: -0.2 },
  macroPct: { fontSize: 10, fontWeight: '700', marginTop: 2 },
});
