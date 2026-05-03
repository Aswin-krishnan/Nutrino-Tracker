import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { AnimatedRing } from './AnimatedRing';
import { usePalette } from '../context/ThemeContext';

interface Props {
  kcalConsumed: number;
  kcalTarget: number;
  proteinConsumed: number;
  proteinTarget: number;
  carbsConsumed: number;
  carbsTarget: number;
  /** Display name (e.g. user's first name). Optional. */
  name?: string;
}

/**
 * Apple-Watch style hero: three concentric segmented progress rings showing
 * kcal (outer, blue), protein (mid, teal) and carbs (inner, purple). The
 * center reads the kcal % to goal as a single big number.
 *
 * Designed to drop into the dashboard at the same vertical slot as the
 * legacy "calorie progress bar" hero.
 */
export const RingsHero: React.FC<Props> = ({
  kcalConsumed,
  kcalTarget,
  proteinConsumed,
  proteinTarget,
  carbsConsumed,
  carbsTarget,
  name,
}) => {
  const { palette, theme } = usePalette();
  const c = palette[theme];
  const isDark = theme === 'dark';

  const kcalPct = kcalTarget > 0 ? kcalConsumed / kcalTarget : 0;
  const proteinPct = proteinTarget > 0 ? proteinConsumed / proteinTarget : 0;
  const carbsPct = carbsTarget > 0 ? carbsConsumed / carbsTarget : 0;

  const kcalDisplay = Math.round(kcalPct * 100);
  const remaining = Math.max(0, Math.round(kcalTarget - kcalConsumed));
  const over = kcalConsumed > kcalTarget;

  // Track tint — slightly visible against surface, derived from palette.primary
  const trackOuter = isDark ? '#1e293b' : '#e2e8f0';
  const trackMid = isDark ? '#1e293b' : '#e2e8f0';
  const trackInner = isDark ? '#1e293b' : '#e2e8f0';

  // Ring colors map to the macros they represent
  const kcalColor = palette.primary;
  const proteinColor = '#14b8a6';
  const carbsColor = '#a855f7';

  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      {/* Eyebrow */}
      <Text style={[styles.eyebrow, { color: palette.primary }]}>TODAY</Text>
      <Text style={[styles.title, { color: c.textPrimary }]}>
        {name ? `${name}'s rings` : 'Your rings'}
      </Text>

      {/* Ring stack */}
      <View style={styles.ringStack}>
        {/* Outer: calories */}
        <View style={styles.ringSlot}>
          <AnimatedRing
            progress={Math.min(1, kcalPct)}
            size={220}
            stroke={14}
            color={kcalColor}
            trackColor={trackOuter}
          />
        </View>
        {/* Mid: protein */}
        <View style={[styles.ringSlot, { width: 220, height: 220 }]}>
          <View style={{ position: 'absolute', left: 28, top: 28 }}>
            <AnimatedRing
              progress={Math.min(1, proteinPct)}
              size={164}
              stroke={12}
              color={proteinColor}
              trackColor={trackMid}
            />
          </View>
        </View>
        {/* Inner: carbs */}
        <View style={[styles.ringSlot, { width: 220, height: 220 }]}>
          <View style={{ position: 'absolute', left: 56, top: 56 }}>
            <AnimatedRing
              progress={Math.min(1, carbsPct)}
              size={108}
              stroke={10}
              color={carbsColor}
              trackColor={trackInner}
            />
          </View>
        </View>

        {/* Center label */}
        <View style={styles.centerLabel} pointerEvents="none">
          <Text style={[styles.centerNum, { color: over ? '#ef4444' : c.textPrimary }]}>
            {kcalDisplay}%
          </Text>
          <Text style={[styles.centerSub, { color: c.textSecondary }]}>
            {over ? `+${Math.abs(remaining - kcalTarget)} over` : `${remaining} kcal left`}
          </Text>
        </View>
      </View>

      {/* Macro chips beneath the rings */}
      <View style={styles.chipsRow}>
        <Chip
          label="Calories"
          value={`${Math.round(kcalConsumed)}`}
          target={`${Math.round(kcalTarget)}`}
          color={kcalColor}
          surface={c.surfaceMuted}
          border={c.border}
          textPrimary={c.textPrimary}
          textSecondary={c.textSecondary}
        />
        <Chip
          label="Protein"
          value={`${Math.round(proteinConsumed)}g`}
          target={`${Math.round(proteinTarget)}g`}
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
          color={carbsColor}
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
  label, value, target, color, surface, border, textPrimary, textSecondary,
}: {
  label: string; value: string; target: string;
  color: string; surface: string; border: string;
  textPrimary: string; textSecondary: string;
}) => (
  <View style={[styles.chip, { backgroundColor: surface, borderColor: border }]}>
    <View style={[styles.chipDot, { backgroundColor: color }]} />
    <Text style={[styles.chipLabel, { color: color }]}>{label.toUpperCase()}</Text>
    <Text style={[styles.chipValue, { color: textPrimary }]}>{value}</Text>
    <Text style={[styles.chipTarget, { color: textSecondary }]}>/ {target}</Text>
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
    width: 220, height: 220,
    alignItems: 'center', justifyContent: 'center',
    position: 'relative',
  },
  ringSlot: {
    position: 'absolute',
    alignItems: 'center', justifyContent: 'center',
  },
  centerLabel: {
    position: 'absolute',
    width: 100, height: 100,
    alignItems: 'center', justifyContent: 'center',
  },
  centerNum: { fontSize: 32, fontWeight: '900', letterSpacing: -1 },
  centerSub: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  chipsRow: {
    marginTop: 22,
    flexDirection: 'row',
    gap: 8,
    alignSelf: 'stretch',
  },
  chip: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
  },
  chipDot: { width: 6, height: 6, borderRadius: 3, marginBottom: 4 },
  chipLabel: { fontSize: 9, fontWeight: '900', letterSpacing: 0.8, marginBottom: 4 },
  chipValue: { fontSize: 15, fontWeight: '900', letterSpacing: -0.2 },
  chipTarget: { fontSize: 10, fontWeight: '600', marginTop: 1 },
});
