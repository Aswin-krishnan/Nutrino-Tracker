import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, FontAwesome5 } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDailyLog, getProfile, getWeightHistory } from '../src/utils/storage';
import { getRecentDateStrings } from '../src/utils/date';
import { DailyLog, UserProfile, FoodItem, WeightEntry } from '../src/types';
import { usePalette } from '../src/context/ThemeContext';
import { PressableScale } from '../src/components/PressableScale';
import { HeatMapCalendar, HeatMapDay } from '../src/components/HeatMapCalendar';

/**
 * Read-only insights view. Pure local-cache reads — never touches Firestore,
 * so it opens fast and stays responsive even on a flaky network.
 */
export default function InsightsScreen() {
  const router = useRouter();
  const { palette, theme } = usePalette();
  const c = palette[theme];
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [logs, setLogs] = useState<(DailyLog | null)[]>([]);
  const [weights, setWeights] = useState<WeightEntry[]>([]);
  const [heatMapDays, setHeatMapDays] = useState<HeatMapDay[]>([]);

  useEffect(() => {
    // Guard against setting state after the user navigates away mid-load
    let alive = true;
    (async () => {
      try {
        const [prof, weightHist] = await Promise.all([
          getProfile(),
          getWeightHistory({ localOnly: true }),
        ]);
        if (!alive) return;
        setProfile(prof);
        setWeights(weightHist);
        const dates = getRecentDateStrings(30);
        const ls = await Promise.all(dates.map(d => getDailyLog(d)));
        if (!alive) return;
        setLogs(ls);

        // Heat map: pull a year of data (oldest first). Reuses local cache —
        // most of these will be null fast paths.
        const yearDates = getRecentDateStrings(365);
        const yearLogs = await Promise.all(yearDates.map(d => getDailyLog(d)));
        if (!alive) return;
        // getRecentDateStrings returns newest-first; reverse for chronological.
        const chrono = yearDates.map((d, i) => ({ date: d, kcal: yearLogs[i]?.totalCalories ?? 0 })).reverse();
        setHeatMapDays(chrono);
      } catch (e) {
        console.warn('Insights load failed:', e);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  // Stats derived from the 30-day window
  const target = profile?.targetCalories ?? 0;
  const lo = target * 0.85;
  const hi = target * 1.15;
  const loggedDays = logs.filter(l => l && l.foods.length > 0);
  const daysHit = loggedDays.filter(l => l && l.totalCalories >= lo && l.totalCalories <= hi).length;
  const totalKcal = loggedDays.reduce((a, l) => a + (l?.totalCalories ?? 0), 0);
  const totalProtein = loggedDays.reduce((a, l) => a + (l?.totalProtein ?? 0), 0);
  const avgKcal = loggedDays.length > 0 ? Math.round(totalKcal / loggedDays.length) : 0;
  const avgProtein = loggedDays.length > 0 ? Math.round(totalProtein / loggedDays.length) : 0;
  const hitRate = logs.length > 0 ? Math.round((daysHit / logs.length) * 100) : 0;

  // Top 5 foods by frequency
  const foodCounts = new Map<string, { name: string; count: number; totalKcal: number }>();
  loggedDays.forEach(l => {
    l?.foods.forEach((f: FoodItem) => {
      const key = f.name;
      const existing = foodCounts.get(key);
      if (existing) {
        existing.count += 1;
        existing.totalKcal += f.calories;
      } else {
        foodCounts.set(key, { name: key, count: 1, totalKcal: f.calories });
      }
    });
  });
  const topFoods = Array.from(foodCounts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  // Weight delta over the same window
  const weightsInWindow = weights.filter(w => {
    const d = new Date(w.date);
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 30);
    return d >= cutoff;
  });
  const weightDelta = weightsInWindow.length >= 2
    ? weightsInWindow[weightsInWindow.length - 1].weight - weightsInWindow[0].weight
    : 0;

  // 30-day kcal mini chart
  const kcalSeries = logs.map(l => l?.totalCalories ?? 0);
  const maxKcal = Math.max(target * 1.2, ...kcalSeries, 1);

  if (loading) {
    return (
      <LinearGradient colors={c.background} style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={palette.primary} />
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={c.background} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 }]}>
        {/* Header */}
        <View style={styles.headerRow}>
          <PressableScale onPress={() => router.back()} style={[styles.backBtn, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Ionicons name="chevron-back" size={22} color={c.textPrimary} />
          </PressableScale>
          <Text style={[styles.title, { color: c.textPrimary }]}>Insights</Text>
          <View style={{ width: 40 }} />
        </View>

        <Text style={[styles.subtitle, { color: c.textSecondary }]}>Past 30 days</Text>

        {/* Headline stats */}
        <View style={styles.statGrid}>
          <StatCard label="DAYS LOGGED"   value={loggedDays.length.toString()}      sub={`of ${logs.length}`} c={c} accent={palette.primary} />
          <StatCard label="HIT RATE"      value={`${hitRate}%`}                     sub={`${daysHit} on target`} c={c} accent={hitRate >= 70 ? '#10b981' : palette.primary} />
          <StatCard label="AVG CALORIES"  value={avgKcal.toString()}                sub={target > 0 ? `target ${target}` : 'no target'} c={c} accent={palette.primary} />
          <StatCard label="AVG PROTEIN"   value={`${avgProtein}g`}                  sub={profile ? `target ${profile.macroSplit.protein}g` : ''} c={c} accent={palette.primary} />
          {weightsInWindow.length >= 2 && (
            <StatCard
              label="WEIGHT CHANGE"
              value={`${weightDelta > 0 ? '+' : ''}${weightDelta.toFixed(1)} kg`}
              sub={`${weightsInWindow[0].weight.toFixed(1)} → ${weightsInWindow[weightsInWindow.length - 1].weight.toFixed(1)}`}
              c={c}
              accent={
                Math.abs(weightDelta) < 0.2 ? c.textSecondary
                : profile?.goal === 'cutting' ? (weightDelta < 0 ? '#10b981' : '#ef4444')
                : profile?.goal === 'bulking' ? (weightDelta > 0 ? '#10b981' : '#ef4444')
                : c.textSecondary
              }
            />
          )}
        </View>

        {/* Year heat map — drops in above the 30-day trend so the user gets
            a big-picture overview before zooming into the recent month. */}
        {heatMapDays.length > 0 && (
          <HeatMapCalendar days={heatMapDays} target={target} />
        )}

        {/* 30-day kcal chart */}
        <Text style={[styles.sectionLabel, { color: c.textSecondary }]}>30-DAY CALORIE TREND</Text>
        <View style={[styles.chartCard, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={styles.chartArea}>
            {/* Target line */}
            {target > 0 && (
              <View style={[styles.targetLine, { bottom: (target / maxKcal) * 92, backgroundColor: palette.primary + '88' }]} />
            )}
            {kcalSeries.map((kcal, i) => {
              const h = Math.max(2, Math.round((kcal / maxKcal) * 92));
              const inRange = target > 0 && kcal >= lo && kcal <= hi;
              return (
                <View key={i} style={[styles.chartBar, {
                  height: h,
                  backgroundColor: kcal === 0 ? c.border : (inRange ? '#10b981' : palette.primary + 'aa'),
                }]} />
              );
            })}
          </View>
          <View style={styles.chartLegend}>
            <Text style={[styles.chartLegendText, { color: c.textMuted }]}>30 days ago</Text>
            <Text style={[styles.chartLegendText, { color: c.textMuted }]}>today</Text>
          </View>
        </View>

        {/* Top foods */}
        {topFoods.length > 0 && (
          <>
            <Text style={[styles.sectionLabel, { color: c.textSecondary }]}>MOST LOGGED FOODS</Text>
            <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
              {topFoods.map((f, i) => (
                <View key={f.name}>
                  <View style={styles.topFoodRow}>
                    <View style={[styles.topFoodRank, { backgroundColor: palette.primary + '22' }]}>
                      <Text style={[styles.topFoodRankText, { color: palette.primary }]}>{i + 1}</Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={[styles.topFoodName, { color: c.textPrimary }]} numberOfLines={1}>{f.name}</Text>
                      <Text style={[styles.topFoodSub, { color: c.textSecondary }]}>
                        {f.count}× · {f.totalKcal} kcal total
                      </Text>
                    </View>
                  </View>
                  {i < topFoods.length - 1 && <View style={[styles.divider, { backgroundColor: c.border }]} />}
                </View>
              ))}
            </View>
          </>
        )}

        {/* Empty state */}
        {loggedDays.length === 0 && (
          <View style={[styles.emptyCard, { backgroundColor: c.surface, borderColor: c.border }]}>
            <FontAwesome5 name="chart-bar" size={36} color={c.textMuted} />
            <Text style={[styles.emptyTitle, { color: c.textPrimary }]}>No data yet</Text>
            <Text style={[styles.emptySub, { color: c.textSecondary }]}>
              Log a few meals to see your trends here.
            </Text>
          </View>
        )}
      </ScrollView>
    </LinearGradient>
  );
}

const StatCard = ({ label, value, sub, c, accent }: { label: string; value: string; sub: string; c: any; accent: string }) => (
  <View style={[styles.statCard, { backgroundColor: c.surface, borderColor: c.border }]}>
    <Text style={[styles.statLabel, { color: c.textSecondary }]}>{label}</Text>
    <Text style={[styles.statValue, { color: accent }]}>{value}</Text>
    <Text style={[styles.statSub, { color: c.textMuted }]}>{sub}</Text>
  </View>
);

const styles = StyleSheet.create({
  scroll: { padding: 20 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  backBtn: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', borderWidth: 1, flexDirection: 'row' },
  title: { fontSize: 28, fontWeight: '900', letterSpacing: -0.5 },
  subtitle: { fontSize: 13, fontWeight: '600', marginBottom: 22, marginLeft: 4 },

  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 18 },
  statCard: { flexBasis: '48%', flexGrow: 1, padding: 14, borderRadius: 14, borderWidth: 1 },
  statLabel: { fontSize: 9, fontWeight: '900', letterSpacing: 1.2, marginBottom: 6 },
  statValue: { fontSize: 22, fontWeight: '900', letterSpacing: -0.5 },
  statSub: { fontSize: 11, fontWeight: '600', marginTop: 2 },

  sectionLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 1.4, marginBottom: 8, marginLeft: 4, marginTop: 8 },

  chartCard: { borderRadius: 18, padding: 14, borderWidth: 1, marginBottom: 18 },
  chartArea: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 100, position: 'relative', gap: 2 },
  chartBar: { flex: 1, borderRadius: 2, minWidth: 4 },
  targetLine: { position: 'absolute', left: 0, right: 0, height: 1.5, borderRadius: 1 },
  chartLegend: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  chartLegendText: { fontSize: 10, fontWeight: '700' },

  card: { borderRadius: 18, padding: 6, borderWidth: 1, marginBottom: 18 },
  topFoodRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 12 },
  topFoodRank: { width: 28, height: 28, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  topFoodRankText: { fontSize: 13, fontWeight: '900' },
  topFoodName: { fontSize: 14, fontWeight: '800' },
  topFoodSub: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 12 },

  emptyCard: { padding: 40, borderRadius: 18, borderWidth: 1, alignItems: 'center', marginTop: 20 },
  emptyTitle: { fontSize: 16, fontWeight: '900', marginTop: 14 },
  emptySub: { fontSize: 13, fontWeight: '500', marginTop: 6, textAlign: 'center' },
});
