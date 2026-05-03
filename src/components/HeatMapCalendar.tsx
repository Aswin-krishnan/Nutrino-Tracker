import React, { useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { usePalette } from '../context/ThemeContext';

export interface HeatMapDay {
  date: string;          // YYYY-MM-DD
  /** Total kcal logged. 0 = nothing logged. */
  kcal: number;
}

interface Props {
  /** Array of (date, kcal) for the past 365 days (oldest first). Missing days = no log. */
  days: HeatMapDay[];
  /** Daily kcal target — used to color "on target" cells. */
  target: number;
  /** Tolerance band for "on target" — defaults to ±15%. */
  tolerance?: number;
}

/**
 * GitHub-contributions-style heat map. 53 columns × 7 rows showing every day
 * of the past year. Each cell is colored by performance vs the user's kcal
 * target:
 *   • neutral surface  → no log
 *   • blue (cold)      → way under target (>15% below)
 *   • green (success)  → on target (within ±15%)
 *   • amber (warm)     → slightly over (15–30%)
 *   • red (hot)        → way over target (>30%)
 *
 * Pure JS, scrollable horizontally on small screens.
 */
export const HeatMapCalendar: React.FC<Props> = ({ days, target, tolerance = 0.15 }) => {
  const { palette, theme } = usePalette();
  const c = palette[theme];
  const isDark = theme === 'dark';

  // Bucket the days into 53 weeks × 7 columns. The weeks are columns; rows
  // are days of the week. Index by computing weeks from the first day's
  // weekday alignment.
  const grid = useMemo(() => {
    if (days.length === 0) return [];

    // Find the first Sunday before days[0] so we have a clean week alignment
    const firstDate = new Date(days[0].date);
    const firstDayOfWeek = firstDate.getDay(); // 0=Sun
    const cells: (HeatMapDay | null)[][] = [];

    // Pad: blank cells before the first day to align weekdays
    const all: (HeatMapDay | null)[] = [];
    for (let i = 0; i < firstDayOfWeek; i++) all.push(null);
    days.forEach(d => all.push(d));

    // Group into weeks (columns)
    for (let i = 0; i < all.length; i += 7) {
      cells.push(all.slice(i, i + 7));
    }
    return cells;
  }, [days]);

  const colorFor = (day: HeatMapDay | null): string => {
    if (!day) return 'transparent';
    if (day.kcal === 0) return isDark ? '#1e293b' : '#e2e8f0';
    if (target <= 0) return palette.primary + '88';
    const lo = target * (1 - tolerance);
    const hi = target * (1 + tolerance);
    if (day.kcal >= lo && day.kcal <= hi) return '#10b981';   // on target
    if (day.kcal < lo) return '#3b82f6';                      // under
    if (day.kcal <= target * 1.30) return '#f59e0b';          // slightly over
    return '#ef4444';                                          // way over
  };

  // Sample month labels — show "JAN", "MAR", "MAY"... above the grid.
  const monthLabels = useMemo(() => {
    const labels: { col: number; label: string }[] = [];
    let lastMonth = -1;
    grid.forEach((week, col) => {
      const firstDayInWeek = week.find(d => d !== null) as HeatMapDay | undefined;
      if (firstDayInWeek) {
        const m = new Date(firstDayInWeek.date).getMonth();
        if (m !== lastMonth) {
          labels.push({
            col,
            label: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][m],
          });
          lastMonth = m;
        }
      }
    });
    return labels;
  }, [grid]);

  if (grid.length === 0) {
    return (
      <View style={[styles.empty, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Text style={[styles.emptyText, { color: c.textSecondary }]}>
          Start logging — your year fills in here.
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      <Text style={[styles.title, { color: c.textPrimary }]}>Your year</Text>
      <Text style={[styles.subtitle, { color: c.textSecondary }]}>
        {days.filter(d => d.kcal > 0).length} of {days.length} days logged
      </Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12 }}>
        <View>
          {/* Month labels row */}
          <View style={{ flexDirection: 'row', marginBottom: 4, marginLeft: 14 }}>
            {grid.map((_, col) => {
              const label = monthLabels.find(l => l.col === col)?.label;
              return (
                <View key={col} style={{ width: 9, alignItems: 'flex-start' }}>
                  {label && (
                    <Text style={[styles.monthLabel, { color: c.textMuted }]}>{label}</Text>
                  )}
                </View>
              );
            })}
          </View>

          <View style={{ flexDirection: 'row' }}>
            {/* Weekday labels */}
            <View style={{ marginRight: 4, marginTop: 0 }}>
              {['', 'M', '', 'W', '', 'F', ''].map((d, i) => (
                <Text key={i} style={[styles.dayLabel, { color: c.textMuted }]}>{d}</Text>
              ))}
            </View>

            {/* Grid */}
            <View style={{ flexDirection: 'row' }}>
              {grid.map((week, col) => (
                <View key={col} style={{ flexDirection: 'column' }}>
                  {week.map((day, row) => (
                    <View
                      key={row}
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: 1.5,
                        backgroundColor: colorFor(day),
                        marginRight: 2,
                        marginBottom: 2,
                      }}
                    />
                  ))}
                </View>
              ))}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Legend */}
      <View style={styles.legend}>
        <Text style={[styles.legendText, { color: c.textMuted }]}>Less</Text>
        <View style={[styles.legendBox, { backgroundColor: isDark ? '#1e293b' : '#e2e8f0' }]} />
        <View style={[styles.legendBox, { backgroundColor: '#3b82f6' }]} />
        <View style={[styles.legendBox, { backgroundColor: '#10b981' }]} />
        <View style={[styles.legendBox, { backgroundColor: '#f59e0b' }]} />
        <View style={[styles.legendBox, { backgroundColor: '#ef4444' }]} />
        <Text style={[styles.legendText, { color: c.textMuted }]}>More</Text>
        <View style={{ flex: 1 }} />
        <View style={[styles.legendBox, { backgroundColor: '#10b981' }]} />
        <Text style={[styles.legendText, { color: '#10b981', fontWeight: '700' }]}>On target</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: { borderRadius: 18, padding: 16, borderWidth: 1, marginBottom: 18 },
  title: { fontSize: 16, fontWeight: '900', letterSpacing: -0.3 },
  subtitle: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  monthLabel: { fontSize: 9, fontWeight: '700' },
  dayLabel: { fontSize: 8, fontWeight: '600', height: 9, marginBottom: 0, lineHeight: 9 },
  legend: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    marginTop: 14, paddingTop: 10,
  },
  legendBox: { width: 10, height: 10, borderRadius: 2 },
  legendText: { fontSize: 10, fontWeight: '600' },
  empty: { padding: 20, borderRadius: 14, borderWidth: 1, alignItems: 'center' },
  emptyText: { fontSize: 13, fontWeight: '600' },
});
