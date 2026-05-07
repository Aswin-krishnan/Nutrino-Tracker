import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Pressable, Animated } from 'react-native';
import { Ionicons, FontAwesome5 } from '@expo/vector-icons';
import { usePalette } from '../context/ThemeContext';
import { PressableScale } from './PressableScale';
import { suggestFoods, MacroGap, Suggestion } from '../utils/suggester';
import { CustomFoodTemplate, UserProfile, DailyLog, FoodItem, MealType } from '../types';
import { LOCAL_FOOD_DB } from '../utils/foodDatabase';
import {
  getCustomFoodTemplates, addFoodToLog, pushRecentTemplateId,
} from '../utils/storage';
import { getLocalDateString, guessMealType } from '../utils/date';

interface Props {
  visible: boolean;
  onClose: () => void;
  /** User's profile — needed for targets. */
  profile: UserProfile | null;
  /** Today's log — used to compute remaining macros + filter out repeats. */
  log: DailyLog | null;
  /** Date the suggestion will log to. */
  dateISO: Date;
  /** Called after a successful log so the dashboard can refresh. */
  onLogged?: () => void;
}

/**
 * "What can I eat now?" — bottom-sheet style modal. Reads remaining
 * macros, ranks the food DB + user's custom foods by fit, and shows the
 * top 3 with one-tap log buttons.
 */
