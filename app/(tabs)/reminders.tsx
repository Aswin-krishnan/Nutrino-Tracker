import React, { useState, useEffect, useContext } from 'react';
import { View, Text, StyleSheet, Switch, ScrollView, TouchableOpacity, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { FontAwesome5 } from '@expo/vector-icons';
import { addWaterToLog, getDailyLog, saveSettings, getSettings } from '../../src/utils/storage';
import { getLocalDateString } from '../../src/utils/date';
import { LinearGradient } from 'expo-linear-gradient';
import { ThemeContext } from '../../src/context/ThemeContext';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

// Note: Notification handler is globally defined in _layout.tsx

export default function RemindersScreen() {
  const { theme } = useContext(ThemeContext);
  const isDark = theme === 'dark';

  const [waterGlasses, setWaterGlasses] = useState(0);
  const [mealsEnabled, setMealsEnabled] = useState(false);
  const [waterEnabled, setWaterEnabled] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadWater();
      loadSettings();
    }, [])
  );

  useEffect(() => {
    checkPermissions();
  }, []);

  const loadSettings = async () => {
    const settings = await getSettings();
    if (settings.mealsEnabled !== undefined) setMealsEnabled(settings.mealsEnabled);
    if (settings.waterEnabled !== undefined) setWaterEnabled(settings.waterEnabled);
  };

  const loadWater = async () => {
    const date = getLocalDateString();
    const log = await getDailyLog(date);
    if (log && log.waterIntake !== undefined) {
      setWaterGlasses(log.waterIntake);
    }
  };

  const checkPermissions = async () => {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      await Notifications.requestPermissionsAsync();
    }
  };

  const logWater = async () => {
    try {
      const date = getLocalDateString();
      await addWaterToLog(date, 1);
      setWaterGlasses(prev => prev + 1);
    } catch (e: any) {
      Alert.alert('Hydration Log', 'Unable to log water at this moment. Please try again.');
    }
  };

  const removeWater = async () => {
    try {
      if (waterGlasses <= 0) return;
      const date = getLocalDateString();
      await addWaterToLog(date, -1);
      setWaterGlasses(prev => Math.max(0, prev - 1));
    } catch (e: any) {
      Alert.alert('Hydration Log', 'Unable to remove water entry. Please try again.');
    }
  };

   const toggleMealReminders = async (val: boolean) => {
    setMealsEnabled(val);
    const s = await getSettings();
    await saveSettings({ ...s, mealsEnabled: val });
    if (val) {
      // Breakfast
      await Notifications.scheduleNotificationAsync({
        identifier: 'meal_breakfast',
        content: { 
          title: "Nutrino: Breakfast Time 🍳", 
          body: "Kickstart your metabolism with a healthy meal!",
          sound: true,
          priority: Notifications.AndroidNotificationPriority.MAX,
          channelId: 'default',
        },
        trigger: { 
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: 8, 
          minute: 0, 
        } as any,
      });
      // Lunch
      await Notifications.scheduleNotificationAsync({
        identifier: 'meal_lunch',
        content: { 
          title: "Nutrino: Midday Fuel 🥗", 
          body: "Time for lunch. Refuel for the afternoon!",
          sound: true,
          priority: Notifications.AndroidNotificationPriority.MAX,
          channelId: 'default',
        },
        trigger: { 
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: 13, 
          minute: 0, 
        } as any,
      });
      // Dinner
      await Notifications.scheduleNotificationAsync({
        identifier: 'meal_dinner',
        content: { 
          title: "Nutrino: Evening Meal 🌙", 
          body: "Keep it balanced for optimal recovery tonight.",
          sound: true,
          priority: Notifications.AndroidNotificationPriority.MAX,
          channelId: 'default',
        },
        trigger: { 
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: 20, 
          minute: 0, 
        } as any,
      });
      Alert.alert('Reminders Set', 'Meal notifications are scheduled (8AM, 1PM, 8PM). Ensure your phone volume is up for the "ding" sound!');
    } else {
      await Notifications.cancelScheduledNotificationAsync('meal_breakfast');
      await Notifications.cancelScheduledNotificationAsync('meal_lunch');
      await Notifications.cancelScheduledNotificationAsync('meal_dinner');
    }
  };

  const sendTestNotification = async () => {
    try {
      const { status: currentStatus } = await Notifications.getPermissionsAsync();
      if (currentStatus !== 'granted') {
        const { status: newStatus } = await Notifications.requestPermissionsAsync();
        if (newStatus !== 'granted') {
          Alert.alert('Permissions Required', 'Nutrino needs notification permissions to send alerts. Please enable them in your phone settings.');
          return;
        }
      }

      await Notifications.scheduleNotificationAsync({
        content: {
          title: "Nutrino Test Alert 🔔",
          body: "Great! Your notification system is working perfectly.",
          sound: true,
          priority: Notifications.AndroidNotificationPriority.MAX,
          vibrate: [0, 250, 250, 250],
          channelId: 'default',
        },
        trigger: { 
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: 5,
        } as any,
      });
      Alert.alert('Diagnostic Sent', 'Minimize the app now. A test alert will pop up in 5 seconds.');
    } catch (e: any) {
      Alert.alert('Alert Error', 'Nutrino could not reach the notification system. Please check app permissions and battery saver settings.');
    }
  };

  const toggleWaterReminders = async (val: boolean) => {
    setWaterEnabled(val);
    const s = await getSettings();
    await saveSettings({ ...s, waterEnabled: val });
    if (val) {
      await Notifications.scheduleNotificationAsync({
        identifier: 'water_hourly',
        content: { 
          title: "Nutrino: Hydration! 💧", 
          body: "Time to sip some water and stay energized.",
          sound: true,
          priority: Notifications.AndroidNotificationPriority.MAX,
          channelId: 'default',
        },
        trigger: { 
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: 3600, 
          repeats: true 
        } as any,
      });
      Alert.alert('Hydration Active', 'We will remind you every hour to drink water.');
    } else {
      await Notifications.cancelScheduledNotificationAsync('water_hourly');
    }
  };

  const bgColors = (isDark ? ['#050811', '#0f172a', '#1e293b'] : ['#f0fdfa', '#f8fafc', '#e2e8f0']) as readonly [string, string, ...string[]];
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';
  const cardBg = isDark ? 'rgba(30, 41, 59, 0.6)' : '#fff';
  const borderColor = isDark ? 'rgba(255,255,255,0.05)' : '#cbd5e1';

  return (
    <LinearGradient colors={bgColors} style={styles.container}>
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.headerBlock}>
          <Text style={[styles.headerTitle, {color: textPrimary}]}>System Alerts</Text>
          <Text style={[styles.subtext, {color: textSecondary}]}>Configure your localized push notifications array.</Text>
        </View>

        <LinearGradient
          colors={['#1e3a8a', '#2563eb', '#3b82f6']}
          start={{x: 0, y: 0}}
          end={{x: 1, y: 1}}
          style={styles.waterCard}
        >
          <View style={styles.waterHeader}>
            <FontAwesome5 name="tint" size={24} color="#93c5fd" />
            <Text style={styles.waterTitle}>Water Tracker</Text>
          </View>
          <Text style={styles.waterValue}>{waterGlasses} <Text style={styles.waterLabel}>Glasses Logged</Text></Text>
          
          <View style={styles.waterActionRow}>
            <TouchableOpacity style={[styles.logWaterBtn, styles.removeWaterBtn]} onPress={removeWater}>
              <Text style={[styles.logWaterBtnText, styles.removeWaterBtnText]}>REMOVE (-)</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.logWaterBtn, {backgroundColor: '#fff'}]} onPress={logWater}>
              <Text style={[styles.logWaterBtnText, {color: '#1d4ed8'}]}>ADD (+)</Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>

        <Text style={[styles.sectionHeader, {color: textSecondary}]}>Configurations</Text>

        <View style={[styles.settingCard, {backgroundColor: cardBg, borderColor}]}>
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <View style={[styles.iconWrap, {backgroundColor: isDark ? 'rgba(59, 130, 246, 0.2)' : '#e0f2fe'}]}>
                <FontAwesome5 name="utensils" size={16} color="#3b82f6" />
              </View>
              <View style={{marginLeft: 15}}>
                <Text style={[styles.settingName, {color: textPrimary}]}>Daily Meals</Text>
                <Text style={[styles.settingDesc, {color: textSecondary}]}>Alerts at 8AM, 1PM, and 8PM</Text>
              </View>
            </View>
            <Switch 
              value={mealsEnabled} 
              onValueChange={toggleMealReminders} 
              trackColor={{ false: isDark ? 'rgba(255,255,255,0.1)' : '#cbd5e1', true: '#93c5fd' }}
              thumbColor={mealsEnabled ? '#3b82f6' : (isDark ? '#94a3b8' : '#fff')}
            />
          </View>

          <View style={[styles.divider, {backgroundColor: borderColor}]} />

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <View style={[styles.iconWrap, {backgroundColor: isDark ? 'rgba(20, 184, 166, 0.2)' : '#ccfbf1'}]}>
                <FontAwesome5 name="clock" size={16} color="#0d9488" />
              </View>
              <View style={{marginLeft: 15}}>
                <Text style={[styles.settingName, {color: textPrimary}]}>Hourly Water</Text>
                <Text style={[styles.settingDesc, {color: textSecondary}]}>Remind to sip every 60 mins</Text>
              </View>
            </View>
            <Switch 
              value={waterEnabled} 
              onValueChange={toggleWaterReminders} 
              trackColor={{ false: isDark ? 'rgba(255,255,255,0.1)' : '#cbd5e1', true: '#5eead4' }}
              thumbColor={waterEnabled ? '#14b8a6' : (isDark ? '#94a3b8' : '#fff')}
            />
          </View>

          <View style={[styles.divider, {backgroundColor: borderColor}]} />

          <TouchableOpacity 
            style={[styles.diagnosticBtn, {backgroundColor: isDark ? 'rgba(59, 130, 246, 0.1)' : '#eff6ff', borderColor: isDark ? 'rgba(59, 130, 246, 0.4)' : '#bfdbfe'}]}
            onPress={sendTestNotification}
          >
             <FontAwesome5 name="vial" size={14} color="#3b82f6" style={{marginRight: 10}} />
             <Text style={styles.diagnosticText}>SEND TEST ALERT (5 SEC)</Text>
          </TouchableOpacity>
        </View>

        <View style={{height: 60}}/>
      </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 20 },
  headerBlock: { marginTop: 15, marginBottom: 25 },
  headerTitle: { fontSize: 36, fontWeight: '900', letterSpacing: -1 },
  subtext: { fontSize: 15, marginTop: 8, lineHeight: 22, fontWeight: '500' },
  
  waterCard: { borderRadius: 24, padding: 25, marginBottom: 30, shadowColor: '#1d4ed8', shadowOffset: { width:0, height: 12 }, shadowOpacity: 0.35, shadowRadius: 20, elevation: 10, alignItems: 'center' },
  waterHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
  waterTitle: { color: '#bfdbfe', fontSize: 16, fontWeight: '800', marginLeft: 10, letterSpacing: 1, textTransform: 'uppercase' },
  waterValue: { color: '#fff', fontSize: 48, fontWeight: '900', marginBottom: 20, letterSpacing: -2 },
  waterLabel: { fontSize: 18, fontWeight: '600', color: '#bfdbfe', letterSpacing: 0 },
  waterActionRow: { flexDirection: 'row', gap: 10, width: '100%' },
  logWaterBtn: { paddingVertical: 16, borderRadius: 16, flex: 1, alignItems: 'center' },
  logWaterBtnText: { fontSize: 12, fontWeight: '900', letterSpacing: 0.5 },
  removeWaterBtn: { backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)' },
  removeWaterBtnText: { color: '#fff' },

  sectionHeader: { fontSize: 16, fontWeight: '800', marginBottom: 15, marginLeft: 5, letterSpacing: 1, textTransform: 'uppercase' },
  settingCard: { borderRadius: 24, padding: 20, shadowColor: '#000', shadowOffset: { width:0, height: 8 }, shadowOpacity: 0.1, shadowRadius: 15, elevation: 4, borderWidth: 1 },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 15 },
  settingInfo: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  iconWrap: { padding: 12, borderRadius: 16 },
  settingName: { fontSize: 17, fontWeight: '800', marginBottom: 4 },
  settingDesc: { fontSize: 13, fontWeight: '500' },
  divider: { height: 1, marginVertical: 5 },
  diagnosticBtn: { marginTop: 15, padding: 15, borderRadius: 16, borderWidth: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  diagnosticText: { color: '#3b82f6', fontSize: 12, fontWeight: '900', letterSpacing: 0.5 }
});
