import React, { useState, useEffect, useContext, useCallback } from 'react';
import { View, Text, StyleSheet, Switch, ScrollView, TouchableOpacity, Alert, Platform } from 'react-native';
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

const MEAL_CONTENT: Record<MealKey, { title: string; body: string }> = {
  breakfast: { title: 'Breakfast time 🍳', body: 'Start the day with a balanced meal.' },
  lunch:     { title: 'Lunch time 🥗',     body: 'Refuel for the afternoon.' },
  dinner:    { title: 'Dinner time 🌙',    body: 'Wrap up the day with a balanced plate.' },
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
  const insets = useSafeAreaInsets();
  const swipeHandlers = useSwipeBetweenTabs(3); // Reminders = tab 3

  useFocusEffect(useCallback(() => { loadSettings(); }, []));
  useEffect(() => { checkPermissions(); }, []);

  const loadSettings = async () => {
    const s = await getSettings();
    if (s.mealsEnabled !== undefined) setMealsEnabled(s.mealsEnabled);
    if (s.waterEnabled !== undefined) setWaterEnabled(s.waterEnabled);
    if (s.streakAlertEnabled !== undefined) setStreakAlertEnabled(s.streakAlertEnabled);
    if (s.mealTimes) setMealTimes({ ...DEFAULT_MEAL_TIMES, ...s.mealTimes });
    if (typeof s.waterStart === 'number') setWaterStart(s.waterStart);
    if (typeof s.waterEnd === 'number') setWaterEnd(s.waterEnd);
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
    if (status !== 'granted') await Notifications.requestPermissionsAsync();
  };

  // ───────── Meal scheduling ─────────

  const scheduleMeals = async (times: Record<MealKey, MealTime>) => {
    for (const key of ['breakfast', 'lunch', 'dinner'] as MealKey[]) {
      const id = `meal_${key}`;
      await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
      const t = times[key];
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
    const hi = Math.max(lo, Math.min(23, end));
    for (let h = lo; h <= hi; h++) {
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
      if (newStatus !== 'granted') {
        Alert.alert('Notifications off', 'Allow notifications in your phone settings to receive reminders.');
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
    Alert.alert('Test sent', 'A test notification will appear in 5 seconds. Minimize the app to see it.');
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

  return (
    <LinearGradient colors={bgColors} style={styles.container} {...swipeHandlers}>
      <ScrollView contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 12 }]}>
        <EntranceView>
          <View style={styles.headerBlock}>
            <Text style={[styles.headerTitle, {color: textPrimary}]}>Reminders</Text>
            <Text style={[styles.subtext, {color: textSecondary}]}>Pick when Nutrino should nudge you about meals and water.</Text>
          </View>
        </EntranceView>

        <EntranceView delay={60}>
        {/* Meals */}
        <View style={[styles.settingCard, {backgroundColor: cardBg, borderColor}]}>
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <View style={[styles.iconWrap, {backgroundColor: isDark ? 'rgba(59, 130, 246, 0.2)' : '#e0f2fe'}]}>
                <FontAwesome5 name="utensils" size={16} color="#3b82f6" />
              </View>
              <View style={{marginLeft: 15, flex: 1}}>
                <Text style={[styles.settingName, {color: textPrimary}]}>Meal reminders</Text>
                <Text style={[styles.settingDesc, {color: textSecondary}]}>Daily nudges at the times you choose</Text>
              </View>
            </View>
            <Switch
              value={mealsEnabled}
              onValueChange={toggleMealReminders}
              trackColor={{ false: isDark ? 'rgba(255,255,255,0.1)' : '#cbd5e1', true: '#93c5fd' }}
              thumbColor={mealsEnabled ? '#3b82f6' : (isDark ? '#94a3b8' : '#fff')}
            />
          </View>

          {mealsEnabled && (
            <EntranceView offsetY={8} duration={280}>
              <View style={[styles.timeRow, {backgroundColor: subtleBg, borderColor}]}>
                {(['breakfast', 'lunch', 'dinner'] as MealKey[]).map((key, idx) => (
                  <React.Fragment key={key}>
                    <TouchableOpacity style={styles.timeCol} onPress={() => setActivePicker(key)}>
                      <Text style={[styles.timeLabel, {color: textSecondary}]}>{key.charAt(0).toUpperCase() + key.slice(1)}</Text>
                      <Text style={[styles.timeValue, {color: textPrimary}]}>{fmt(mealTimes[key].hour, mealTimes[key].minute)}</Text>
                    </TouchableOpacity>
                    {idx < 2 && <View style={[styles.timeSep, {backgroundColor: borderColor}]} />}
                  </React.Fragment>
                ))}
              </View>
            </EntranceView>
          )}
        </View>
        </EntranceView>

        <EntranceView delay={120}>
        {/* Water */}
        <View style={[styles.settingCard, {backgroundColor: cardBg, borderColor, marginTop: 15}]}>
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <View style={[styles.iconWrap, {backgroundColor: isDark ? 'rgba(20, 184, 166, 0.2)' : '#ccfbf1'}]}>
                <FontAwesome5 name="tint" size={16} color="#0d9488" />
              </View>
              <View style={{marginLeft: 15, flex: 1}}>
                <Text style={[styles.settingName, {color: textPrimary}]}>Hourly water</Text>
                <Text style={[styles.settingDesc, {color: textSecondary}]}>Hourly nudge during your active hours</Text>
              </View>
            </View>
            <Switch
              value={waterEnabled}
              onValueChange={toggleWaterReminders}
              trackColor={{ false: isDark ? 'rgba(255,255,255,0.1)' : '#cbd5e1', true: '#5eead4' }}
              thumbColor={waterEnabled ? '#14b8a6' : (isDark ? '#94a3b8' : '#fff')}
            />
          </View>

          {waterEnabled && (
            <EntranceView offsetY={8} duration={280}>
              <View style={[styles.timeRow, {backgroundColor: subtleBg, borderColor}]}>
                <TouchableOpacity style={styles.timeCol} onPress={() => setActivePicker('water_start')}>
                  <Text style={[styles.timeLabel, {color: textSecondary}]}>Start</Text>
                  <Text style={[styles.timeValue, {color: textPrimary}]}>{fmt(waterStart, 0)}</Text>
                </TouchableOpacity>
                <View style={[styles.timeSep, {backgroundColor: borderColor}]} />
                <TouchableOpacity style={styles.timeCol} onPress={() => setActivePicker('water_end')}>
                  <Text style={[styles.timeLabel, {color: textSecondary}]}>End</Text>
                  <Text style={[styles.timeValue, {color: textPrimary}]}>{fmt(waterEnd, 0)}</Text>
                </TouchableOpacity>
              </View>
            </EntranceView>
          )}
        </View>
        </EntranceView>

        {/* Streak-at-risk: 8 PM daily nudge */}
        <EntranceView delay={150}>
        <View style={[styles.settingCard, {backgroundColor: cardBg, borderColor, marginTop: 15}]}>
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <View style={[styles.iconWrap, {backgroundColor: isDark ? 'rgba(249,115,22,0.2)' : '#fed7aa'}]}>
                <FontAwesome5 name="fire" size={16} color={'#f97316'} solid />
              </View>
              <View style={{marginLeft: 15, flex: 1}}>
                <Text style={[styles.settingName, {color: textPrimary}]}>Don't break your streak</Text>
                <Text style={[styles.settingDesc, {color: textSecondary}]}>Daily 8 PM nudge to log if you haven't already</Text>
              </View>
            </View>
            <Switch
              value={streakAlertEnabled}
              onValueChange={toggleStreakAlert}
              trackColor={{ false: isDark ? 'rgba(255,255,255,0.1)' : '#cbd5e1', true: '#fdba74' }}
              thumbColor={streakAlertEnabled ? '#f97316' : (isDark ? '#94a3b8' : '#fff')}
            />
          </View>
        </View>
        </EntranceView>

        <EntranceView delay={210}>
        <PressableScale
          style={[styles.diagnosticBtn, {backgroundColor: isDark ? 'rgba(59, 130, 246, 0.1)' : '#eff6ff', borderColor: isDark ? 'rgba(59, 130, 246, 0.4)' : '#bfdbfe'}]}
          onPress={sendTestNotification}
        >
          <Ionicons name="notifications-outline" size={16} color="#3b82f6" style={{marginRight: 10}} />
          <Text style={styles.diagnosticText}>Send a test notification</Text>
        </PressableScale>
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
  headerBlock: { marginTop: 15, marginBottom: 25 },
  headerTitle: { fontSize: 36, fontWeight: '900', letterSpacing: -1 },
  subtext: { fontSize: 15, marginTop: 8, lineHeight: 22, fontWeight: '500' },

  settingCard: { borderRadius: 24, padding: 20, shadowColor: '#000', shadowOffset: { width:0, height: 8 }, shadowOpacity: 0.1, shadowRadius: 15, elevation: 4, borderWidth: 1 },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
  settingInfo: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  iconWrap: { padding: 12, borderRadius: 16 },
  settingName: { fontSize: 17, fontWeight: '800', marginBottom: 4 },
  settingDesc: { fontSize: 13, fontWeight: '500' },

  timeRow: { flexDirection: 'row', borderRadius: 16, marginTop: 14, paddingVertical: 14, borderWidth: 1 },
  timeCol: { flex: 1, alignItems: 'center', paddingVertical: 4 },
  timeSep: { width: 1, marginVertical: 4 },
  timeLabel: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 },
  timeValue: { fontSize: 16, fontWeight: '800' },

  diagnosticBtn: { marginTop: 20, padding: 15, borderRadius: 16, borderWidth: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  diagnosticText: { color: '#3b82f6', fontSize: 14, fontWeight: '700' },
});
