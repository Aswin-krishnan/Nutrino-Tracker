import React, { useState, useEffect, useContext, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, Switch, ScrollView, TouchableOpacity, Platform } from 'react-native';
import { showNutrinoAlert } from '../../src/components/NutrinoAlert';
import * as Notifications from 'expo-notifications';
import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { saveSettings, getSettings } from '../../src/utils/storage';
import { LinearGradient } from 'expo-linear-gradient';
import { ThemeContext, usePalette } from '../../src/context/ThemeContext';
import { useFocusEffect } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import { EntranceView } from '../../src/components/EntranceView';
import { PressableScale } from '../../src/components/PressableScale';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSwipeBetweenTabs } from '../../src/hooks/useSwipeBetweenTabs';
import { MeshGradientBackground } from '../../src/components/MeshGradientBackground';
import { timeOfDayTint } from '../../src/utils/timeOfDay';

// Notification handler is globally defined in _layout.tsx

type MealKey = 'breakfast' | 'lunch' | 'dinner';

interface MealTime { hour: number; minute: number; }

const DEFAULT_MEAL_TIMES: Record<MealKey, MealTime> = {
  breakfast: { hour: 8,  minute: 0 },
  lunch:     { hour: 13, minute: 0 },
  dinner:    { hour: 20, minute: 0 },
};

const DEFAULT_WATER_START = 8;   // 8 AM
const DEFAULT_WATER_END = 22;    // 10 PM

const MEAL_CONTENT: Record<MealKey, { title: string; body: string; emoji: string }> = {
  breakfast: { title: 'Breakfast time 🍳', body: 'Start the day with a balanced meal.', emoji: '🍳' },
  lunch:     { title: 'Lunch time 🥗',     body: 'Refuel for the afternoon.',           emoji: '🥗' },
  dinner:    { title: 'Dinner time 🌙',    body: 'Wrap up the day with a balanced plate.', emoji: '🌙' },
};

const fmt = (h: number, m: number) => {
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hh = ((h + 11) % 12) + 1;
  return `${hh}:${m.toString().padStart(2, '0')} ${ampm}`;
};

