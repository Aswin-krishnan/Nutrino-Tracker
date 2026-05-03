import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { AnimatedRing } from './AnimatedRing';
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
  /** Display name (e.g. user's first name). Optional. */
  name?: string;
}

/**
 * Apple-Watch style hero. Three concentric segmented progress rings show
 * the day's macro distribution:
 *   • Outer (teal)   → protein
 *   • Middle (blue)  → carbs
 *   • Inner (amber)  → fat
 *
 * The CENTER reads the headline number — total calories consumed today —
 * with the target underneath. This puts the most important number front and
 * center; macro context is in the rings around it.
 */
export const RingsHero: React.FC<Props> = ({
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

  const proteinPct = proteinTarget > 0 ? proteinConsumed / proteinTarget : 0;
  const carbsPct = carbsTarget > 0 ? carbsConsumed / carbsTarget : 0;
  const fatPct = fatTarget > 0 ? fatConsumed / fatTarget : 0;

  const remaining = Math.max(0, Math.round(kcalTarget - kcalConsumed));
  const over = kcalConsumed > kcalTarget;
  const kcalPct = kcalTarget > 0 ? Math.round((kcalConsumed / kcalTarget) * 100) : 0;

  // Track tint — slightly visible against surface
  const trackBg = isDark ? '#1e293b' : '#e2e8f0';

  // Macro colors. Outer ring gets the protein color (most important macro
  // visually) while the palette's primary stays as a brand accent below.
  const proteinColor = '#14b8a6';   // teal (outer)
  const carbsColor = palette.primary; // brand blue (middle)
  const fatColor = '#f59e0b';        // amber (inner)

  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      {/* Eyebrow */}
      <Text style={[styles.eyebrow, { color: palette.primary }]}>TODAY</Text>
      <Text style={[styles.title, { color: c.textPrimary }]}>
        {name ? `${name}'s rings` : 'Your rings'}
      </Text>

      {/* Ring stack */}
      <View style={styles.ringStack}>
        {/* Outer: protein */}
        <View style={styles.ringSlot}>
          <AnimatedRing
            progress={Math.min(1, proteinPct)}
            size={240}
            stroke={16}
            color={proteinColor}
            trackColor={trackBg}
          />
        </View>
        {/* Middle: carbs */}
        <View style={[styles.ringSlot, { width: 240, height: 240 }]}>
          <View style={{ position: 'absolute', left: 32, top: 32 }}>
            <AnimatedRing
              progress={Math.min(1, carbsPct)}
              size={176}
              stroke={14}
              color={carbsColor}
              trackColor={trackBg}
            />
          </View>
        </View>
        {/* Inner: fat */}
        <View style={[styles.ringSlot, { width: 240, height: 240 }]}>
          <View style={{ position: 'absolute', left: 64, top: 64 }}>
            <AnimatedRing
              progress={Math.min(1, fatPct)}
              size={112}
              stroke={12}
              color={fatColor}
              trackColor={trackBg}
            />
          </View>
        </View>

        {/* Center label — big calorie number, target underneath */}
        <View style={styles.centerLabel} pointerEvents="none">
          <AnimatedNumber
            value={Math.round(kcalConsumed)}
            style={[styles.centerNum, { color: over ? '#ef4444' : c.textPrimary }]}
          />
          <Text style={[styles.centerUnit, { color: c.textSecondary }]}>kcal</Text>
          <View style={[styles.centerDivider, { backgroundColor: c.border }]} />
          <Text style={[styles.centerSub, { color: c.textSecondary }]}>
            {over ? `+${Math.abs(remaining - kcalTarget)} over goal` : `${remaining} to go`}
          </Text>
          <Text style={[styles.centerTarget, { color: c.textMuted }]}>
            of {kcalTarget.toLocaleString()} · {kcalPct}%
          </Text>
        </View>
      </View>

      {/* Macro chips beneath the rings */}
      <View style={styles.chipsRow}>
        <Chip
          label="Protein"
          value={`${Math.round(proteinConsumed)}g`}
          target={`${Math.round(proteinTarget)}g`}
          pct={Math.round(proteinPct * 100)}
          color={proteinColor}
          surface={c.surfaceMuted}
          border={c.border}
          textPrimary={c.textPrimary}
          textSecondary={c.textSecondary}
        />
        <Chip
          label="Carbs"
          value={`${Math.round(carbsConsumed)}g`}
          target={`${Math.round(carbsTarget)}g`}
          pct={Math.round(carbsPct * 100)}
          color={carbsColor}
          surface={c.surfaceMuted}
          border={c.border}
          textPrimary={c.textPrimary}
          textSecondary={c.textSecondary}
        />
        <Chip
          label="Fat"
          value={`${Math.round(fatConsumed)}g`}
          target={`${Math.round(fatTarget)}g`}
          pct={Math.round(fatPct * 100)}
          color={fatColor}
          surface={c.surfaceMuted}
          border={c.border}
          textPrimary={c.textPrimary}
          textSecondary={c.textSecondary}
        />
      </View>
    </View>
  );
};

const Chip = ({
  label, value, target, pct, color, surface, border, textPrimary, textSecondary,
}: {
  label: string; value: string; target: string; pct: number;
  color: string; surface: string; border: string;
  textPrimary: string; textSecondary: string;
}) => (
  <View style={[styles.chip, { backgroundColor: surface, borderColor: border }]}>
    <View style={[styles.chipDot, { backgroundColor: color }]} />
    <Text style={[styles.chipLabel, { color }]}>{label.toUpperCase()}</Text>
    <Text style={[styles.chipValue, { color: textPrimary }]}>{value}</Text>
    <Text style={[styles.chipTarget, { color: textSecondary }]}>{pct}% of {target}</Text>
  </View>
);

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 5,
  },
  eyebrow: { fontSize: 11, fontWeight: '900', letterSpacing: 1.5, alignSelf: 'flex-start' },
  title: { fontSize: 22, fontWeight: '900', letterSpacing: -0.5, alignSelf: 'flex-start', marginTop: 4, marginBottom: 18 },
  ringStack: {
    width: 240, height: 240,
    alignItems: 'center', justifyContent: 'center',
    position: 'relative',
  },
  ringSlot: {
    position: 'absolute',
    alignItems: 'center', justifyContent: 'center',
  },
  centerLabel: {
    position: 'absolute',
    width: 120, height: 120,
    alignItems: 'center', justifyContent: 'center',
  },
  centerNum: { fontSize: 38, fontWeight: '900', letterSpacing: -1.5, lineHeight: 42 },
  centerUnit: { fontSize: 11, fontWeight: '700', letterSpacing: 1, marginTop: -2 },
  centerDivider: { width: 36, height: 1, marginTop: 6, marginBottom: 6 },
  centerSub: { fontSize: 11, fontWeight: '700' },
  centerTarget: { fontSize: 9, fontWeight: '600', marginTop: 1 },
  chipsRow: {
    marginTop: 22,
    flexDirection: 'row',
    gap: 8,
    alignSelf: 'stretch',
  },
  chip: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
  },
  chipDot: { width: 6, height: 6, borderRadius: 3, marginBottom: 5 },
  chipLabel: { fontSize: 9, fontWeight: '900', letterSpacing: 0.8, marginBottom: 5 },
  chipValue: { fontSize: 16, fontWeight: '900', letterSpacing: -0.3 },
  chipTarget: { fontSize: 9, fontWeight: '600', marginTop: 2 },
});