export const SmartSuggesterModal: React.FC<Props> = ({
  visible, onClose, profile, log, dateISO, onLogged,
}) => {
  const { palette, theme } = usePalette();
  const c = palette[theme];
  const isDark = theme === 'dark';

  const [pool, setPool] = useState<CustomFoodTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [loggingId, setLoggingId] = useState<string | null>(null);

  const fade = React.useRef(new Animated.Value(0)).current;
  const slide = React.useRef(new Animated.Value(40)).current;

  useEffect(() => {
    if (visible) {
      setLoading(true);
      (async () => {
        const customFoods = await getCustomFoodTemplates();
        setPool([...LOCAL_FOOD_DB, ...customFoods]);
        setLoading(false);
      })();
      Animated.parallel([
        Animated.timing(fade, { toValue: 1, duration: 200, useNativeDriver: true }),
        Animated.spring(slide, { toValue: 0, useNativeDriver: true, speed: 16, bounciness: 4 }),
      ]).start();
    } else {
      fade.setValue(0); slide.setValue(40);
    }
  }, [visible]);

  const { suggestions, gap } = useMemo<{ suggestions: Suggestion[]; gap: MacroGap }>(() => {
    if (!profile || pool.length === 0) {
      return { suggestions: [], gap: { kcal: 0, protein: 0, carbs: 0, fat: 0 } };
    }
    return suggestFoods(pool, profile, log, 3);
  }, [pool, profile, log]);

  const handleLog = async (s: Suggestion) => {
    if (loggingId) return;
    setLoggingId(s.food.id);
    try {
      const item: FoodItem = {
        id: Date.now().toString(),
        name: s.food.name,
        calories: Math.round(s.food.baseCalories),
        protein:  Math.round(s.food.baseProtein),
        carbs:    Math.round(s.food.baseCarbs),
        fats:     Math.round(s.food.baseFats),
        quantity: s.food.baseQuantity,
        quantityUnit: s.food.baseUnit,
        mealType: guessMealType() as MealType,
        loggedAt: new Date().toISOString(),
      };
      await addFoodToLog(getLocalDateString(dateISO), item);
      await pushRecentTemplateId(s.food.id);
      onLogged?.();
      onClose();
    } finally {
      setLoggingId(null);
    }
  };

  if (!visible) return null;

  const allFilled = gap.kcal === 0 && gap.protein === 0 && gap.carbs === 0 && gap.fat === 0;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="auto">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.55)', opacity: fade }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>

      <View style={styles.sheetWrap} pointerEvents="box-none">
        <Animated.View
          style={[
            styles.sheet,
            {
              backgroundColor: c.surface,
              borderColor: c.border,
              transform: [{ translateY: slide }],
              opacity: fade,
            },
          ]}
        >
          {/* Drag handle */}
          <View style={[styles.handle, { backgroundColor: c.border }]} />

          {/* Header */}
          <View style={styles.header}>
            <View style={[styles.headerIcon, { backgroundColor: palette.primary + '22' }]}>
              <Ionicons name="sparkles" size={20} color={palette.primary} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[styles.eyebrow, { color: palette.primary }]}>SMART SUGGESTIONS</Text>
              <Text style={[styles.title, { color: c.textPrimary }]}>What can I eat now?</Text>
            </View>
            <PressableScale onPress={onClose} style={[styles.closeBtn, { backgroundColor: c.surfaceMuted }]}>
              <Ionicons name="close" size={18} color={c.textPrimary} />
            </PressableScale>
          </View>

          {/* Macro gap bar */}
          {profile && !allFilled && (
            <View style={[styles.gapCard, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}>
              <Text style={[styles.gapLabel, { color: c.textSecondary }]}>REMAINING TODAY</Text>
              <View style={styles.gapRow}>
                <GapPill label="KCAL" value={Math.round(gap.kcal)}    color={palette.primary} c={c} />
                <GapPill label="P"    value={Math.round(gap.protein)} color="#14b8a6" c={c} suffix="g" />
                <GapPill label="C"    value={Math.round(gap.carbs)}   color="#f59e0b" c={c} suffix="g" />
                <GapPill label="F"    value={Math.round(gap.fat)}     color="#a855f7" c={c} suffix="g" />
              </View>
            </View>
          )}

          {/* Body */}
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 12 }}>
            {!profile ? (
              <View style={styles.emptyState}>
                <FontAwesome5 name="user-cog" size={28} color={c.textMuted} />
                <Text style={[styles.emptyTitle, { color: c.textPrimary }]}>Set your profile first</Text>
                <Text style={[styles.emptyBody, { color: c.textSecondary }]}>
                  Suggestions need your calorie + macro targets.
                </Text>
              </View>
            ) : loading ? (
              <View style={styles.emptyState}>
                <ActivityIndicator size="large" color={palette.primary} />
              </View>
            ) : allFilled ? (
              <View style={styles.emptyState}>
                <FontAwesome5 name="check-circle" size={32} color="#10b981" />
                <Text style={[styles.emptyTitle, { color: c.textPrimary }]}>All targets hit!</Text>
                <Text style={[styles.emptyBody, { color: c.textSecondary }]}>
                  You're done for the day. Save the rest for tomorrow.
                </Text>
              </View>
            ) : suggestions.length === 0 ? (
              <View style={styles.emptyState}>
                <FontAwesome5 name="utensils" size={28} color={c.textMuted} />
                <Text style={[styles.emptyTitle, { color: c.textPrimary }]}>Nothing fits cleanly</Text>
                <Text style={[styles.emptyBody, { color: c.textSecondary }]}>
                  Your remaining gaps are very small. Try logging a partial portion of something light.
                </Text>
              </View>
            ) : (
              suggestions.map((s, idx) => (
                <View
                  key={s.food.id}
                  style={[
                    styles.suggestionCard,
                    { backgroundColor: c.surface, borderColor: c.border },
                    idx === 0 && { borderColor: palette.primary, borderWidth: 1.5 },
                  ]}
                >
                  {idx === 0 && (
                    <View style={[styles.bestBadge, { backgroundColor: palette.primary }]}>
                      <Ionicons name="star" size={9} color="#fff" />
                      <Text style={styles.bestBadgeText}>BEST FIT</Text>
                    </View>
                  )}

                  <Text style={[styles.foodName, { color: c.textPrimary }]} numberOfLines={2}>
                    {s.food.name}
                  </Text>
                  <Text style={[styles.foodMeta, { color: c.textSecondary }]}>
                    {s.food.baseQuantity} {s.food.baseUnit} · {Math.round(s.food.baseCalories)} kcal
                  </Text>

                  {/* macro contribution chips */}
                  <View style={styles.contribRow}>
                    <ContribChip label="P" value={`${Math.round(s.contribution.protein)}g`} color="#14b8a6" c={c} />
                    <ContribChip label="C" value={`${Math.round(s.contribution.carbs)}g`}   color="#f59e0b" c={c} />
                    <ContribChip label="F" value={`${Math.round(s.contribution.fat)}g`}     color="#a855f7" c={c} />
                  </View>

                  <PressableScale
                    onPress={() => handleLog(s)}
                    disabled={loggingId !== null}
                    style={[styles.logBtn, { backgroundColor: palette.primary }]}
                  >
                    {loggingId === s.food.id
                      ? <ActivityIndicator size="small" color="#fff" />
                      : (
                        <>
                          <Ionicons name="add" size={16} color="#fff" style={{ marginRight: 6 }} />
                          <Text style={styles.logBtnText}>Log this</Text>
                        </>
                      )}
                  </PressableScale>
                </View>
              ))
            )}
          </ScrollView>
        </Animated.View>
      </View>
    </View>
  );
};