export default function RemindersScreen() {
  const { theme } = useContext(ThemeContext);
  const { palette } = usePalette();
  const isDark = theme === 'dark';

  const [mealsEnabled, setMealsEnabled] = useState(false);
  const [waterEnabled, setWaterEnabled] = useState(false);
  const [streakAlertEnabled, setStreakAlertEnabled] = useState(false);
  const [mealTimes, setMealTimes] = useState<Record<MealKey, MealTime>>(DEFAULT_MEAL_TIMES);
  const [waterStart, setWaterStart] = useState(DEFAULT_WATER_START);
  const [waterEnd, setWaterEnd] = useState(DEFAULT_WATER_END);
  const [activePicker, setActivePicker] = useState<MealKey | 'water_start' | 'water_end' | null>(null);
  const [permStatus, setPermStatus] = useState<'granted' | 'denied' | 'undetermined' | 'checking'>('checking');
  // ── New reminder features ────────────────────────────────────────────
  const [weighInEnabled, setWeighInEnabled] = useState(false);   // weekly weigh-in (Sun 8am)
  const [recapEnabled, setRecapEnabled] = useState(false);        // nightly recap (10pm)
  const [mealPrepEnabled, setMealPrepEnabled] = useState(false);  // meal-prep nudge (Sun 4pm)
  const [proteinNudgeEnabled, setProteinNudgeEnabled] = useState(false); // 7pm protein-pace nudge
  const insets = useSafeAreaInsets();
  const swipeHandlers = useSwipeBetweenTabs(3); // Reminders = tab 3

  useFocusEffect(useCallback(() => { loadSettings(); checkPermissionStatus(); }, []));
  useEffect(() => { checkPermissions(); }, []);

  const loadSettings = async () => {
    const s = await getSettings();
    if (s.mealsEnabled !== undefined) setMealsEnabled(s.mealsEnabled);
    if (s.waterEnabled !== undefined) setWaterEnabled(s.waterEnabled);
    if (s.streakAlertEnabled !== undefined) setStreakAlertEnabled(s.streakAlertEnabled);
    if (s.mealTimes) setMealTimes({ ...DEFAULT_MEAL_TIMES, ...s.mealTimes });
    if (typeof s.waterStart === 'number') setWaterStart(s.waterStart);
    if (typeof s.waterEnd === 'number') setWaterEnd(s.waterEnd);
    if (s.weighInEnabled !== undefined) setWeighInEnabled(s.weighInEnabled);
    if (s.recapEnabled !== undefined) setRecapEnabled(s.recapEnabled);
    if (s.mealPrepEnabled !== undefined) setMealPrepEnabled(s.mealPrepEnabled);
    if (s.proteinNudgeEnabled !== undefined) setProteinNudgeEnabled(s.proteinNudgeEnabled);
  };

  // ───────── New reminder toggles ─────────

  /** Weekly weigh-in nudge — Sunday 8:00 AM. */
  const toggleWeighIn = async (val: boolean) => {
    setWeighInEnabled(val);
    await persist({ weighInEnabled: val });
    const ID = 'weekly_weigh_in';
    await Notifications.cancelScheduledNotificationAsync(ID).catch(() => {});
    if (val) {
      await Notifications.scheduleNotificationAsync({
        identifier: ID,
        content: {
          title: 'Weekly weigh-in ⚖️',
          body: 'Step on the scale and log it — track your trend.',
          sound: true,
          priority: Notifications.AndroidNotificationPriority.HIGH,
          channelId: 'default',
        } as any,
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday: 1, // Sunday in expo-notifications (1 = Sunday)
          hour: 8, minute: 0,
        } as any,
      });
    }
  };

  /** Nightly recap nudge — daily 9:30 PM. */
  const toggleRecap = async (val: boolean) => {
    setRecapEnabled(val);
    await persist({ recapEnabled: val });
    const ID = 'nightly_recap';
    await Notifications.cancelScheduledNotificationAsync(ID).catch(() => {});
    if (val) {
      await Notifications.scheduleNotificationAsync({
        identifier: ID,
        content: {
          title: "Today's recap 📊",
          body: 'See how your day went — open Nutrino for the full breakdown.',
          sound: true,
          priority: Notifications.AndroidNotificationPriority.HIGH,
          channelId: 'default',
        } as any,
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: 21, minute: 30,
        } as any,
      });
    }
  };

  /** Meal-prep day nudge — Sunday 4:00 PM. */
  const toggleMealPrep = async (val: boolean) => {
    setMealPrepEnabled(val);
    await persist({ mealPrepEnabled: val });
    const ID = 'meal_prep_day';
    await Notifications.cancelScheduledNotificationAsync(ID).catch(() => {});
    if (val) {
      await Notifications.scheduleNotificationAsync({
        identifier: ID,
        content: {
          title: 'Meal prep time 🥘',
          body: "Set future-you up for a strong week. Cook now, win Monday.",
          sound: true,
          priority: Notifications.AndroidNotificationPriority.HIGH,
          channelId: 'default',
        } as any,
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday: 1, // Sunday
          hour: 16, minute: 0,
        } as any,
      });
    }
  };

  /** Protein-pace nudge — daily 7:00 PM. */
  const toggleProteinNudge = async (val: boolean) => {
    setProteinNudgeEnabled(val);
    await persist({ proteinNudgeEnabled: val });
    const ID = 'protein_pace';
    await Notifications.cancelScheduledNotificationAsync(ID).catch(() => {});
    if (val) {
      await Notifications.scheduleNotificationAsync({
        identifier: ID,
        content: {
          title: 'Protein check 💪',
          body: "How's your protein looking? Hit your target before bed.",
          sound: true,
          priority: Notifications.AndroidNotificationPriority.HIGH,
          channelId: 'default',
        } as any,
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: 19, minute: 0,
        } as any,
      });
    }
  };

  const checkPermissionStatus = async () => {
    const { status } = await Notifications.getPermissionsAsync();
    setPermStatus(status as any);
  };

  /** Daily 8 PM nudge: "Don't break your streak — log today!" */
  const toggleStreakAlert = async (val: boolean) => {
    setStreakAlertEnabled(val);
    await persist({ streakAlertEnabled: val });
    const ID = 'streak_at_risk';
    await Notifications.cancelScheduledNotificationAsync(ID).catch(() => {});
    if (val) {
      await Notifications.scheduleNotificationAsync({
        identifier: ID,
        content: {
          title: "Don't break your streak 🔥",
          body: "Log today's meals to keep your streak alive.",
          sound: true,
          priority: Notifications.AndroidNotificationPriority.HIGH,
          channelId: 'default',
        } as any,
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: 20, minute: 0,
        } as any,
      });
    }
  };

  const persist = async (patch: Record<string, any>) => {
    const s = await getSettings();
    await saveSettings({ ...s, ...patch });
  };

  const checkPermissions = async () => {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      const res = await Notifications.requestPermissionsAsync();
      setPermStatus(res.status as any);
    } else {
      setPermStatus('granted');
    }
  };

  // ───────── Meal scheduling ─────────

  const scheduleMeals = async (times: Record<MealKey, MealTime>) => {
    for (const key of ['breakfast', 'lunch', 'dinner'] as MealKey[]) {
      const id = `meal_${key}`;
      await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
      const t = times[key];
      try {
        await Notifications.scheduleNotificationAsync({
          identifier: id,
          content: {
            title: MEAL_CONTENT[key].title,
            body: MEAL_CONTENT[key].body,
            sound: true,
            priority: Notifications.AndroidNotificationPriority.MAX,
            channelId: 'default',
          } as any,
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour: t.hour,
            minute: t.minute,
          } as any,
        });
      } catch (e) {
        console.warn(`[reminders] failed to schedule ${id}`, e);
      }
    }
  };

  const cancelMeals = async () => {
    for (const key of ['breakfast', 'lunch', 'dinner'] as MealKey[]) {
      await Notifications.cancelScheduledNotificationAsync(`meal_${key}`).catch(() => {});
    }
  };

  const toggleMealReminders = async (val: boolean) => {
    setMealsEnabled(val);
    await persist({ mealsEnabled: val });
    if (val) await scheduleMeals(mealTimes);
    else await cancelMeals();
  };

  const onMealTimeChange = async (key: MealKey, date?: Date) => {
    setActivePicker(null);
    if (!date) return;
    const next = { ...mealTimes, [key]: { hour: date.getHours(), minute: date.getMinutes() } };
    setMealTimes(next);
    await persist({ mealTimes: next });
    if (mealsEnabled) await scheduleMeals(next);
  };

  // ───────── Water scheduling (with quiet hours) ─────────
  // Schedule one DAILY trigger per hour in the active window [start, end].
  // Each notification has a stable identifier we can cancel by hour.

  const cancelAllWater = async () => {
    for (let h = 0; h < 24; h++) {
      await Notifications.cancelScheduledNotificationAsync(`water_h${h}`).catch(() => {});
    }
  };

  const scheduleWater = async (start: number, end: number) => {
    await cancelAllWater();
    const lo = Math.max(0, Math.min(23, start));
    const hi = Math.max(0, Math.min(23, end));

    // Build the list of hours to schedule. Supports overnight windows
    // (e.g., start=20 / end=6 wraps midnight: 20,21,22,23,0,1,2,3,4,5,6)
    // — previously this silently scheduled NOTHING because hi got
    // clamped to ≥ lo.
    const hours: number[] = [];
    if (lo <= hi) {
      for (let h = lo; h <= hi; h++) hours.push(h);
    } else {
      for (let h = lo; h <= 23; h++) hours.push(h);
      for (let h = 0; h <= hi; h++) hours.push(h);
    }

    // Schedule each hour individually. Wrap in try/catch so iOS's 64-
    // pending-notifications limit doesn't silently swallow some hours.
    let failed = 0;
    for (const h of hours) {
      try {
        await Notifications.scheduleNotificationAsync({
          identifier: `water_h${h}`,
          content: {
            title: 'Hydration check 💧',
            body: 'Time to sip some water.',
            sound: true,
            priority: Notifications.AndroidNotificationPriority.HIGH,
            channelId: 'default',
          } as any,
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour: h,
            minute: 0,
          } as any,
        });
      } catch (e) {
        failed++;
        console.warn(`[reminders] failed to schedule water_h${h}`, e);
      }
    }
    if (failed > 0) {
      showNutrinoAlert({
        title: 'Couldn\'t schedule all reminders',
        message: `${failed} hour(s) failed — you may have too many other reminders set on this device.`,
        tone: 'warning',
      });
    }
  };

  const toggleWaterReminders = async (val: boolean) => {
    setWaterEnabled(val);
    await persist({ waterEnabled: val });
    if (val) await scheduleWater(waterStart, waterEnd);
    else await cancelAllWater();
  };

  const onWaterStartChange = async (date?: Date) => {
    setActivePicker(null);
    if (!date) return;
    const h = date.getHours();
    setWaterStart(h);
    await persist({ waterStart: h });
    if (waterEnabled) await scheduleWater(h, waterEnd);
  };

  const onWaterEndChange = async (date?: Date) => {
    setActivePicker(null);
    if (!date) return;
    const h = date.getHours();
    setWaterEnd(h);
    await persist({ waterEnd: h });
    if (waterEnabled) await scheduleWater(waterStart, h);
  };

  // ───────── Test notification ─────────

  const sendTestNotification = async () => {
    const { status: currentStatus } = await Notifications.getPermissionsAsync();
    if (currentStatus !== 'granted') {
      const { status: newStatus } = await Notifications.requestPermissionsAsync();
      setPermStatus(newStatus as any);
      if (newStatus !== 'granted') {
        showNutrinoAlert({
          title: 'Notifications off',
          message: 'Allow notifications in your phone settings to receive Nutrino reminders.',
          tone: 'warning',
        });
        return;
      }
    }
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Nutrino test 🔔',
        body: 'Your reminders are working.',
        sound: true,
        priority: Notifications.AndroidNotificationPriority.MAX,
        vibrate: [0, 250, 250, 250],
        channelId: 'default',
      } as any,
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 5,
      } as any,
    });
    showNutrinoAlert({
      title: 'Test sent',
      message: 'A test notification will appear in 5 seconds. Minimize the app to see it.',
      tone: 'success',
      icon: 'notifications',
    });
  };

  // ───────── Theme ─────────

  const c = palette[theme];
  const bgColors = c.background;
  const textPrimary = c.textPrimary;
  const textSecondary = c.textSecondary;
  const cardBg = c.surface;
  const borderColor = c.border;
  const subtleBg = c.surfaceMuted;

  const pickerDate = (() => {
    const d = new Date();
    if (activePicker === 'water_start') { d.setHours(waterStart); d.setMinutes(0); return d; }
    if (activePicker === 'water_end')   { d.setHours(waterEnd);   d.setMinutes(0); return d; }
    if (activePicker && activePicker in mealTimes) {
      const t = mealTimes[activePicker as MealKey];
      d.setHours(t.hour); d.setMinutes(t.minute); return d;
    }
    return d;
  })();

  // Active reminder count for the header summary
  const activeCount = useMemo(() => {
    let n = 0;
    if (mealsEnabled) n += 3;                                         // breakfast / lunch / dinner
    if (waterEnabled) n += Math.max(1, waterEnd - waterStart + 1);     // hourly count
    if (streakAlertEnabled) n += 1;
    if (recapEnabled) n += 1;
    if (proteinNudgeEnabled) n += 1;
    if (weighInEnabled) n += 1 / 7;     // weekly → fractional daily
    if (mealPrepEnabled) n += 1 / 7;
    return Math.round(n);
  }, [mealsEnabled, waterEnabled, streakAlertEnabled, waterStart, waterEnd, recapEnabled, proteinNudgeEnabled, weighInEnabled, mealPrepEnabled]);

  const waterHours = Math.max(0, waterEnd - waterStart + 1);
  const totalActiveCategories = (mealsEnabled ? 1 : 0) + (waterEnabled ? 1 : 0) + (streakAlertEnabled ? 1 : 0);

  return (
    <LinearGradient colors={bgColors} style={styles.container} {...swipeHandlers}>
      <MeshGradientBackground />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: timeOfDayTint() }]} />
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 12 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ───────── Header ───────── */}
        <EntranceView>
          <View style={styles.headerBlock}>
            <View style={styles.headerTopRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.headerEyebrow, { color: palette.primary }]}>NOTIFICATIONS</Text>
                <Text style={[styles.headerTitle, {color: textPrimary}]}>Reminders</Text>
              </View>
              <View style={[styles.countPill, { backgroundColor: palette.primary + '18', borderColor: palette.primary + '40' }]}>
                <Ionicons name="notifications" size={14} color={palette.primary} style={{marginRight: 6}} />
                <Text style={[styles.countPillText, { color: palette.primary }]}>{activeCount}/day</Text>
              </View>
            </View>
            <Text style={[styles.subtext, {color: textSecondary}]}>
              Pick when Nutrino should nudge you. Reminders run on your phone — no internet required.
            </Text>
          </View>
        </EntranceView>

        {/* ───────── Permission warning (only if denied) ───────── */}
        {permStatus === 'denied' && (
          <EntranceView delay={40}>
            <View style={[styles.permWarning, { backgroundColor: isDark ? 'rgba(239,68,68,0.12)' : '#fef2f2', borderColor: isDark ? 'rgba(239,68,68,0.4)' : '#fecaca' }]}>
              <Ionicons name="alert-circle" size={20} color="#ef4444" style={{marginRight: 10}} />
              <View style={{flex: 1}}>
                <Text style={styles.permWarningTitle}>Notifications are off</Text>
                <Text style={[styles.permWarningBody, { color: isDark ? '#fca5a5' : '#991b1b' }]}>
                  Enable them in your phone's Settings to receive reminders.
                </Text>
              </View>
            </View>
          </EntranceView>
        )}

        {/* ───────── Status summary card ───────── */}
        <EntranceView delay={50}>
          <View style={[styles.summaryCard, {backgroundColor: cardBg, borderColor}]}>
            <View style={styles.summaryRow}>
              <View style={styles.summaryItem}>
                <Text style={[styles.summaryNum, { color: mealsEnabled ? '#3b82f6' : textSecondary }]}>{mealsEnabled ? '3' : '0'}</Text>
                <Text style={[styles.summaryLabel, { color: textSecondary }]}>Meals</Text>
              </View>
              <View style={[styles.summaryDivider, { backgroundColor: borderColor }]} />
              <View style={styles.summaryItem}>
                <Text style={[styles.summaryNum, { color: waterEnabled ? '#0d9488' : textSecondary }]}>{waterEnabled ? waterHours : 0}</Text>
                <Text style={[styles.summaryLabel, { color: textSecondary }]}>Water/day</Text>
              </View>
              <View style={[styles.summaryDivider, { backgroundColor: borderColor }]} />
              <View style={styles.summaryItem}>
                <Text style={[styles.summaryNum, { color: streakAlertEnabled ? '#f97316' : textSecondary }]}>{streakAlertEnabled ? '1' : '0'}</Text>
                <Text style={[styles.summaryLabel, { color: textSecondary }]}>Streak</Text>
              </View>
            </View>
            {totalActiveCategories === 0 && (
              <Text style={[styles.summaryHint, { color: textSecondary, borderTopColor: borderColor }]}>
                Turn on a reminder below to get started.
              </Text>
            )}
          </View>
        </EntranceView>

        {/* ───────── Section: MEALS ───────── */}
        <Text style={[styles.sectionLabel, { color: textSecondary }]}>MEAL REMINDERS</Text>

        <EntranceView delay={80}>
          <View style={[styles.settingCard, {backgroundColor: cardBg, borderColor, borderLeftWidth: mealsEnabled ? 4 : 1, borderLeftColor: mealsEnabled ? '#3b82f6' : borderColor}]}>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <View style={[styles.iconWrap, {backgroundColor: isDark ? 'rgba(59, 130, 246, 0.2)' : '#dbeafe'}]}>
                  <FontAwesome5 name="utensils" size={16} color="#3b82f6" />
                </View>
                <View style={{marginLeft: 14, flex: 1}}>
                  <Text style={[styles.settingName, {color: textPrimary}]}>Daily meal nudges</Text>
                  <Text style={[styles.settingDesc, {color: textSecondary}]}>
                    {mealsEnabled
                      ? `${fmt(mealTimes.breakfast.hour, mealTimes.breakfast.minute)} · ${fmt(mealTimes.lunch.hour, mealTimes.lunch.minute)} · ${fmt(mealTimes.dinner.hour, mealTimes.dinner.minute)}`
                      : 'Three nudges a day at the times you choose'}
                  </Text>
                </View>
              </View>
              <Switch
                value={mealsEnabled}
                onValueChange={toggleMealReminders}
                trackColor={{ false: isDark ? 'rgba(255,255,255,0.1)' : '#cbd5e1', true: '#93c5fd' }}
                thumbColor={mealsEnabled ? '#3b82f6' : (isDark ? '#94a3b8' : '#fff')}
                ios_backgroundColor={isDark ? 'rgba(255,255,255,0.1)' : '#cbd5e1'}
              />
            </View>

            {mealsEnabled && (
              <EntranceView offsetY={8} duration={280}>
                <View style={[styles.timeRow, {backgroundColor: subtleBg, borderColor}]}>
                  {(['breakfast', 'lunch', 'dinner'] as MealKey[]).map((key, idx) => (
                    <React.Fragment key={key}>
                      <PressableScale style={styles.timeCol} onPress={() => setActivePicker(key)}>
                        <Text style={styles.timeEmoji}>{MEAL_CONTENT[key].emoji}</Text>
                        <Text style={[styles.timeLabel, {color: textSecondary}]}>{key.charAt(0).toUpperCase() + key.slice(1)}</Text>
                        <Text style={[styles.timeValue, {color: textPrimary}]}>{fmt(mealTimes[key].hour, mealTimes[key].minute)}</Text>
                      </PressableScale>
                      {idx < 2 && <View style={[styles.timeSep, {backgroundColor: borderColor}]} />}
                    </React.Fragment>
                  ))}
                </View>
                <View style={styles.smartRow}>
                  <Ionicons name="sparkles" size={11} color="#10b981" style={{ marginRight: 5 }} />
                  <Text style={[styles.tapHint, { color: '#10b981', marginTop: 0 }]}>
                    Auto-skips meals you've already logged today
                  </Text>
                </View>
                <Text style={[styles.tapHint, { color: textSecondary }]}>Tap a time to change it</Text>
              </EntranceView>
            )}
          </View>
        </EntranceView>

        {/* ───────── Section: HYDRATION ───────── */}
        <Text style={[styles.sectionLabel, { color: textSecondary, marginTop: 26 }]}>HYDRATION</Text>

        <EntranceView delay={120}>
          <View style={[styles.settingCard, {backgroundColor: cardBg, borderColor, borderLeftWidth: waterEnabled ? 4 : 1, borderLeftColor: waterEnabled ? '#14b8a6' : borderColor}]}>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <View style={[styles.iconWrap, {backgroundColor: isDark ? 'rgba(20, 184, 166, 0.2)' : '#ccfbf1'}]}>
                  <FontAwesome5 name="tint" size={16} color="#0d9488" />
                </View>
                <View style={{marginLeft: 14, flex: 1}}>
                  <Text style={[styles.settingName, {color: textPrimary}]}>Hourly water</Text>
                  <Text style={[styles.settingDesc, {color: textSecondary}]}>
                    {waterEnabled
                      ? `${waterHours} reminders · ${fmt(waterStart, 0)} → ${fmt(waterEnd, 0)}`
                      : 'Hourly nudge during your active hours'}
                  </Text>
                </View>
              </View>
              <Switch
                value={waterEnabled}
                onValueChange={toggleWaterReminders}
                trackColor={{ false: isDark ? 'rgba(255,255,255,0.1)' : '#cbd5e1', true: '#5eead4' }}
                thumbColor={waterEnabled ? '#14b8a6' : (isDark ? '#94a3b8' : '#fff')}
                ios_backgroundColor={isDark ? 'rgba(255,255,255,0.1)' : '#cbd5e1'}
              />
            </View>

            {waterEnabled && (
              <EntranceView offsetY={8} duration={280}>
                <View style={[styles.timeRow, {backgroundColor: subtleBg, borderColor}]}>
                  <PressableScale style={styles.timeCol} onPress={() => setActivePicker('water_start')}>
                    <Ionicons name="sunny-outline" size={20} color="#0d9488" style={{marginBottom: 4}} />
                    <Text style={[styles.timeLabel, {color: textSecondary}]}>Start</Text>
                    <Text style={[styles.timeValue, {color: textPrimary}]}>{fmt(waterStart, 0)}</Text>
                  </PressableScale>
                  <View style={[styles.timeSep, {backgroundColor: borderColor}]} />
                  <PressableScale style={styles.timeCol} onPress={() => setActivePicker('water_end')}>
                    <Ionicons name="moon-outline" size={20} color="#0d9488" style={{marginBottom: 4}} />
                    <Text style={[styles.timeLabel, {color: textSecondary}]}>End</Text>
                    <Text style={[styles.timeValue, {color: textPrimary}]}>{fmt(waterEnd, 0)}</Text>
                  </PressableScale>
                </View>
                <View style={styles.quietRow}>
                  <Ionicons name="moon" size={11} color={textSecondary} style={{marginRight: 5}} />
                  <Text style={[styles.tapHint, { color: textSecondary, marginTop: 0 }]}>
                    {waterStart <= waterEnd
                      ? `Quiet hours: ${fmt(waterEnd, 0)} → ${fmt(waterStart, 0)} (no nudges)`
                      : `Overnight window: ${fmt(waterStart, 0)} → ${fmt(waterEnd, 0)} next day`}
                  </Text>
                </View>
                <View style={styles.smartRow}>
                  <Ionicons name="sparkles" size={11} color="#10b981" style={{ marginRight: 5 }} />
                  <Text style={[styles.tapHint, { color: '#10b981', marginTop: 0 }]}>
                    Auto-stops once you've hit your daily water goal
                  </Text>
                </View>
              </EntranceView>
            )}
          </View>
        </EntranceView>

        {/* ───────── Section: STREAK ───────── */}
        <Text style={[styles.sectionLabel, { color: textSecondary, marginTop: 26 }]}>MOTIVATION</Text>

        <EntranceView delay={150}>
          <View style={[styles.settingCard, {backgroundColor: cardBg, borderColor, borderLeftWidth: streakAlertEnabled ? 4 : 1, borderLeftColor: streakAlertEnabled ? '#f97316' : borderColor}]}>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <View style={[styles.iconWrap, {backgroundColor: isDark ? 'rgba(249,115,22,0.2)' : '#ffedd5'}]}>
                  <FontAwesome5 name="fire" size={16} color={'#f97316'} solid />
                </View>
                <View style={{marginLeft: 14, flex: 1}}>
                  <Text style={[styles.settingName, {color: textPrimary}]}>Don't break your streak</Text>
                  <Text style={[styles.settingDesc, {color: textSecondary}]}>Daily 8 PM nudge if you haven't logged yet</Text>
                </View>
              </View>
              <Switch
                value={streakAlertEnabled}
                onValueChange={toggleStreakAlert}
                trackColor={{ false: isDark ? 'rgba(255,255,255,0.1)' : '#cbd5e1', true: '#fdba74' }}
                thumbColor={streakAlertEnabled ? '#f97316' : (isDark ? '#94a3b8' : '#fff')}
                ios_backgroundColor={isDark ? 'rgba(255,255,255,0.1)' : '#cbd5e1'}
              />
            </View>
            {streakAlertEnabled && (
              <View style={styles.smartRow}>
                <Ionicons name="sparkles" size={11} color="#10b981" style={{ marginRight: 5 }} />
                <Text style={[styles.tapHint, { color: '#10b981', marginTop: 0 }]}>
                  Auto-skips if you've already logged today
                </Text>
              </View>
            )}
          </View>
        </EntranceView>

        {/* ───────── Section: HABITS ───────── */}
        <Text style={[styles.sectionLabel, { color: textSecondary, marginTop: 26 }]}>HABITS</Text>

        {/* Nightly recap */}
        <EntranceView delay={170}>
          <View style={[styles.settingCard, {backgroundColor: cardBg, borderColor, borderLeftWidth: recapEnabled ? 4 : 1, borderLeftColor: recapEnabled ? '#a855f7' : borderColor, marginBottom: 12}]}>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <View style={[styles.iconWrap, {backgroundColor: isDark ? 'rgba(168,85,247,0.2)' : '#ede9fe'}]}>
                  <Ionicons name="moon" size={16} color={'#a855f7'} />
                </View>
                <View style={{marginLeft: 14, flex: 1}}>
                  <Text style={[styles.settingName, {color: textPrimary}]}>Nightly recap</Text>
                  <Text style={[styles.settingDesc, {color: textSecondary}]}>Daily 9:30 PM — see how today went</Text>
                </View>
              </View>
              <Switch value={recapEnabled} onValueChange={toggleRecap}
                trackColor={{ false: isDark ? 'rgba(255,255,255,0.1)' : '#cbd5e1', true: '#c4b5fd' }}
                thumbColor={recapEnabled ? '#a855f7' : (isDark ? '#94a3b8' : '#fff')}
                ios_backgroundColor={isDark ? 'rgba(255,255,255,0.1)' : '#cbd5e1'} />
            </View>
          </View>
        </EntranceView>

        {/* Protein-pace nudge */}
        <EntranceView delay={185}>
          <View style={[styles.settingCard, {backgroundColor: cardBg, borderColor, borderLeftWidth: proteinNudgeEnabled ? 4 : 1, borderLeftColor: proteinNudgeEnabled ? '#14b8a6' : borderColor, marginBottom: 12}]}>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <View style={[styles.iconWrap, {backgroundColor: isDark ? 'rgba(20,184,166,0.2)' : '#ccfbf1'}]}>
                  <FontAwesome5 name="dumbbell" size={14} color={'#14b8a6'} />
                </View>
                <View style={{marginLeft: 14, flex: 1}}>
                  <Text style={[styles.settingName, {color: textPrimary}]}>Protein check-in</Text>
                  <Text style={[styles.settingDesc, {color: textSecondary}]}>Daily 7 PM — hit your protein before bed</Text>
                </View>
              </View>
              <Switch value={proteinNudgeEnabled} onValueChange={toggleProteinNudge}
                trackColor={{ false: isDark ? 'rgba(255,255,255,0.1)' : '#cbd5e1', true: '#5eead4' }}
                thumbColor={proteinNudgeEnabled ? '#14b8a6' : (isDark ? '#94a3b8' : '#fff')}
                ios_backgroundColor={isDark ? 'rgba(255,255,255,0.1)' : '#cbd5e1'} />
            </View>
            {proteinNudgeEnabled && (
              <View style={styles.smartRow}>
                <Ionicons name="sparkles" size={11} color="#10b981" style={{ marginRight: 5 }} />
                <Text style={[styles.tapHint, { color: '#10b981', marginTop: 0 }]}>
                  Auto-skips if you've already hit your protein target
                </Text>
              </View>
            )}
          </View>
        </EntranceView>

        {/* Weekly weigh-in */}
        <EntranceView delay={200}>
          <View style={[styles.settingCard, {backgroundColor: cardBg, borderColor, borderLeftWidth: weighInEnabled ? 4 : 1, borderLeftColor: weighInEnabled ? '#0ea5e9' : borderColor, marginBottom: 12}]}>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <View style={[styles.iconWrap, {backgroundColor: isDark ? 'rgba(14,165,233,0.2)' : '#e0f2fe'}]}>
                  <FontAwesome5 name="weight" size={14} color={'#0ea5e9'} />
                </View>
                <View style={{marginLeft: 14, flex: 1}}>
                  <Text style={[styles.settingName, {color: textPrimary}]}>Weekly weigh-in</Text>
                  <Text style={[styles.settingDesc, {color: textSecondary}]}>Sunday 8 AM — track your weekly trend</Text>
                </View>
              </View>
              <Switch value={weighInEnabled} onValueChange={toggleWeighIn}
                trackColor={{ false: isDark ? 'rgba(255,255,255,0.1)' : '#cbd5e1', true: '#7dd3fc' }}
                thumbColor={weighInEnabled ? '#0ea5e9' : (isDark ? '#94a3b8' : '#fff')}
                ios_backgroundColor={isDark ? 'rgba(255,255,255,0.1)' : '#cbd5e1'} />
            </View>
          </View>
        </EntranceView>

        {/* Meal-prep day */}
        <EntranceView delay={215}>
          <View style={[styles.settingCard, {backgroundColor: cardBg, borderColor, borderLeftWidth: mealPrepEnabled ? 4 : 1, borderLeftColor: mealPrepEnabled ? '#84cc16' : borderColor}]}>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <View style={[styles.iconWrap, {backgroundColor: isDark ? 'rgba(132,204,22,0.2)' : '#ecfccb'}]}>
                  <FontAwesome5 name="utensil-spoon" size={14} color={'#65a30d'} />
                </View>
                <View style={{marginLeft: 14, flex: 1}}>
                  <Text style={[styles.settingName, {color: textPrimary}]}>Meal-prep Sunday</Text>
                  <Text style={[styles.settingDesc, {color: textSecondary}]}>Sunday 4 PM — set your week up for success</Text>
                </View>
              </View>
              <Switch value={mealPrepEnabled} onValueChange={toggleMealPrep}
                trackColor={{ false: isDark ? 'rgba(255,255,255,0.1)' : '#cbd5e1', true: '#bef264' }}
                thumbColor={mealPrepEnabled ? '#65a30d' : (isDark ? '#94a3b8' : '#fff')}
                ios_backgroundColor={isDark ? 'rgba(255,255,255,0.1)' : '#cbd5e1'} />
            </View>
          </View>
        </EntranceView>

        {/* ───────── Test notification ───────── */}
        <EntranceView delay={200}>
          <PressableScale
            style={[styles.diagnosticBtn, {backgroundColor: isDark ? 'rgba(59, 130, 246, 0.1)' : '#eff6ff', borderColor: isDark ? 'rgba(59, 130, 246, 0.4)' : '#bfdbfe'}]}
            onPress={sendTestNotification}
          >
            <Ionicons name="paper-plane-outline" size={16} color="#3b82f6" style={{marginRight: 10}} />
            <Text style={styles.diagnosticText}>Send test notification</Text>
          </PressableScale>
          <Text style={[styles.tapHint, { color: textSecondary, marginTop: 8, textAlign: 'center' }]}>
            Verify everything's working. Arrives in ~5 seconds.
          </Text>
        </EntranceView>

        <View style={{height: 60}}/>
      </ScrollView>

      {activePicker && (
        <DateTimePicker
          value={pickerDate}
          mode="time"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          minuteInterval={5}
          onChange={(_, d) => {
            if (activePicker === 'water_start') return onWaterStartChange(d);
            if (activePicker === 'water_end')   return onWaterEndChange(d);
            return onMealTimeChange(activePicker as MealKey, d);
          }}
        />
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 20 },

  // ───────── Header ─────────
  headerBlock: { marginTop: 8, marginBottom: 18 },
  headerTopRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  headerEyebrow: { fontSize: 11, fontWeight: '900', letterSpacing: 1.5, marginBottom: 6 },
  headerTitle: { fontSize: 36, fontWeight: '900', letterSpacing: -1 },
  subtext: { fontSize: 14, marginTop: 8, lineHeight: 21, fontWeight: '500' },
  countPill: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: 100, borderWidth: 1,
    marginTop: 6,
  },
  countPillText: { fontSize: 12, fontWeight: '900', letterSpacing: 0.3 },

  // ───────── Permission warning ─────────
  permWarning: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 14,
  },
  permWarningTitle: { fontSize: 13, fontWeight: '900', color: '#ef4444' },
  permWarningBody: { fontSize: 12, fontWeight: '600', marginTop: 2, lineHeight: 17 },

  // ───────── Summary card ─────────
  summaryCard: {
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
    marginBottom: 8,
  },
  summaryRow: { flexDirection: 'row', alignItems: 'center' },
  summaryItem: { flex: 1, alignItems: 'center' },
  summaryNum: { fontSize: 24, fontWeight: '900', letterSpacing: -0.5 },
  summaryLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase', marginTop: 2 },
  summaryDivider: { width: 1, height: 32 },
  summaryHint: {
    fontSize: 12, fontWeight: '500', textAlign: 'center',
    marginTop: 14, paddingTop: 12, borderTopWidth: 1,
  },

  // ───────── Section labels ─────────
  sectionLabel: {
    fontSize: 11, fontWeight: '900', letterSpacing: 1.5,
    marginTop: 22, marginBottom: 10, paddingHorizontal: 4,
  },

  // ───────── Setting cards ─────────
  settingCard: {
    borderRadius: 20,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.07,
    shadowRadius: 12,
    elevation: 3,
    borderWidth: 1,
  },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  settingInfo: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  iconWrap: { padding: 11, borderRadius: 14 },
  settingName: { fontSize: 16, fontWeight: '800', marginBottom: 3 },
  settingDesc: { fontSize: 12, fontWeight: '500', lineHeight: 17 },

  // ───────── Time picker rows ─────────
  timeRow: {
    flexDirection: 'row', borderRadius: 14, marginTop: 14,
    paddingVertical: 14, borderWidth: 1,
  },
  timeCol: { flex: 1, alignItems: 'center', paddingVertical: 4 },
  timeSep: { width: 1, marginVertical: 4 },
  timeEmoji: { fontSize: 18, marginBottom: 4 },
  timeLabel: { fontSize: 10, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 },
  timeValue: { fontSize: 15, fontWeight: '800' },
  tapHint: { fontSize: 11, fontWeight: '600', marginTop: 8, textAlign: 'center', fontStyle: 'italic' },
  quietRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 8 },
  /** "Smart skip enabled" hint row — used wherever a reminder is now
   *  auto-suppressed by the notification handler (water, meals, streak,
   *  protein). Tells the user why they might NOT see a notification. */
  smartRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 6 },

  // ───────── Test button ─────────
  diagnosticBtn: {
    marginTop: 22, padding: 14, borderRadius: 14,
    borderWidth: 1, flexDirection: 'row',
    justifyContent: 'center', alignItems: 'center',
  },
  diagnosticText: { color: '#3b82f6', fontSize: 13, fontWeight: '800', letterSpacing: 0.3 },
});
