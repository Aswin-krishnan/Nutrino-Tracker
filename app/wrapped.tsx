import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, FontAwesome5 } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDailyLog, getWeightHistory, getProfile } from '../src/utils/storage';
import { getRecentDateStrings } from '../src/utils/date';
import { DailyLog, WeightEntry, FoodItem, UserProfile } from '../src/types';
import { usePalette } from '../src/context/ThemeContext';
import { PressableScale } from '../src/components/PressableScale';
import { EntranceView } from '../src/components/EntranceView';

/**
 * "Nutrino Wrapped" — a year-in-review (or all-time-if-shorter) summary card
 * stack. Inspired by Spotify Wrapped: punchy single-fact cards, big numbers,
 * shareable feel. Pure local-cache reads.
 */
export default function WrappedScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette, theme } = usePalette();
  const c = palette[theme];

  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<WrappedStats | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [prof, weights] = await Promise.all([getProfile(), getWeightHistory({ localOnly: true })]);
        const dates = getRecentDateStrings(365);
        const logs = await Promise.all(dates.map(d => getDailyLog(d)));
        if (!alive) return;
        setProfile(prof);
        setStats(computeStats(logs, weights, prof));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  if (loading) {
    return (
      <LinearGradient colors={c.background} style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={palette.primary} />
        <Text style={{ marginTop: 16, color: c.textSecondary, fontSize: 13, fontWeight: '600' }}>Wrapping up your year…</Text>
      </LinearGradient>
    );
  }

  if (!stats || stats.daysLogged === 0) {
    return (
      <LinearGradient colors={c.background} style={{ flex: 1 }}>
        <View style={[styles.headerRow, { paddingTop: insets.top + 12 }]}>
          <PressableScale onPress={() => router.back()} style={[styles.backBtn, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Ionicons name="chevron-back" size={22} color={c.textPrimary} />
          </PressableScale>
        </View>
        <View style={styles.emptyWrap}>
          <FontAwesome5 name="ribbon" size={48} color={c.textMuted} />
          <Text style={[styles.emptyTitle, { color: c.textPrimary }]}>Not enough data yet</Text>
          <Text style={[styles.emptySub, { color: c.textSecondary }]}>
            Log meals for at least a week to unlock your Wrapped.
          </Text>
        </View>
      </LinearGradient>
    );
  }

  const year = new Date().getFullYear();

  return (
    <LinearGradient colors={['#1a0d2e', '#2d1b4e', '#3a1336']} style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 30 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <PressableScale
            onPress={() => router.back()}
            style={[styles.backBtn, { backgroundColor: 'rgba(255,255,255,0.08)', borderColor: 'rgba(255,255,255,0.15)' }]}
          >
            <Ionicons name="chevron-back" size={22} color="#fff" />
          </PressableScale>
        </View>

        <EntranceView delay={20}>
          <Text style={styles.eyebrow}>YOUR YEAR</Text>
          <Text style={styles.bigYear}>{year}</Text>
          <Text style={styles.bigWord}>Wrapped</Text>
        </EntranceView>

        {/* Big stat */}
        <EntranceView delay={120}>
          <View style={styles.bigStatCard}>
            <Text style={styles.bigStatLabel}>MEALS LOGGED</Text>
            <Text style={styles.bigStatNum}>{stats.totalMeals.toLocaleString()}</Text>
          </View>
        </EntranceView>

        {/* 2-up stats */}
        <EntranceView delay={180}>
          <View style={styles.statRow}>
            <View style={[styles.smallStatCard, { backgroundColor: '#3a1336', borderColor: '#ec489955' }]}>
              <Text style={[styles.smallStatLabel, { color: '#ec4899' }]}>LONGEST STREAK</Text>
              <Text style={styles.smallStatNum}>{stats.longestStreak}<Text style={styles.smallStatUnit}>d</Text></Text>
            </View>
            {stats.weightDelta !== null && (
              <View style={[styles.smallStatCard, { backgroundColor: '#0f3530', borderColor: '#14b8a655' }]}>
                <Text style={[styles.smallStatLabel, { color: '#14b8a6' }]}>WEIGHT</Text>
                <Text style={[styles.smallStatNum, { color: stats.weightDelta < 0 ? '#10b981' : '#f59e0b' }]}>
                  {stats.weightDelta > 0 ? '+' : ''}{stats.weightDelta.toFixed(1)}<Text style={styles.smallStatUnit}>kg</Text>
                </Text>
              </View>
            )}
          </View>
        </EntranceView>

        {/* Top food */}
        <EntranceView delay={240}>
          {stats.topFood && (
            <View style={styles.factCard}>
              <Text style={styles.factLabel}>MOST LOGGED FOOD</Text>
              <Text style={styles.factValue}>{stats.topFood.name}</Text>
              <Text style={styles.factSub}>×{stats.topFood.count} times · {stats.topFood.totalKcal.toLocaleString()} kcal total</Text>
            </View>
          )}
        </EntranceView>

        {/* Best month */}
        <EntranceView delay={300}>
          {stats.bestMonth && (
            <View style={styles.factCard}>
              <Text style={[styles.factLabel, { color: '#60a5fa' }]}>BEST MONTH</Text>
              <Text style={styles.factValue}>{stats.bestMonth.name}</Text>
              <Text style={styles.factSub}>{stats.bestMonth.daysOnTarget} of {stats.bestMonth.daysLogged} days on target</Text>
            </View>
          )}
        </EntranceView>

        {/* Total kcal */}
        <EntranceView delay={360}>
          <View style={styles.factCard}>
            <Text style={[styles.factLabel, { color: '#a78bfa' }]}>TOTAL CALORIES TRACKED</Text>
            <Text style={styles.factValue}>{stats.totalKcal.toLocaleString()}</Text>
            <Text style={styles.factSub}>That's about {Math.round(stats.totalKcal / 7700)} kg of food energy</Text>
          </View>
        </EntranceView>

        {/* Total protein */}
        <EntranceView delay={420}>
          <View style={styles.factCard}>
            <Text style={[styles.factLabel, { color: '#14b8a6' }]}>TOTAL PROTEIN</Text>
            <Text style={styles.factValue}>{(stats.totalProtein / 1000).toFixed(1)} kg</Text>
            <Text style={styles.factSub}>Avg {Math.round(stats.totalProtein / Math.max(1, stats.daysLogged))}g per logged day</Text>
          </View>
        </EntranceView>

        {/* Days logged */}
        <EntranceView delay={480}>
          <View style={styles.factCard}>
            <Text style={[styles.factLabel, { color: '#f59e0b' }]}>DAYS LOGGED</Text>
            <Text style={styles.factValue}>{stats.daysLogged} of {stats.daysCounted}</Text>
            <Text style={styles.factSub}>{Math.round((stats.daysLogged / Math.max(1, stats.daysCounted)) * 100)}% consistency</Text>
          </View>
        </EntranceView>

        <EntranceView delay={540}>
          <Text style={styles.thanks}>Here's to another great year, {profile?.name?.split(' ')[0] || 'champion'}.</Text>
        </EntranceView>
      </ScrollView>
    </LinearGradient>
  );
}

// ──────────────────────────────────────────────────────────────────────────
// Stats compute

interface WrappedStats {
  totalMeals: number;
  totalKcal: number;
  totalProtein: number;
  daysLogged: number;
  daysCounted: number;
  longestStreak: number;
  topFood: { name: string; count: number; totalKcal: number } | null;
  bestMonth: { name: string; daysOnTarget: number; daysLogged: number } | null;
  weightDelta: number | null;
}

function computeStats(logs: (DailyLog | null)[], weights: WeightEntry[], profile: UserProfile | null): WrappedStats {
  const loggedDays = logs.filter(l => l && l.foods.length > 0) as DailyLog[];
  const totalMeals = loggedDays.reduce((a, l) => a + l.foods.length, 0);
  const totalKcal = Math.round(loggedDays.reduce((a, l) => a + l.totalCalories, 0));
  const totalProtein = Math.round(loggedDays.reduce((a, l) => a + l.totalProtein, 0));

  // Longest streak (within window)
  let longestStreak = 0;
  let cur = 0;
  for (const l of logs) {
    if (l && l.foods.length > 0) { cur++; longestStreak = Math.max(longestStreak, cur); }
    else cur = 0;
  }

  // Top food by frequency
  const foodCounts = new Map<string, { name: string; count: number; totalKcal: number }>();
  loggedDays.forEach(l => {
    l.foods.forEach((f: FoodItem) => {
      const existing = foodCounts.get(f.name);
      if (existing) { existing.count++; existing.totalKcal += f.calories; }
      else foodCounts.set(f.name, { name: f.name, count: 1, totalKcal: f.calories });
    });
  });
  const top = Array.from(foodCounts.values()).sort((a, b) => b.count - a.count)[0] || null;

  // Best month (by days-on-target percentage). Group by YYYY-MM.
  const target = profile?.targetCalories ?? 0;
  const monthMap = new Map<string, { logged: number; onTarget: number }>();
  loggedDays.forEach(l => {
    const m = l.date.substring(0, 7);
    const stat = monthMap.get(m) || { logged: 0, onTarget: 0 };
    stat.logged++;
    if (target > 0 && l.totalCalories >= target * 0.85 && l.totalCalories <= target * 1.15) {
      stat.onTarget++;
    }
    monthMap.set(m, stat);
  });
  const monthEntries = Array.from(monthMap.entries());
  const bestMonthEntry = monthEntries
    .filter(([, s]) => s.logged >= 5)
    .sort(([, a], [, b]) => (b.onTarget / b.logged) - (a.onTarget / a.logged))[0];
  const bestMonth = bestMonthEntry ? {
    name: monthName(bestMonthEntry[0]),
    daysOnTarget: bestMonthEntry[1].onTarget,
    daysLogged: bestMonthEntry[1].logged,
  } : null;

  // Weight delta (from oldest to newest in window)
  const weightDelta = weights.length >= 2 ? weights[weights.length - 1].weight - weights[0].weight : null;

  return {
    totalMeals,
    totalKcal,
    totalProtein,
    daysLogged: loggedDays.length,
    daysCounted: logs.length,
    longestStreak,
    topFood: top,
    bestMonth,
    weightDelta,
  };
}

function monthName(yyyymm: string): string {
  const [y, m] = yyyymm.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleString(undefined, { month: 'long', year: 'numeric' });
}

const styles = StyleSheet.create({
  scroll: { padding: 22 },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  backBtn: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },

  eyebrow: { color: '#ec4899', fontSize: 11, fontWeight: '900', letterSpacing: 1.5 },
  bigYear: { color: '#fff', fontSize: 56, fontWeight: '900', letterSpacing: -2, lineHeight: 60, marginTop: 4 },
  bigWord: { color: '#a855f7', fontSize: 38, fontWeight: '900', letterSpacing: -1.5, marginBottom: 24 },

  bigStatCard: {
    backgroundColor: '#2d1b4e',
    borderRadius: 18,
    padding: 22,
    borderWidth: 1,
    borderColor: '#a855f755',
    marginBottom: 12,
  },
  bigStatLabel: { color: '#a78bfa', fontSize: 11, fontWeight: '900', letterSpacing: 1.5 },
  bigStatNum: { color: '#fff', fontSize: 44, fontWeight: '900', letterSpacing: -1.5, marginTop: 6 },

  statRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  smallStatCard: { flex: 1, padding: 16, borderRadius: 14, borderWidth: 1 },
  smallStatLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  smallStatNum: { color: '#fff', fontSize: 28, fontWeight: '900', letterSpacing: -1, marginTop: 4 },
  smallStatUnit: { color: '#cbd5e1', fontSize: 14, fontWeight: '600' },

  factCard: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    marginBottom: 12,
  },
  factLabel: { color: '#a78bfa', fontSize: 10, fontWeight: '900', letterSpacing: 1.2 },
  factValue: { color: '#fff', fontSize: 22, fontWeight: '900', letterSpacing: -0.5, marginTop: 8 },
  factSub: { color: '#cbd5e1', fontSize: 12, fontWeight: '500', marginTop: 6 },

  thanks: {
    color: '#cbd5e1',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 24,
    marginBottom: 30,
    fontStyle: 'italic',
  },

  emptyWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  emptyTitle: { fontSize: 20, fontWeight: '900', marginTop: 16 },
  emptySub: { fontSize: 13, fontWeight: '500', textAlign: 'center', marginTop: 8, lineHeight: 19 },
});
