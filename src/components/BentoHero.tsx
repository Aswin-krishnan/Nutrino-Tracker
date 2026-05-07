import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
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
 * Bento-grid hero — Apple-Fitness/iOS-bento style. The day's stats are
 * arranged as a tile collage: one big kcal tile up top with a soft gradient,
 * then a 3-up macro row below. Each tile has its own colored accent so the
 * eye can pick out any macro instantly.
 *
 * Reads the same data as Classic / Rings / Minimal — just a different
 * visual structure.
 */
export const BentoHero: React.FC<Props> = ({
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

  const proteinPct = Math.min(1, proteinTarget > 0 ? proteinConsumed / proteinTarget : 0);
  const carbsPct = Math.min(1, carbsTarget > 0 ? carbsConsumed / carbsTarget : 0);
  const fatPct = Math.min(1, fatTarget > 0 ? fatConsumed / fatTarget : 0);

  return (
    <View style={styles.grid}>
      {/* BIG KCAL TILE — full width */}
      <LinearGradient
        colors={over ? ['#ef4444', '#b91c1c'] : palette.heroGradient}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={[styles.kcalTile, { shadowColor: over ? '#ef4444' : palette.primary }]}
      >
        {/* Decorative orb */}
        <LinearGradient
          colors={['rgba(255,255,255,0.18)', 'rgba(255,255,255,0)']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={styles.kcalOrb}
          pointerEvents="none"
        />

        <View style={styles.kcalRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.kcalEyebrow}>{over ? 'OVER GOAL' : 'CALORIES TODAY'}</Text>
            <View style={styles.kcalNumRow}>
              <AnimatedNumber
                value={Math.round(kcalConsumed)}
                style={styles.kcalNum}
              />
              <Text style={styles.kcalUnit}>kcal</Text>
            </View>
            <Text style={styles.kcalSub}>
              {over ? `${kcalConsumed - kcalTarget} over your ${kcalTarget.toLocaleString()} goal` : `${remaining.toLocaleString()} to go · ${Math.round(pct * 100)}% of target`}
            </Text>
          </View>
          <View style={styles.kcalIconWrap}>
            <Ionicons name={over ? 'alert' : 'flame'} size={22} color="#fff" />
          </View>
        </View>

        {/* Mini progress bar */}
        <View style={styles.kcalTrack}>
          <View style={[styles.kcalFill, { width: `${pct * 100}%` }]} />
        </View>
      </LinearGradient>

      {/* MACRO ROW — colors derive from the palette's macro tokens so
          every theme renders a coherent triad rather than hardcoded
          teal/blue/amber. */}
      <View style={styles.macroRow}>
        <MacroTile label="Protein" value={proteinConsumed} target={proteinTarget} pct={proteinPct} color={palette.macroProtein[1]} surface={c.surface} border={c.border} textPrimary={c.textPrimary} textSecondary={c.textSecondary} isDark={isDark} />
        <MacroTile label="Carbs"   value={carbsConsumed}   target={carbsTarget}   pct={carbsPct}   color={palette.macroCarbs[1]}   surface={c.surface} border={c.border} textPrimary={c.textPrimary} textSecondary={c.textSecondary} isDark={isDark} />
        <MacroTile label="Fat"     value={fatConsumed}     target={fatTarget}     pct={fatPct}     color={palette.macroFats[1]}    surface={c.surface} border={c.border} textPrimary={c.textPrimary} textSecondary={c.textSecondary} isDark={isDark} />
      </View>
    </View>
  );
};

const MacroTile = ({
  label, value, target, pct, color, surface, border, textPrimary, textSecondary, isDark,
}: {
  label: string;
  value: number; target: number; pct: number;
  color: string;
  surface: string; border: string;
  textPrimary: string; textSecondary: string;
  isDark: boolean;
}) => (
  <View style={[macroStyles.tile, { backgroundColor: surface, borderColor: border }]}>
    {/* Top accent strip */}
    <View style={[macroStyles.accent, { backgroundColor: color }]} />
    <View style={macroStyles.tileInner}>
      <View style={macroStyles.labelRow}>
        <View style={[macroStyles.dot, { backgroundColor: color }]} />
        <Text style={[macroStyles.label, { color }]}>{label.toUpperCase()}</Text>
      </View>
      <Text style={[macroStyles.value, { color: textPrimary }]}>{Math.round(value)}<Text style={[macroStyles.valueUnit, { color: textSecondary }]}>g</Text></Text>
      <Text style={[macroStyles.target, { color: textSecondary }]}>of {Math.round(target)}g</Text>
      {/* mini progress dots */}
      <View style={[macroStyles.miniTrack, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#f1f5f9' }]}>
        <View style={[macroStyles.miniFill, { width: `${pct * 100}%`, backgroundColor: color }]} />
      </View>
      <Text style={[macroStyles.pct, { color }]}>{Math.round(pct * 100)}%</Text>
    </View>
  </View>
);

const styles = StyleSheet.create({
  grid: { gap: 10 },

  kcalTile: {
    borderRadius: 22,
    padding: 22,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.3,
    shadowRadius: 18,
    elevation: 8,
  },
  kcalOrb: {
    position: 'absolute',
    width: 220, height: 220, borderRadius: 110,
    right: -60, top: -60,
    opacity: 0.6,
  },
  kcalRow: { flexDirection: 'row', alignItems: 'flex-start' },
  kcalEyebrow: { color: 'rgba(255,255,255,0.85)', fontSize: 11, fontWeight: '900', letterSpacing: 1.5, marginBottom: 6 },
  kcalNumRow: { flexDirection: 'row', alignItems: 'flex-end' },
  kcalNum: { color: '#fff', fontSize: 48, fontWeight: '900', letterSpacing: -2, lineHeight: 50 },
  kcalUnit: { color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: '700', marginLeft: 8, marginBottom: 8 },
  kcalSub: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '600', marginTop: 4 },
  kcalIconWrap: {
    width: 44, height: 44, borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center', alignItems: 'center',
  },
  kcalTrack: {
    height: 5, borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.22)',
    marginTop: 14, overflow: 'hidden',
  },
  kcalFill: { height: '100%', backgroundColor: '#fff', borderRadius: 3 },

  macroRow: { flexDirection: 'row', gap: 10 },
});

const macroStyles = StyleSheet.create({
  tile: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  accent: { height: 3 },
  tileInner: { padding: 14 },
  labelRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  dot: { width: 5, height: 5, borderRadius: 2.5, marginRight: 5 },
  label: { fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
  value: { fontSize: 24, fontWeight: '900', letterSpacing: -0.6 },
  valueUnit: { fontSize: 11, fontWeight: '700', marginLeft: 1 },
  target: { fontSize: 10, fontWeight: '600', marginTop: 1 },
  miniTrack: { height: 3, borderRadius: 1.5, marginTop: 10, overflow: 'hidden' },
  miniFill: { height: '100%', borderRadius: 1.5 },
  pct: { fontSize: 10, fontWeight: '900', marginTop: 6, alignSelf: 'flex-end' },
});