const GapPill = ({ label, value, color, c, suffix = '' }: any) => (
  <View style={[styles.gapPill, { backgroundColor: color + '1f', borderColor: color + '40' }]}>
    <Text style={[styles.gapPillLabel, { color }]}>{label}</Text>
    <Text style={[styles.gapPillValue, { color: c.textPrimary }]}>{value}{suffix}</Text>
  </View>
);

const ContribChip = ({ label, value, color, c }: any) => (
  <View style={[styles.contribChip, { backgroundColor: color + '1a' }]}>
    <Text style={[styles.contribLabel, { color }]}>{label}</Text>
    <Text style={[styles.contribValue, { color: c.textPrimary }]}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
    borderTopWidth: 1, borderLeftWidth: 1, borderRightWidth: 1,
    padding: 22, paddingBottom: 36,
    maxHeight: '88%',
    shadowColor: '#000', shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.25, shadowRadius: 20, elevation: 18,
  },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 16 },

  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  headerIcon: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  eyebrow: { fontSize: 10, fontWeight: '900', letterSpacing: 1.2 },
  title: { fontSize: 18, fontWeight: '900', letterSpacing: -0.3, marginTop: 2 },
  closeBtn: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },

  gapCard: { borderRadius: 14, borderWidth: 1, padding: 12, marginBottom: 14 },
  gapLabel: { fontSize: 9, fontWeight: '900', letterSpacing: 1, marginBottom: 8 },
  gapRow: { flexDirection: 'row', gap: 6 },
  gapPill: {
    flex: 1, borderRadius: 10, borderWidth: 0.6,
    paddingVertical: 8, paddingHorizontal: 4, alignItems: 'center',
  },
  gapPillLabel: { fontSize: 9, fontWeight: '900', letterSpacing: 0.5 },
  gapPillValue: { fontSize: 14, fontWeight: '900', letterSpacing: -0.2, marginTop: 2 },

  suggestionCard: {
    borderRadius: 16, borderWidth: 0.6, padding: 14, marginBottom: 10,
    position: 'relative',
  },
  bestBadge: {
    position: 'absolute', top: -8, right: 14,
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, gap: 3,
  },
  bestBadgeText: { color: '#fff', fontSize: 9, fontWeight: '900', letterSpacing: 0.6 },
  foodName: { fontSize: 15, fontWeight: '900', letterSpacing: -0.2, marginBottom: 2 },
  foodMeta: { fontSize: 11, fontWeight: '600', marginBottom: 10 },
  contribRow: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  contribChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8,
  },
  contribLabel: { fontSize: 9, fontWeight: '900' },
  contribValue: { fontSize: 11, fontWeight: '800' },
  logBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 11, borderRadius: 10,
  },
  logBtnText: { color: '#fff', fontSize: 13, fontWeight: '900', letterSpacing: 0.3 },

  emptyState: { padding: 32, alignItems: 'center' },
  emptyTitle: { fontSize: 16, fontWeight: '900', marginTop: 12 },
  emptyBody: { fontSize: 12, fontWeight: '500', textAlign: 'center', marginTop: 6, lineHeight: 18 },
});
