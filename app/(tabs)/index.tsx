import React, { useState, useCallback, useContext, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, Dimensions, TouchableOpacity, Modal, TextInput, Platform, Animated, Easing, ActivityIndicator, Pressable } from 'react-native';
import { showNutrinoAlert } from '../../src/components/NutrinoAlert';
import { useFocusEffect } from 'expo-router';
import { getProfile, getDailyLog, addWaterToLog, updateFoodInLog, removeFoodFromLog, removeMultipleFoodsFromLog, getAuthState, getSyncStatus, SyncStatus, computeKcalStreak, getWeightHistory, getRecentTemplateIds, getLastSeenStreakMilestone, setLastSeenStreakMilestone, getCustomFoodTemplates, addFoodToLog, pushRecentTemplateId, saveWeightEntry, setCheatDay, getMealTemplates, saveMealTemplate, isWelcomeCardDismissed, dismissWelcomeCard, flushPendingSync, loadDashboardLocalBundle, isPacingAlertDismissedToday, dismissPacingAlertToday } from '../../src/utils/storage';
import { getLocalDateString, getRecentDateStrings } from '../../src/utils/date';
import { UserProfile, DailyLog, FoodItem, MealType, WeightEntry, CustomFoodTemplate, MealTemplate } from '../../src/types';
import { LOCAL_FOOD_DB } from '../../src/utils/foodDatabase';
import { guessMealType } from '../../src/utils/date';
import { tokens } from '../../src/theme/tokens';
import { EntranceView } from '../../src/components/EntranceView';
import { AnimatedNumber } from '../../src/components/AnimatedNumber';
import { Shimmer } from '../../src/components/Shimmer';
import { AnimatedProgressBar } from '../../src/components/AnimatedProgressBar';
import { PressableScale } from '../../src/components/PressableScale';
import { Toast, ToastHandle } from '../../src/components/Toast';
import { useRouter } from 'expo-router';
import { MEAL_OPTIONS } from '../../src/utils/meals';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSwipeBetweenTabs } from '../../src/hooks/useSwipeBetweenTabs';
import { FontAwesome5 } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import DateTimePicker from '@react-native-community/datetimepicker';
import { ThemeContext, usePalette } from '../../src/context/ThemeContext';
import { RingsHero } from '../../src/components/RingsHero';
import { MinimalHero } from '../../src/components/MinimalHero';
import { BentoHero } from '../../src/components/BentoHero';
import { MilestoneCelebration } from '../../src/components/MilestoneCelebration';
import { SmartSuggesterModal } from '../../src/components/SmartSuggesterModal';
import { MeshGradientBackground } from '../../src/components/MeshGradientBackground';
import { timeOfDayTint } from '../../src/utils/timeOfDay';
import { getDailyQuote } from '../../src/utils/quotes';
import { successFeedback, celebrationFeedback, tapFeedback, useReduceMotion } from '../../src/utils/feedback';
import { useIsFocused } from '@react-navigation/native';
import { useDate } from '../../src/context/DateContext';
import { Ionicons } from '@expo/vector-icons';
import { APP_VERSION } from '../../src/utils/version';

const { width } = Dimensions.get('window');

export default function DashboardScreen() {
  const { theme, dashboardStyle, greetingStyle, showDailyQuote } = useContext(ThemeContext);
  const { palette } = usePalette();
  const isDark = theme === 'dark';

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [log, setLog] = useState<DailyLog | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [water, setWater] = useState(0);
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({ ok: true });
  const [weekKcal, setWeekKcal] = useState<number[]>([]); // length 7, oldest -> newest
  const [streakDays, setStreakDays] = useState(0);
  const [weightHistory, setWeightHistory] = useState<WeightEntry[]>([]);
  const [initialLoadDone, setInitialLoadDone] = useState(false);
  const [recentFoods, setRecentFoods] = useState<CustomFoodTemplate[]>([]);
  const [milestoneJustHit, setMilestoneJustHit] = useState<number | null>(null);
  const [quickWeightInput, setQuickWeightInput] = useState('');
  const [isLoggingQuickWeight, setIsLoggingQuickWeight] = useState(false);
  const [quickAddingId, setQuickAddingId] = useState<string | null>(null);
  // Yesterday's log — used by the "Copy from yesterday's [meal]" empty-state button
  const [yesterdayLog, setYesterdayLog] = useState<DailyLog | null>(null);
  // Inline modal for "Save as meal template"
  const [savingMealKey, setSavingMealKey] = useState<MealType | 'other' | null>(null);
  const [mealTemplateName, setMealTemplateName] = useState('');
  // First-time welcome card — auto-hides once dismissed or when any meal
  // has been logged.
  const [showWelcomeCard, setShowWelcomeCard] = useState(false);
  
  const { selectedDate: currentDate, setSelectedDate: setCurrentDate } = useDate();
  const [showPicker, setShowPicker] = useState(false);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const dayStripRef = useRef<ScrollView>(null);
  const swipeHandlers = useSwipeBetweenTabs(0); // Dashboard = tab 0

  const [editingFood, setEditingFood] = useState<FoodItem | null>(null);
  const [tempQuantity, setTempQuantity] = useState('');
  // Track the meal slot inside the edit modal so users can fix
  // "I added this to dinner but meant snack" without deleting the entry.
  const [editingMealType, setEditingMealType] = useState<MealType>('snack');

  // Bulk Selection
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedFoodIds, setSelectedFoodIds] = useState<string[]>([]);

  // Inline loading state for the edit-meal modal save button
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Lightweight toast for non-critical failures (water + log refresh) so we
  // don't yank the user out of flow with a modal Alert.
  const toastRef = useRef<ToastHandle>(null);

  // Smart suggester modal — "What can I eat now?"
  const [suggesterVisible, setSuggesterVisible] = useState(false);

  // Pacing alert dismiss state
  const [pacingDismissedToday, setPacingDismissedToday] = useState(false);

  // Stale-call cancellation: each call to loadData increments this counter,
  // and any setState wrapped behind `isLatest()` only fires for the most
  // recent call. Prevents the "swipe through dates fast → wrong totals
  // appear briefly" race where older fetches overwrite newer state.
  const loadDataCallId = useRef(0);

  // Theme configuration — driven by the active palette so users can swap
  // schemes from Profile and have it cascade across the dashboard.
  const c = palette[theme];
  const bgColors = c.background;
  const cardBg = c.surface;
  const textPrimary = c.textPrimary;
  const textSecondary = c.textSecondary;
  const borderColor = c.border;
  
  const getGreeting = () => {
    const hours = new Date().getHours();
    const timeOfDay = hours < 12 ? 'morning' : hours < 17 ? 'afternoon' : 'evening';
    switch (greetingStyle) {
      case 'formal':
        return `Good ${timeOfDay}`;
      case 'casual':
        return hours < 12 ? 'Morning ☀️' : hours < 17 ? 'Hey 👋' : 'Evening 🌙';
      case 'hype':
        return hours < 12 ? "Rise and grind 🔥" : hours < 17 ? "Locked in 💪" : "Crush the night 🚀";
      default:
        // 'classic' — a simple time-of-day greeting + name
        return hours < 12 ? 'Hi' : hours < 17 ? 'Hey there,' : 'Evening,';
    }
  };

  // Turn an email's local-part into a friendly display name.
  // e.g. "kp.linesh@gmail.com" -> "Kp Linesh"
  const prettifyEmail = (email: string): string => {
    const local = email.split('@')[0] || '';
    return local
      .replace(/[._\-+]+/g, ' ')
      .trim()
      .split(/\s+/)
      .map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .join(' ');
  };

  const displayName = (profile?.name?.trim()) ||
    (authEmail ? prettifyEmail(authEmail) : '') ||
    'Champion';

  /**
   * Two-phase data load:
   *  - "Fast path" reads what the user actually pulled to see (today's log,
   *    profile, water, sync status). Awaited so the spinner only spins
   *    while these resolve — typically a few hundred ms.
   *  - "Background" path computes the streak + 7-day chart + weight
   *    history. These can hit Firestore on cache miss and used to stall
   *    pull-to-refresh for several seconds. Now they run after the
   *    spinner is already gone.
   */
  const loadData = async (opts: { background?: boolean } = {}) => {
    // Stale-call gate: capture this call's id, abort all setState if a
    // newer call has started by the time our awaits resolve.
    const myCall = ++loadDataCallId.current;
    const isLatest = () => myCall === loadDataCallId.current;
    try {
      const dateStr = getLocalDateString(currentDate);

      // Single multiGet bundle for the fast-path data — one native bridge
      // crossing instead of 4 sequential getItems via Promise.all.
      const bundle = await loadDashboardLocalBundle(dateStr);
      if (!isLatest()) return;
      const prof = bundle.profile;
      const email = bundle.authEmail;
      const sync = bundle.syncStatus;
      const daily = bundle.todayLog;

      setProfile(prof);
      setAuthEmail(email);
      setSyncStatus(sync);
      setLog(daily);
      setWater(daily?.waterIntake ?? 0);
      setInitialLoadDone(true);

      // Welcome card shows only when (a) user hasn't dismissed and (b) no
      // meals logged today. Once they log anything it auto-hides.
      if (!(daily && daily.foods.length > 0)) {
        const dismissed = await isWelcomeCardDismissed();
        if (isLatest()) setShowWelcomeCard(!dismissed);
      } else {
        setShowWelcomeCard(false);
      }

      // Pacing alert dismissal — checked once per loadData
      const pDismissed = await isPacingAlertDismissedToday(dateStr);
      if (isLatest()) setPacingDismissedToday(pDismissed);

      const isToday = dateStr === getLocalDateString(new Date());
      if (!isToday) {
        if (isLatest()) setYesterdayLog(null);
        return;
      }

      // Yesterday for the "copy from yesterday's [meal]" shortcut
      const yDates = getRecentDateStrings(2);
      const yLog = await getDailyLog(yDates[0]);
      if (isLatest()) setYesterdayLog(yLog);

      // Background: streak + 7-day + weights + recents. All in parallel,
      // none awaited at call-site (loadData itself isn't blocked by them).
      Promise.all([
        (async () => {
          const dates = getRecentDateStrings(7);
          const logs = await Promise.all(dates.map(d => getDailyLog(d)));
          if (isLatest()) setWeekKcal(logs.map(l => l?.totalCalories ?? 0));
        })(),
        (async () => {
          if (prof?.targetCalories) {
            const streak = await computeKcalStreak(prof.targetCalories);
            if (!isLatest()) return;
            setStreakDays(streak);
            // Streak-milestone celebration: trigger once per threshold crossed
            const lastSeen = await getLastSeenStreakMilestone();
            const MILESTONES = [7, 30, 100, 365];
            const newlyHit = MILESTONES.find(m => streak >= m && lastSeen < m);
            if (newlyHit && isLatest()) {
              setMilestoneJustHit(newlyHit);
              celebrationFeedback(); // tactile cheer
              await setLastSeenStreakMilestone(newlyHit);
            }
          }
        })(),
        (async () => {
          const w = await getWeightHistory(opts.background ? { localOnly: true } : undefined);
          if (isLatest()) setWeightHistory(w);
        })(),
        (async () => {
          // Recents for the dashboard quick-add strip
          const [ids, customFoods] = await Promise.all([getRecentTemplateIds(), getCustomFoodTemplates()]);
          if (!isLatest()) return;
          const allFoods = [...LOCAL_FOOD_DB, ...customFoods];
          const map = new Map(allFoods.map(f => [f.id, f] as const));
          setRecentFoods(ids.map(id => map.get(id)).filter(Boolean) as CustomFoodTemplate[]);
        })(),
      ]).catch(e => console.warn('background refresh task failed', e));
    } catch (e: any) {
      console.error('loadData failed', e);
      // Inline toast instead of modal Alert — non-modal, non-blocking
      toastRef.current?.show("Couldn't refresh", 'error');
    } finally {
      setInitialLoadDone(true);
    }
  };

  // Clear log/water immediately when the user switches to a different date,
  // so the dashboard never displays the previous date's totals while the
  // new date's data is still loading. (And if the new date has no log at
  // all, the user sees 0 right away instead of the prior date's number.)
  useEffect(() => {
    setLog(null);
    setWater(0);
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentDate]);

  // Refresh on tab focus too, so logging a meal in Add Food and switching
  // back to Dashboard shows fresh totals without a manual pull-to-refresh.
  useFocusEffect(
    useCallback(() => {
      loadData();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentDate])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      // Fast path only — skip Firestore fallbacks. The user just wants the
      // spinner to confirm "yes, I refreshed" and see their latest local
      // numbers. Background tasks (streak, week chart, weights) update a
      // moment later without blocking the spinner.
      await loadData({ background: true });
    } finally {
      setRefreshing(false);
    }
  };

  const forceSync = async () => {
    try {
      setRefreshing(true);
      // First retry any locally-cached writes that haven't reached the cloud
      // yet — this is what protects against silent data loss after uninstall.
      const flush = await flushPendingSync();
      await loadData();
      if (flush.failed > 0) {
        showNutrinoAlert({
          title: 'Partially synced',
          message: `Pushed ${flush.ok} pending change(s), but ${flush.failed} failed. Check your internet and try again.`,
          tone: 'warning',
          icon: 'cloud-offline',
        });
      } else if (flush.ok > 0) {
        showNutrinoAlert({
          title: 'Synced',
          message: `${flush.ok} pending change(s) pushed to the cloud. Your data is now backed up.`,
          tone: 'success',
          icon: 'cloud-done',
        });
      } else {
        showNutrinoAlert({ title: 'Synced', message: 'Everything is up to date.', tone: 'success', icon: 'cloud-done' });
      }
    } catch (e) {
      showNutrinoAlert({ title: 'Sync failed', message: 'Check your internet connection.', tone: 'error' });
    } finally {
      setRefreshing(false);
    }
  };

  const onDateChange = (event: any, selectedDate?: Date) => {
    setShowPicker(false);
    if (selectedDate) {
      setCurrentDate(selectedDate);
    }
  };

  /** One-tap quick-add from the dashboard's recents strip. Logs the
   *  template at its base quantity to the current meal slot (auto-picked by
   *  time of day). */
  const handleQuickAdd = async (t: CustomFoodTemplate) => {
    if (quickAddingId) return;
    setQuickAddingId(t.id);
    try {
      const item: FoodItem = {
        id: Date.now().toString(),
        name: t.name,
        calories: t.baseCalories,
        protein: t.baseProtein,
        carbs: t.baseCarbs,
        fats: t.baseFats,
        quantity: t.baseQuantity,
        quantityUnit: t.baseUnit,
        mealType: guessMealType(),
        loggedAt: new Date().toISOString(),
      };
      const dateStr = getLocalDateString(currentDate);
      await addFoodToLog(dateStr, item);
      await pushRecentTemplateId(t.id);
      successFeedback();
      toastRef.current?.show(`Added ${t.name}`, 'success');
      loadData({ background: true });
    } catch {
      toastRef.current?.show("Couldn't add", 'error');
    } finally {
      setQuickAddingId(null);
    }
  };

  /** Inline weight logger — same flow as Profile, callable from the
   *  dashboard weight card so users don't have to navigate. */
  const handleQuickLogWeight = async () => {
    if (isLoggingQuickWeight) return;
    const w = parseFloat(quickWeightInput);
    if (isNaN(w) || w <= 0 || w > 500) {
      toastRef.current?.show('Enter a valid weight', 'error');
      return;
    }
    setIsLoggingQuickWeight(true);
    try {
      await saveWeightEntry(w);
      if (profile) {
        await loadData({ background: true });
      }
      setQuickWeightInput('');
      toastRef.current?.show('Weight logged', 'success');
    } finally {
      setIsLoggingQuickWeight(false);
    }
  };

  /** Toggle cheat-day status for the current date. */
  const handleToggleCheatDay = async () => {
    const dateStr = getLocalDateString(currentDate);
    const newVal = !log?.cheatDay;
    await setCheatDay(dateStr, newVal);
    toastRef.current?.show(newVal ? 'Cheat day on — streak protected' : 'Cheat day off', 'success');
    loadData({ background: true });
  };

  /** Copy every food from yesterday's same meal slot into today's log. */
  const handleCopyYesterdayMeal = async (mealKey: MealType | 'other') => {
    if (!yesterdayLog) return;
    const items = yesterdayLog.foods.filter(f => ((f.mealType as MealType) || 'other') === mealKey);
    if (items.length === 0) {
      toastRef.current?.show("Nothing to copy from yesterday", 'error');
      return;
    }
    const dateStr = getLocalDateString(currentDate);
    for (const f of items) {
      const clone: FoodItem = {
        ...f,
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        loggedAt: new Date().toISOString(),
      };
      await addFoodToLog(dateStr, clone);
    }
    toastRef.current?.show(`Copied ${items.length} item${items.length > 1 ? 's' : ''}`, 'success');
    loadData({ background: true });
  };

  /** Save the foods in a given meal slot as a reusable named template. */
  const handleSaveMealAsTemplate = async () => {
    const name = mealTemplateName.trim();
    if (!name || !savingMealKey || !log) return;
    const items = log.foods.filter(f => ((f.mealType as MealType) || 'other') === savingMealKey);
    if (items.length === 0) return;
    const tpl: MealTemplate = {
      id: `mt_${Date.now()}`,
      name,
      items: items.map(({ id, mealType, loggedAt, ...rest }) => rest),
      updatedAt: new Date().toISOString(),
    };
    await saveMealTemplate(tpl);
    toastRef.current?.show(`Saved "${name}"`, 'success');
    setSavingMealKey(null);
    setMealTemplateName('');
  };

  const handleAddWater = async () => {
    try {
      const dateStr = getLocalDateString(currentDate);
      await addWaterToLog(dateStr, 1);
      loadData();
    } catch (e: any) {
      toastRef.current?.show("Couldn't save water", 'error');
    }
  };

  const handleRemoveWater = async () => {
    try {
      if (water <= 0) return;
      const dateStr = getLocalDateString(currentDate);
      await addWaterToLog(dateStr, -1);
      loadData();
    } catch (e: any) {
      toastRef.current?.show("Couldn't update water", 'error');
    }
  };

  const saveFoodEdits = async () => {
    if (!editingFood) return;
    const dateStr = getLocalDateString(currentDate);
    await updateFoodInLog(dateStr, editingFood);
    setEditingFood(null);
    loadData();
  };

  const deleteFood = async () => {
    if (!editingFood) return;
    // BUG FIX: the NutrinoAlert previously rendered behind the edit modal
    // because RN's <Modal> creates its own native window that sits above
    // any in-tree overlay. The fix: close the edit modal FIRST, then show
    // the confirm. The user sees a clear "Delete this?" prompt; if they
    // cancel, the entry just stays as-is (they can re-tap to edit again).
    const food = editingFood;
    setEditingFood(null);
    // Small delay so the edit modal's exit animation completes before the
    // alert appears — feels less jarring than a hard swap.
    setTimeout(() => {
      showNutrinoAlert({
        title: 'Delete this entry?',
        message: `Remove "${food.name}" from your log?`,
        tone: 'warning',
        icon: 'trash',
        buttons: [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete', style: 'destructive', onPress: async () => {
              const dateStr = getLocalDateString(currentDate);
              await removeFoodFromLog(dateStr, food.id);
              loadData();
            },
          },
        ],
      });
    }, 220);
  };

  const toggleSelection = (id: string) => {
    setSelectedFoodIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleBulkDelete = async () => {
    if (selectedFoodIds.length === 0) return;
    showNutrinoAlert({
      title: 'Delete entries?',
      message: `Remove ${selectedFoodIds.length} items from your log?`,
      tone: 'warning',
      icon: 'trash',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: async () => {
            const dateStr = getLocalDateString(currentDate);
            await removeMultipleFoodsFromLog(dateStr, selectedFoodIds);
            setSelectedFoodIds([]);
            setIsSelectionMode(false);
            loadData();
          }
        },
      ],
    });
  };

  // Group log entries by meal for the timeline; falls back to "Logged" for
  // older items missing mealType.
  const mealOrder: (MealType | 'other')[] = ['breakfast', 'lunch', 'dinner', 'snack', 'other'];
  const mealLabels: Record<MealType | 'other', string> = {
    breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack', other: 'Logged',
  };
  const mealIcons: Record<MealType | 'other', string> = {
    breakfast: 'sun', lunch: 'utensils', dinner: 'moon', snack: 'cookie-bite', other: 'clipboard-list',
  };
  const groupedFoods: Record<MealType | 'other', FoodItem[]> = {
    breakfast: [], lunch: [], dinner: [], snack: [], other: [],
  };
  if (log) {
    log.foods.forEach(f => {
      const k: MealType | 'other' = (f.mealType as MealType) || 'other';
      groupedFoods[k].push(f);
    });
  }
  const visibleMeals = mealOrder.filter(k => groupedFoods[k].length > 0);

  // 7-day average kcal
  const weekAvg = weekKcal.length > 0 ? Math.round(weekKcal.reduce((a, b) => a + b, 0) / weekKcal.length) : 0;
  const weekMax = Math.max(1, ...weekKcal);

  // Streak flame pulse — only animates while the streak is active AND
  // the dashboard tab is focused. Without `useIsFocused`, the loop kept
  // running in the background while user was on Studio/Reminders. Also
  // respects the system reduce-motion preference.
  const flamePulse = useRef(new Animated.Value(1)).current;
  const isScreenFocused = useIsFocused();
  const reduceMotion = useReduceMotion();
  useEffect(() => {
    if (streakDays > 0 && isScreenFocused && !reduceMotion) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(flamePulse, { toValue: 1.18, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.timing(flamePulse, { toValue: 1,    duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        ])
      );
      loop.start();
      return () => loop.stop();
    } else {
      // Reset to 1 so flame doesn't get stuck mid-pulse when paused.
      flamePulse.setValue(1);
    }
  }, [streakDays, isScreenFocused, reduceMotion]);

  // Goal-hit celebration: when kcal lands within 95–105% of target, briefly
  // pulse + glow the hero card emerald. Computed from raw state so it's
  // available before the early-return guards (rules of hooks).
  const totalKcalToday = log?.totalCalories ?? 0;
  const goalHit = !!profile
    && totalKcalToday > 0
    && totalKcalToday >= profile.targetCalories * 0.95
    && totalKcalToday <= profile.targetCalories * 1.05;
  const heroPulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (goalHit) {
      Animated.sequence([
        Animated.timing(heroPulse, { toValue: 1.02, duration: 320, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(heroPulse, { toValue: 1,    duration: 320, easing: Easing.in(Easing.quad),  useNativeDriver: true }),
      ]).start();
    }
  }, [goalHit]);

  // Skeleton loader: shown briefly on first mount before AsyncStorage read
  // resolves. The shimmer sweep makes the placeholder feel alive instead of
  // looking like a frozen UI.
  if (!initialLoadDone) {
    return (
      <LinearGradient colors={bgColors} style={styles.container}>
        <ScrollView contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 12 }]}>
          <Shimmer style={[styles.skelLine, { width: '40%', height: 14, marginBottom: 24 }]} />
          <Shimmer style={[styles.skelLine, { width: '60%', height: 36, marginBottom: 32 }]} />
          <Shimmer style={[styles.skelBlock, { height: 160, marginBottom: 24 }]} />
          <Shimmer style={[styles.skelBlock, { height: 90, marginBottom: 24 }]} />
          <Shimmer style={[styles.skelBlock, { height: 200 }]} />
        </ScrollView>
      </LinearGradient>
    );
  }

  if (!profile) {
    return (
      <View style={[styles.center, {backgroundColor: isDark ? '#050811' : '#f8fafc'}]}>
        <FontAwesome5 name="clipboard-list" size={60} color="#94a3b8" style={{marginBottom: 20}} />
        <Text style={[styles.emptyText, {color: textPrimary}]}>Welcome to Nutrino!</Text>
        <Text style={[styles.subText, {color: textSecondary}]}>Head to the Profile tab and fill in your stats so we can set your daily targets.</Text>
      </View>
    );
  }

  const consumedCal = log?.totalCalories || 0;
  const calPercent = Math.min((consumedCal / profile.targetCalories) * 100, 100);

  const targetWater = profile.waterGoal || 8;
  const waterAchieved = water >= targetWater;

  const isViewingToday = currentDate.toDateString() === new Date().toDateString();
  const kcalDiff = profile.targetCalories - consumedCal;
  const kcalRemainingText = consumedCal === 0
    ? (isViewingToday ? 'No meals logged today' : 'No meals logged this day')
    : isViewingToday
      ? (kcalDiff >= 0 ? `${kcalDiff} kcal remaining today` : `Over target by ${Math.abs(kcalDiff)} kcal`)
      : (kcalDiff >= 0 ? `${kcalDiff} kcal under target` : `Over target by ${Math.abs(kcalDiff)} kcal`);

  let projectedKcal = 0;
  let projectedPro = 0;
  let projectedCarb = 0;
  let projectedFat = 0;
  
  if (editingFood) {
    const rawQ = parseFloat(tempQuantity) || 0;
    const validOrigQ = editingFood.quantity > 0 ? editingFood.quantity : 1;
    const ratio = rawQ / validOrigQ;
    projectedKcal = Math.round(editingFood.calories * ratio);
    projectedPro = Math.round(editingFood.protein * ratio);
    projectedCarb = Math.round(editingFood.carbs * ratio);
    projectedFat = Math.round(editingFood.fats * ratio);
  }

  const renderProgressBar = (label: string, consumed: number, target: number, gradientColors: readonly [string, string, ...string[]], bgColorLocal: string) => {
    const safeTarget = target > 0 ? target : 1;
    const pct = Math.min(Math.round((consumed / safeTarget) * 100), 999);
    return (
      <View style={styles.progressBlock} key={label}>
        <View style={styles.progressLabelRow}>
          <View style={{flexDirection: 'row', alignItems: 'center', flex: 1}}>
            <Text style={[styles.progressLabel, {color: textPrimary}]}>{label}</Text>
            <View style={[styles.macroPctPill, { backgroundColor: pct >= 100 ? 'rgba(16, 185, 129, 0.15)' : (isDark ? 'rgba(148, 163, 184, 0.15)' : '#f1f5f9') }]}>
              <Text style={[styles.macroPctText, { color: pct >= 100 ? '#10b981' : textSecondary }]}>{pct}%</Text>
            </View>
          </View>
          <Text style={[styles.progressValue, {color: textSecondary}]}>{consumed} / {target}g</Text>
        </View>
        <AnimatedProgressBar
          value={consumed}
          target={target}
          colors={gradientColors}
          trackColor={isDark ? 'rgba(255,255,255,0.1)' : bgColorLocal}
          height={14}
        />
      </View>
    );
  };

  return (
    <LinearGradient colors={bgColors} style={styles.container} {...swipeHandlers}>
      {/* Animated mesh-gradient backdrop — three slow-drifting palette
          blobs behind the content so the screen feels alive. Sits BEHIND
          all content, doesn't intercept touches. */}
      <MeshGradientBackground />
      {/* Time-of-day tint — subtle hue overlay (cool morning, warm
          evening, deep at night). Absolutely transparent at midday. */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: timeOfDayTint() }]} />
      {showPicker && (
        <DateTimePicker
          value={currentDate}
          mode="date"
          display="default"
          onChange={onDateChange}
        />
      )}

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 12 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#3b82f6" progressViewOffset={insets.top} />}
      >
        {/* 7-day strip — last 7 days as tappable chips, today on the right.
            Calendar icon opens the full picker for going further back. */}
        <View style={styles.dayStripRow}>
          <ScrollView
            ref={dayStripRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dayStripScroll}
            style={{ flex: 1 }}
            // When the strip first lays out, scroll to the end so today is
            // visible (today is always the right-most chip). Without this on
            // narrow phones the latest few days clip off-screen.
            onContentSizeChange={() => dayStripRef.current?.scrollToEnd({ animated: false })}
          >
            {(() => {
              const days: Date[] = [];
              for (let i = 6; i >= 0; i--) {
                const d = new Date();
                d.setDate(d.getDate() - i);
                days.push(d);
              }
              return days.map(d => {
                const isSelected = d.toDateString() === currentDate.toDateString();
                const isToday = d.toDateString() === new Date().toDateString();
                return (
                  <PressableScale
                    key={d.toISOString()}
                    onPress={() => setCurrentDate(d)}
                    style={[
                      styles.dayChip,
                      { backgroundColor: isSelected ? palette.primary : cardBg, borderColor: isSelected ? palette.primary : borderColor }
                    ]}
                  >
                    <Text style={[styles.dayChipLetter, { color: isSelected ? 'rgba(255,255,255,0.85)' : textSecondary }]}>
                      {d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 3).toUpperCase()}
                    </Text>
                    <Text style={[styles.dayChipNumber, { color: isSelected ? '#fff' : textPrimary }]}>
                      {d.getDate()}
                    </Text>
                    {isToday && !isSelected && <View style={[styles.dayChipTodayDot, { backgroundColor: palette.primary }]} />}
                  </PressableScale>
                );
              });
            })()}
          </ScrollView>

          <PressableScale onPress={() => setShowPicker(true)} style={[styles.dayStripIconBtn, { backgroundColor: cardBg, borderColor }]}>
            <FontAwesome5 name="calendar-alt" size={14} color={palette.primary} />
          </PressableScale>
          <PressableScale onPress={() => router.push('/insights')} style={[styles.dayStripIconBtn, { backgroundColor: cardBg, borderColor }]}>
            <Ionicons name="stats-chart" size={16} color={palette.primary} />
          </PressableScale>
        </View>
        
        <View style={styles.headerBlock}>
          <Text style={[styles.greeting, {color: textSecondary}]}>{getGreeting()}{greetingStyle === 'classic' ? ',' : ''}</Text>
          <Text style={[styles.headerTitle, {color: textPrimary}]}>
            {greetingStyle === 'hype' ? `${displayName.split(' ')[0]}!` : `${displayName}!`}
          </Text>
        </View>

        {/* Quote of the day — opt-in via Studio. Stable per-day so it
            doesn't flicker between mounts. */}
        {showDailyQuote && (() => {
          const q = getDailyQuote();
          return (
            <EntranceView delay={20}>
              <View style={[styles.quoteCard, { backgroundColor: cardBg, borderColor }]}>
                <View style={styles.quoteIconWrap}>
                  <FontAwesome5 name="quote-left" size={11} color="#a855f7" />
                </View>
                <Text style={[styles.quoteText, { color: textPrimary }]}>{q.text}</Text>
                <Text style={[styles.quoteAuthor, { color: textSecondary }]}>— {q.author}</Text>
              </View>
            </EntranceView>
          );
        })()}

        {/* First-time welcome card — orientation tips for new users */}
        {showWelcomeCard && currentDate.toDateString() === new Date().toDateString() && (
          <EntranceView delay={30}>
            <LinearGradient
              colors={[palette.primary, palette.primaryDark]}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              style={styles.welcomeCard}
            >
              <View style={styles.welcomeHeaderRow}>
                <Text style={styles.welcomeEmoji}>👋</Text>
                <Text style={styles.welcomeTitle}>Welcome to Nutrino</Text>
                <PressableScale
                  onPress={async () => { await dismissWelcomeCard(); setShowWelcomeCard(false); }}
                  style={styles.welcomeClose}
                >
                  <Ionicons name="close" size={16} color="rgba(255,255,255,0.85)" />
                </PressableScale>
              </View>
              <View style={styles.welcomeTipRow}>
                <Text style={styles.welcomeBullet}>•</Text>
                <Text style={styles.welcomeTip}>Tap the <Text style={{fontWeight:'900'}}>+</Text> button or the Add Food tab to log your first meal</Text>
              </View>
              <View style={styles.welcomeTipRow}>
                <Text style={styles.welcomeBullet}>•</Text>
                <Text style={styles.welcomeTip}>Swipe left/right between tabs to navigate quickly</Text>
              </View>
              <View style={styles.welcomeTipRow}>
                <Text style={styles.welcomeBullet}>•</Text>
                <Text style={styles.welcomeTip}>Visit Profile to set your goal weight and tweak targets</Text>
              </View>
            </LinearGradient>
          </EntranceView>
        )}

        {!syncStatus.ok && (
          <TouchableOpacity onPress={forceSync} style={styles.syncBanner}>
            <Ionicons name="cloud-offline-outline" size={16} color="#fff" style={{marginRight: 8}} />
            <Text style={styles.syncBannerText} numberOfLines={2}>
              Cloud sync failed{syncStatus.lastErrorAt ? ` at ${new Date(syncStatus.lastErrorAt).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}` : ''}. Tap to retry.
            </Text>
          </TouchableOpacity>
        )}

        {/* Hero: 4 styles, all reading the same data. Picked in Studio. */}
        {dashboardStyle === 'rings' ? (
          <EntranceView delay={60}>
            <View style={styles.heroSpacer}>
              <RingsHero
                kcalConsumed={consumedCal}
                kcalTarget={profile.targetCalories}
                proteinConsumed={log?.totalProtein || 0}
                proteinTarget={profile.macroSplit.protein}
                carbsConsumed={log?.totalCarbs || 0}
                carbsTarget={profile.macroSplit.carbs}
                fatConsumed={log?.totalFats || 0}
                fatTarget={profile.macroSplit.fats}
                name={displayName.split(' ')[0]}
              />
            </View>
          </EntranceView>
        ) : dashboardStyle === 'minimal' ? (
          <EntranceView delay={60}>
            <View style={styles.heroSpacer}>
              <MinimalHero
                kcalConsumed={consumedCal}
                kcalTarget={profile.targetCalories}
                proteinConsumed={log?.totalProtein || 0}
                proteinTarget={profile.macroSplit.protein}
                carbsConsumed={log?.totalCarbs || 0}
                carbsTarget={profile.macroSplit.carbs}
                fatConsumed={log?.totalFats || 0}
                fatTarget={profile.macroSplit.fats}
                name={displayName.split(' ')[0]}
              />
            </View>
          </EntranceView>
        ) : dashboardStyle === 'bento' ? (
          <EntranceView delay={60}>
            <View style={styles.heroSpacer}>
              <BentoHero
                kcalConsumed={consumedCal}
                kcalTarget={profile.targetCalories}
                proteinConsumed={log?.totalProtein || 0}
                proteinTarget={profile.macroSplit.protein}
                carbsConsumed={log?.totalCarbs || 0}
                carbsTarget={profile.macroSplit.carbs}
                fatConsumed={log?.totalFats || 0}
                fatTarget={profile.macroSplit.fats}
                name={displayName.split(' ')[0]}
              />
            </View>
          </EntranceView>
        ) : (
        <EntranceView delay={60}>
          <Animated.View style={{ transform: [{ scale: heroPulse }] }}>
            <LinearGradient
              colors={goalHit ? palette.heroGradientGoalHit : palette.heroGradient}
              start={{x: 0, y: 0}}
              end={{x: 1, y: 1}}
              style={[
                styles.heroCard,
                { shadowColor: goalHit ? '#10b981' : palette.primary, shadowOpacity: goalHit ? 0.55 : 0.35 },
              ]}
            >
              {/* Decorative gradient orbs — give the hero a sense of depth */}
              <LinearGradient
                colors={['rgba(255,255,255,0.18)', 'rgba(255,255,255,0)']}
                start={{x: 0, y: 0}} end={{x: 1, y: 1}}
                style={styles.heroOrb1}
                pointerEvents="none"
              />
              <LinearGradient
                colors={['rgba(96,165,250,0.25)', 'rgba(96,165,250,0)']}
                start={{x: 0, y: 0}} end={{x: 1, y: 1}}
                style={styles.heroOrb2}
                pointerEvents="none"
              />

              <View style={styles.heroRow}>
                <View style={{flex: 1}}>
                  <Text style={styles.heroTitle}>
                    {goalHit
                      ? 'GOAL HIT 🎯'
                      : (currentDate.toDateString() === new Date().toDateString()
                        ? 'CALORIES TODAY'
                        : 'CALORIES • ' + currentDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase())}
                  </Text>
                  {/* Re-key on date so the counter snaps to the new value
                      instead of animating from the previous day's total. */}
                  <AnimatedNumber key={getLocalDateString(currentDate)} value={consumedCal} style={styles.heroValue} />
                  <Text style={styles.heroTarget}>of {profile.targetCalories} kcal • {Math.round(calPercent)}% of target</Text>
                </View>
                <View style={styles.heroIconWrap}>
                  <FontAwesome5 name={goalHit ? 'check' : 'fire'} size={28} color="#fff" />
                </View>
              </View>

              <View style={styles.progressTrackBig}>
                <View style={[styles.progressFillBig, { width: `${calPercent}%` }]} />
              </View>

              <Text style={styles.heroRemaining}>
                {kcalRemainingText}
              </Text>

              {/* Macro pacing — only when viewing today */}
              {isViewingToday && consumedCal > 0 && profile.targetCalories > 0 && (() => {
                const now = new Date();
                const dayProgress = (now.getHours() + now.getMinutes() / 60) / 24;
                const intakePct = consumedCal / profile.targetCalories;
                const pacingDiff = intakePct - dayProgress;
                const verdict =
                  Math.abs(pacingDiff) < 0.08 ? 'right on pace'
                  : pacingDiff > 0 ? 'ahead of pace'
                  : 'behind pace';
                return (
                  <Text style={styles.heroPacing}>
                    {Math.round(dayProgress * 100)}% through day · {Math.round(intakePct * 100)}% of target — {verdict}
                  </Text>
                );
              })()}
            </LinearGradient>
          </Animated.View>
        </EntranceView>
        )}

        {/* Pacing alert — shows once per day between 11am–9pm if the user
            is significantly behind/ahead of their daily kcal pace. */}
        {profile && profile.targetCalories > 0 && isViewingToday && !pacingDismissedToday && (() => {
          const now = new Date();
          const hr = now.getHours();
          if (hr < 11 || hr >= 21) return null;
          const dayProgress = (hr + now.getMinutes() / 60) / 24;
          const expected = profile.targetCalories * dayProgress;
          const actual = consumedCal;
          const diff = actual - expected;
          // Only nudge if >= 18% off the daily target
          if (Math.abs(diff) / profile.targetCalories < 0.18) return null;

          const isBehind = diff < 0;
          const remaining = Math.round(profile.targetCalories - actual);
          const hoursLeft = Math.max(1, 24 - hr);
          const perHour = Math.round(remaining / hoursLeft);
          const accent = isBehind ? '#3b82f6' : '#f59e0b';

          return (
            <EntranceView delay={80}>
              <View style={[styles.pacingCard, { backgroundColor: cardBg, borderColor: accent + '55' }]}>
                <View style={[styles.pacingIcon, { backgroundColor: accent + '22' }]}>
                  <Ionicons name={isBehind ? 'trending-down' : 'trending-up'} size={18} color={accent} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={[styles.pacingTitle, { color: textPrimary }]}>
                    {isBehind ? "You're behind pace" : "You're ahead of pace"}
                  </Text>
                  <Text style={[styles.pacingBody, { color: textSecondary }]}>
                    {isBehind
                      ? `Need ~${perHour} kcal/hr for the next ${hoursLeft} hr to hit goal.`
                      : `${Math.round(actual - expected)} kcal over the curve — ease up if you can.`}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={async () => {
                    await dismissPacingAlertToday(getLocalDateString(currentDate));
                    setPacingDismissedToday(true);
                  }}
                  style={styles.pacingDismissBtn}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons name="close" size={16} color={textSecondary} />
                </TouchableOpacity>
              </View>
            </EntranceView>
          );
        })()}

        {/* "What can I eat now?" — smart suggestion button */}
        {profile && profile.targetCalories > 0 && isViewingToday && consumedCal < profile.targetCalories && (
          <EntranceView delay={100}>
            <PressableScale
              onPress={() => setSuggesterVisible(true)}
              style={[styles.suggesterBtn, { backgroundColor: cardBg, borderColor: palette.primary + '55' }]}
            >
              <View style={[styles.suggesterIcon, { backgroundColor: palette.primary + '22' }]}>
                <Ionicons name="sparkles" size={16} color={palette.primary} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[styles.suggesterTitle, { color: textPrimary }]}>What can I eat now?</Text>
                <Text style={[styles.suggesterSub, { color: textSecondary }]}>
                  Smart picks that fit your remaining macros
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={palette.primary} />
            </PressableScale>
          </EntranceView>
        )}

        {/* 7-day mini summary — only shown when viewing today */}
        {weekKcal.length === 7 && currentDate.toDateString() === new Date().toDateString() && (
          <EntranceView delay={120} style={styles.summaryRow}>
            {/* Streak card */}
            <View style={[styles.streakCard, {backgroundColor: cardBg, borderColor}]}>
              <Animated.View style={[styles.streakIconWrap, { transform: [{ scale: streakDays > 0 ? flamePulse : 1 }] }]}>
                <FontAwesome5 name="fire" size={18} color={streakDays > 0 ? palette.streak : textSecondary} solid={streakDays > 0} />
              </Animated.View>
              <AnimatedNumber value={streakDays} style={[styles.streakNumber, {color: textPrimary}]} />

              <Text style={[styles.streakLabel, {color: textSecondary}]}>{streakDays === 1 ? 'day streak' : 'day streak'}</Text>
            </View>

            {/* 7-day chart */}
            <View style={[styles.weekCard, {backgroundColor: cardBg, borderColor, flex: 2}]}>
              <View style={styles.weekHeaderRow}>
                <Text style={[styles.weekTitle, {color: textPrimary}]}>Last 7 days</Text>
                <Text style={[styles.weekAvg, {color: textSecondary}]}>{weekAvg} avg</Text>
              </View>
              <View style={styles.weekBarsRow}>
                {weekKcal.map((kcal, i) => {
                  const h = Math.max(4, Math.round((kcal / weekMax) * 50));
                  const isToday = i === weekKcal.length - 1;
                  return (
                    <View key={i} style={styles.weekBarCol}>
                      <View style={[styles.weekBar, { height: h, backgroundColor: isToday ? palette.primary : palette.primaryLight + 'cc' }]} />
                      <Text style={[styles.weekDay, {color: textSecondary}]}>
                        {(() => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); return d.toLocaleDateString(undefined, {weekday: 'short'}).slice(0, 1); })()}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </EntranceView>
        )}

        {/* Weight trend + forecast + inline log */}
        {currentDate.toDateString() === new Date().toDateString() && weightHistory.length >= 1 && (() => {
          const recent = weightHistory.slice(-14);
          const minW = recent.length >= 2 ? Math.min(...recent.map(e => e.weight)) : recent[0].weight - 0.5;
          const maxW = recent.length >= 2 ? Math.max(...recent.map(e => e.weight)) : recent[0].weight + 0.5;
          const range = Math.max(0.5, maxW - minW);
          const first = recent[0].weight;
          const last = recent[recent.length - 1].weight;
          const delta = last - first;
          const trendIcon = Math.abs(delta) < 0.2 ? 'arrow-right' : delta > 0 ? 'arrow-trend-up' : 'arrow-trend-down';
          const trendColor = Math.abs(delta) < 0.2 ? textSecondary
            : (profile.goal === 'cutting' ? (delta < 0 ? '#10b981' : '#ef4444')
              : profile.goal === 'bulking' ? (delta > 0 ? '#10b981' : '#ef4444')
              : textSecondary);

          // Goal forecast: project current pace forward to target weight.
          // Slope = kg per day over the recorded window. Forecast date is
          // when the user would reach their target weight at this pace.
          let forecastText: string | null = null;
          let forecastColor = textSecondary;
          if (profile.targetWeight && recent.length >= 3) {
            const days = (new Date(recent[recent.length - 1].date).getTime() - new Date(recent[0].date).getTime()) / (1000 * 60 * 60 * 24);
            const slope = days > 0 ? (last - first) / days : 0; // kg/day
            const remaining = last - profile.targetWeight; // +ve means need to lose
            const goingRightWay = (remaining > 0 && slope < 0) || (remaining < 0 && slope > 0) || Math.abs(remaining) < 0.2;
            if (Math.abs(remaining) < 0.2) {
              forecastText = `🎯 At target — keep it up`;
              forecastColor = '#10b981';
            } else if (Math.abs(slope) < 0.005) {
              forecastText = 'No clear pace yet — log a few more days';
            } else if (goingRightWay) {
              const daysToGoal = Math.abs(remaining / slope);
              const eta = new Date();
              eta.setDate(eta.getDate() + Math.round(daysToGoal));
              forecastText = `On pace → ${profile.targetWeight} kg by ${eta.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
              forecastColor = '#10b981';
            } else {
              forecastText = `Trend going wrong way — adjust your plan`;
              forecastColor = '#ef4444';
            }
          }

          return (
            <EntranceView delay={180}>
            <View style={[styles.weightCardV2, {backgroundColor: cardBg, borderColor}]}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                <View style={{flex: 1}}>
                  <Text style={[styles.weightTitle, {color: textPrimary}]}>Weight</Text>
                  <View style={{flexDirection: 'row', alignItems: 'baseline'}}>
                    <Text style={[styles.weightValue, {color: textPrimary}]}>{last.toFixed(1)}</Text>
                    <Text style={[styles.weightUnit, {color: textSecondary}]}> kg</Text>
                  </View>
                  {recent.length >= 2 && (
                    <View style={{flexDirection: 'row', alignItems: 'center', marginTop: 4}}>
                      <FontAwesome5 name={trendIcon} size={11} color={trendColor} solid />
                      <Text style={[styles.weightDelta, {color: trendColor}]}>
                        {delta > 0 ? '+' : ''}{delta.toFixed(1)} kg over {recent.length}d
                      </Text>
                    </View>
                  )}
                </View>
                {/* Sparkline (only if 2+ data points) */}
                {recent.length >= 2 && (
                  <View style={styles.sparklineWrap}>
                    {recent.map((entry, i) => {
                      const h = 4 + Math.round(((entry.weight - minW) / range) * 28);
                      return (
                        <View key={entry.date} style={[styles.sparklineBar, { height: h, backgroundColor: i === recent.length - 1 ? palette.primary : palette.primaryLight + 'cc' }]} />
                      );
                    })}
                  </View>
                )}
              </View>

              {/* Forecast text */}
              {forecastText && (
                <View style={[styles.weightForecastBox, { backgroundColor: forecastColor + '15', borderColor: forecastColor + '33' }]}>
                  <Text style={[styles.weightForecastText, { color: forecastColor }]} numberOfLines={2}>{forecastText}</Text>
                </View>
              )}

              {/* Inline quick-log */}
              <View style={styles.weightQuickRow}>
                <View style={[styles.weightQuickInputWrap, { backgroundColor: c.surfaceMuted, borderColor }]}>
                  <TextInput
                    style={[styles.weightQuickInput, { color: textPrimary }]}
                    keyboardType="numeric"
                    placeholder={`Log today (${last.toFixed(1)})`}
                    placeholderTextColor={c.textMuted}
                    value={quickWeightInput}
                    onChangeText={setQuickWeightInput}
                    selectTextOnFocus
                  />
                  <Text style={[styles.weightQuickSuffix, { color: textSecondary }]}>kg</Text>
                </View>
                <PressableScale
                  onPress={handleQuickLogWeight}
                  disabled={isLoggingQuickWeight}
                  style={[styles.weightQuickBtn, { backgroundColor: palette.primary }]}
                >
                  {isLoggingQuickWeight
                    ? <ActivityIndicator size="small" color="#fff" />
                    : <Text style={styles.weightQuickBtnText}>Log</Text>}
                </PressableScale>
              </View>
            </View>
            </EntranceView>
          );
        })()}

        {/* Water card moved below the macros section — see WATER block. */}

        <EntranceView delay={240}>
          {/* Quick-add recents strip — only when viewing today */}
        {recentFoods.length > 0 && currentDate.toDateString() === new Date().toDateString() && (
          <EntranceView delay={210}>
            <Text style={[styles.sectionHeader, {color: textPrimary}]}>Quick add</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickAddRow}>
              {recentFoods.slice(0, 8).map(f => {
                const adding = quickAddingId === f.id;
                return (
                  <PressableScale
                    key={f.id}
                    onPress={() => handleQuickAdd(f)}
                    disabled={adding}
                    style={[styles.quickAddChip, { backgroundColor: cardBg, borderColor }]}
                  >
                    <View style={[styles.quickAddPlus, { backgroundColor: palette.primary }]}>
                      {adding
                        ? <ActivityIndicator size="small" color="#fff" />
                        : <FontAwesome5 name="plus" size={9} color="#fff" />}
                    </View>
                    <View style={{ flex: 1, marginLeft: 10, marginRight: 4 }}>
                      <Text style={[styles.quickAddName, { color: textPrimary }]} numberOfLines={1}>{f.name}</Text>
                      <Text style={[styles.quickAddSub, { color: textSecondary }]}>{f.baseCalories} kcal · {f.baseQuantity} {f.baseUnit}</Text>
                    </View>
                  </PressableScale>
                );
              })}
            </ScrollView>
          </EntranceView>
        )}

        <Text style={[styles.sectionHeader, {color: textPrimary}]}>Macros</Text>
          <View style={[styles.macrosCard, {backgroundColor: cardBg, borderColor: borderColor}]}>
            {/* Composite macro-proportion bar — shows what your eaten kcal
                is actually made of (vs the per-macro bars below which compare
                to target). Stays empty when nothing is logged. */}
            {(() => {
              const pK = (log?.totalProtein || 0) * 4;
              const cK = (log?.totalCarbs || 0) * 4;
              const fK = (log?.totalFats || 0) * 9;
              const total = pK + cK + fK;
              if (total <= 0) return null;
              return (
                <View style={styles.macroPropWrap}>
                  <Text style={[styles.macroPropLabel, { color: textSecondary }]}>OF YOUR EATEN CALORIES</Text>
                  <View style={[styles.macroPropBar, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#f1f5f9' }]}>
                    <View style={{ flex: pK / total, backgroundColor: palette.macroProtein[1] }} />
                    <View style={{ flex: cK / total, backgroundColor: palette.macroCarbs[1] }} />
                    <View style={{ flex: fK / total, backgroundColor: palette.macroFats[1] }} />
                  </View>
                  <View style={styles.macroPropLegend}>
                    <View style={styles.macroPropLegendItem}>
                      <View style={[styles.macroPropDot, { backgroundColor: palette.macroProtein[1] }]} />
                      <Text style={[styles.macroPropLegendText, { color: textSecondary }]}>{Math.round(pK / total * 100)}% P</Text>
                    </View>
                    <View style={styles.macroPropLegendItem}>
                      <View style={[styles.macroPropDot, { backgroundColor: palette.macroCarbs[1] }]} />
                      <Text style={[styles.macroPropLegendText, { color: textSecondary }]}>{Math.round(cK / total * 100)}% C</Text>
                    </View>
                    <View style={styles.macroPropLegendItem}>
                      <View style={[styles.macroPropDot, { backgroundColor: palette.macroFats[1] }]} />
                      <Text style={[styles.macroPropLegendText, { color: textSecondary }]}>{Math.round(fK / total * 100)}% F</Text>
                    </View>
                  </View>
                </View>
              );
            })()}

            {renderProgressBar('Protein', log?.totalProtein || 0, profile.macroSplit.protein, palette.macroProtein, '#fee2e2')}
            {renderProgressBar('Carbs', log?.totalCarbs || 0, profile.macroSplit.carbs, palette.macroCarbs, '#ccfbf1')}
            {renderProgressBar('Fats', log?.totalFats || 0, profile.macroSplit.fats, palette.macroFats, '#fef08a')}
          </View>

          {/* WATER — moved below macros. Less critical than calorie/macro
              tracking, lives here for at-a-glance hydration but doesn't
              dominate the dashboard. */}
          {/* Water card — palette-aware. Was hardcoded to Tailwind blue;
              now follows the active theme so Mango Sunset / Forest Run /
              Onyx all render correctly. The "achieved" state keeps the
              palette-driven gradient for visual reward. */}
          <View style={{ marginTop: 18 }}>
            <LinearGradient
              colors={waterAchieved ? [palette.primary, palette.primaryDark] : c.background}
              start={{x:0, y:0}} end={{x:1, y:1}}
              style={[styles.waterQuickCard, {borderColor: waterAchieved ? 'transparent' : borderColor}]}
            >
              <View style={styles.waterInfo}>
                <View style={[
                  styles.waterIconContainer,
                  waterAchieved
                    ? {backgroundColor: 'rgba(255,255,255,0.3)'}
                    : {backgroundColor: palette.primary + (isDark ? '33' : '20')},
                ]}>
                  <FontAwesome5 name="tint" size={20} color={waterAchieved ? "#fff" : palette.primary} />
                </View>
                <View>
                  <Text style={[styles.waterCardTitle, {color: waterAchieved ? '#fff' : textPrimary}]}>Daily Water</Text>
                  <Text style={[styles.waterCardSub, {color: waterAchieved ? 'rgba(255,255,255,0.85)' : textSecondary}]}>{water} / {targetWater} glasses</Text>
                </View>
              </View>

              <View style={{alignItems: 'flex-end', justifyContent: 'center'}}>
                {waterAchieved && (
                  <View style={styles.goalAchievedBadge}>
                    <FontAwesome5 name="star" size={12} color="#fef08a" solid/>
                    <Text style={styles.goalAchievedText}>Goal Met!</Text>
                  </View>
                )}
                <View style={styles.waterActionRow}>
                  <PressableScale
                    style={[styles.waterBtnIcon, {borderColor: waterAchieved ? 'rgba(255,255,255,0.5)' : borderColor}]}
                    onPress={handleRemoveWater}
                  >
                    <FontAwesome5 name="minus" size={14} color={waterAchieved ? "#fff" : textSecondary}/>
                  </PressableScale>
                  <PressableScale
                    style={[styles.waterBtnIcon, {
                      backgroundColor: waterAchieved ? '#fff' : palette.primary,
                      borderColor: waterAchieved ? '#fff' : palette.primary,
                    }]}
                    onPress={handleAddWater}
                  >
                    <FontAwesome5 name="plus" size={14} color={waterAchieved ? palette.primaryDark : "#fff"}/>
                  </PressableScale>
                </View>
              </View>
            </LinearGradient>
          </View>
        </EntranceView>

         <EntranceView delay={300}>
         <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionHeader, {color: textPrimary}]}>{isViewingToday ? "Today's meals" : 'Meals'}</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {/* Cheat day pill — only visible when viewing today */}
            {isViewingToday && (
              <PressableScale
                onPress={handleToggleCheatDay}
                style={[
                  styles.cheatDayBtn,
                  log?.cheatDay
                    ? { backgroundColor: '#f97316' + '22', borderColor: '#f97316' }
                    : { backgroundColor: 'transparent', borderColor },
                ]}
              >
                <FontAwesome5 name={log?.cheatDay ? 'check' : 'cookie'} size={10} color={log?.cheatDay ? '#f97316' : textSecondary} solid={!!log?.cheatDay} style={{ marginRight: 6 }} />
                <Text style={[styles.cheatDayText, { color: log?.cheatDay ? '#f97316' : textSecondary }]}>
                  Cheat day
                </Text>
              </PressableScale>
            )}
            {log && log.foods.length > 0 && (
              <TouchableOpacity
                onPress={() => {
                  if (isSelectionMode) {
                    setIsSelectionMode(false);
                    setSelectedFoodIds([]);
                  } else {
                    setIsSelectionMode(true);
                  }
                }}
                style={[styles.selectBtn, isSelectionMode && { backgroundColor: isDark ? 'rgba(59, 130, 246, 0.2)' : '#eff6ff' }]}
              >
                <Text style={[styles.selectBtnText, { color: palette.primary }]}>
                  {isSelectionMode ? 'Cancel' : 'Select'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Bulk-delete bar lives outside the per-meal cards so it stays
            anchored at the top regardless of which meal owns selected items. */}
        {isSelectionMode && selectedFoodIds.length > 0 && (
          <TouchableOpacity onPress={handleBulkDelete} style={styles.bulkDeleteBarStandalone}>
             <FontAwesome5 name="trash-alt" size={12} color="#fff" style={{marginRight: 8}}/>
             <Text style={styles.bulkDeleteText}>Delete selected ({selectedFoodIds.length})</Text>
          </TouchableOpacity>
        )}

        {(!log || log.foods.length === 0) ? (
          <View style={[styles.logCard, {backgroundColor: cardBg, borderColor: borderColor}]}>
            <View style={styles.emptyLogContainer}>
              <View style={[styles.emptyIconCircle, { backgroundColor: palette.primary + '22' }]}>
                <FontAwesome5 name="utensils" size={20} color={palette.primary} />
              </View>
              <Text style={[styles.emptyTitle, {color: textPrimary}]}>
                {isViewingToday ? 'Nothing logged yet' : 'No meals logged'}
              </Text>
              <Text style={[styles.emptyBody, {color: textSecondary}]}>
                {isViewingToday
                  ? 'Add a meal to start tracking your day.'
                  : 'Nothing was logged for this day.'}
              </Text>
              {isViewingToday && (
                <View style={{ alignItems: 'center', gap: 10 }}>
                  <PressableScale onPress={() => router.push('/(tabs)/add-food')} style={[styles.emptyCta, { backgroundColor: palette.primary, flexDirection: 'row', alignItems: 'center' }]}>
                    <FontAwesome5 name="plus" size={11} color="#fff" style={{marginRight: 8}} />
                    <Text style={styles.emptyCtaText}>Add your first meal</Text>
                  </PressableScale>
                  {yesterdayLog && yesterdayLog.foods.length > 0 && (
                    <PressableScale
                      onPress={async () => {
                        const dateStr = getLocalDateString(currentDate);
                        for (const f of yesterdayLog.foods) {
                          await addFoodToLog(dateStr, {
                            ...f,
                            id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                            loggedAt: new Date().toISOString(),
                          });
                        }
                        toastRef.current?.show(`Copied ${yesterdayLog.foods.length} items from yesterday`, 'success');
                        loadData({ background: true });
                      }}
                      style={[styles.emptyCtaGhost, { borderColor: palette.primary }]}
                    >
                      <Ionicons name="copy-outline" size={12} color={palette.primary} style={{ marginRight: 6 }} />
                      <Text style={[styles.emptyCtaGhostText, { color: palette.primary }]}>Copy yesterday's meals</Text>
                    </PressableScale>
                  )}
                </View>
              )}
            </View>
          </View>
        ) : (
            visibleMeals.map((mealKey, mealIdx) => {
              const items = groupedFoods[mealKey];
              const sumKcal = items.reduce((a, f) => a + (f.calories || 0), 0);
              // Per-meal accent color — gives each meal a distinct visual
              // identity so breakfast/lunch/dinner don't blur together.
              const mealAccent: Record<string, string> = {
                breakfast: '#f59e0b', // amber morning
                lunch:     '#10b981', // emerald midday
                dinner:    '#a855f7', // purple evening
                snack:     '#ec4899', // pink between
                other:     palette.primary,
              };
              const accent = mealAccent[mealKey] || palette.primary;
              return (
                <View
                  key={mealKey}
                  style={[
                    styles.mealCard,
                    {
                      backgroundColor: cardBg,
                      borderColor,
                      marginBottom: mealIdx === visibleMeals.length - 1 ? 0 : 12,
                      borderLeftColor: accent,
                    }
                  ]}
                >
                  <View style={styles.mealHeaderRow}>
                    <View style={[styles.mealHeaderIcon, { backgroundColor: accent + '22' }]}>
                      <FontAwesome5 name={mealIcons[mealKey]} size={12} color={accent} />
                    </View>
                    <Text style={[styles.mealHeaderTextNew, {color: textPrimary}]}>{mealLabels[mealKey]}</Text>
                    <View style={[styles.mealKcalChip, { backgroundColor: accent + '14', borderColor: accent + '40' }]}>
                      <Text style={[styles.mealKcalChipText, {color: accent}]}>{sumKcal} kcal</Text>
                    </View>
                    {isViewingToday && items.length > 0 && (
                      <TouchableOpacity
                        onPress={() => { setSavingMealKey(mealKey); setMealTemplateName(`My ${mealLabels[mealKey].toLowerCase()}`); }}
                        style={styles.mealBookmarkBtn}
                      >
                        <Ionicons name="bookmark-outline" size={15} color={textSecondary} />
                      </TouchableOpacity>
                    )}
                  </View>
                  {items.map((food, idx) => {
                    const isSelected = selectedFoodIds.includes(food.id);
                    return (
                      <TouchableOpacity
                        key={food.id}
                        onLongPress={() => {
                          if (!isSelectionMode) {
                            setIsSelectionMode(true);
                            setSelectedFoodIds([food.id]);
                          }
                        }}
                        onPress={() => {
                          if (isSelectionMode) {
                            toggleSelection(food.id);
                          } else {
                            setEditingFood(food);
                            setTempQuantity(food.quantity.toString());
                            setEditingMealType((food.mealType as MealType) || 'snack');
                          }
                        }}
                        style={[
                          styles.foodItem,
                          {borderBottomColor: borderColor},
                          idx === items.length - 1 && styles.foodItemLast,
                          isSelected && { backgroundColor: isDark ? 'rgba(59, 130, 246, 0.1)' : '#eff6ff' }
                        ]}
                      >
                        {isSelectionMode && (
                          <View style={styles.checkboxContainer}>
                            <Ionicons name={isSelected ? 'checkbox' : 'square-outline'} size={22} color={isSelected ? '#3b82f6' : textSecondary} />
                          </View>
                        )}
                        <View style={styles.foodInfo}>
                          <Text style={[styles.foodName, {color: textPrimary}]}>{food.name}</Text>
                          <Text style={[styles.foodDetail, {color: textSecondary}]}>{food.quantity}{food.quantityUnit}  •  {food.protein}g protein  •  {food.carbs}g carbs  •  {food.fats}g fat</Text>
                        </View>
                        <View style={[styles.foodKcalWrap, {backgroundColor: isDark ? 'rgba(59, 130, 246, 0.1)' : '#f8fafc'}]}>
                          <Text style={styles.foodKcal}>{food.calories}</Text>
                          <Text style={styles.foodKcalTag}>kcal</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              );
            })
        )}
        </EntranceView>

        <View style={styles.versionContainer}>
          <Text style={[styles.versionText, {color: textSecondary}]}>v{APP_VERSION}</Text>
        </View>
        <View style={{height: 60}}/>
      </ScrollView>

      {/* Floating Add-food button — bottom-right, just above the tab bar.
          Shorter path to the most-used action than tapping the bottom tab. */}
      {currentDate.toDateString() === new Date().toDateString() && (
        <PressableScale
          onPress={() => router.push('/(tabs)/add-food')}
          style={[styles.fab, { backgroundColor: palette.primary, shadowColor: palette.primary }]}
        >
          <FontAwesome5 name="plus" size={20} color="#fff" />
        </PressableScale>
      )}

      {/* Confetti milestone celebration — fires once per crossed streak
          threshold (7d / 30d / 100d / 365d). Replaces the legacy gradient
          card with a full-screen particle shower + trophy badge. */}
      <MilestoneCelebration
        visible={milestoneJustHit !== null}
        milestone={milestoneJustHit ?? 0}
        kind="streak"
        onClose={() => setMilestoneJustHit(null)}
      />

      {/* Smart suggester — bottom sheet, recommends foods that fit remaining macros */}
      <SmartSuggesterModal
        visible={suggesterVisible}
        onClose={() => setSuggesterVisible(false)}
        profile={profile}
        log={log}
        dateISO={currentDate}
        onLogged={() => loadData({ background: true })}
      />

      {/* "Save as meal template" modal */}
      {savingMealKey && (
        <Pressable onPress={() => setSavingMealKey(null)} style={styles.tplBackdrop}>
          <Pressable style={[styles.tplBox, { backgroundColor: c.surface, borderColor }]} onPress={(e) => e.stopPropagation()}>
            <Text style={[styles.tplTitle, { color: textPrimary }]}>Save meal as template</Text>
            <Text style={[styles.tplSub, { color: textSecondary }]}>One-tap re-log this combo from Add Food.</Text>
            <TextInput
              style={[styles.tplInput, { backgroundColor: c.surfaceMuted, color: textPrimary, borderColor }]}
              value={mealTemplateName}
              onChangeText={setMealTemplateName}
              placeholder="e.g. Sunday brunch combo"
              placeholderTextColor={textSecondary}
              autoFocus
              selectTextOnFocus
            />
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 14 }}>
              <PressableScale onPress={() => setSavingMealKey(null)} style={[styles.tplBtn, { borderColor, borderWidth: 1 }]}>
                <Text style={[styles.tplBtnText, { color: textSecondary }]}>Cancel</Text>
              </PressableScale>
              <PressableScale
                onPress={handleSaveMealAsTemplate}
                disabled={!mealTemplateName.trim()}
                style={[styles.tplBtn, { backgroundColor: palette.primary }]}
              >
                <Text style={[styles.tplBtnText, { color: '#fff' }]}>Save</Text>
              </PressableScale>
            </View>
          </Pressable>
        </Pressable>
      )}

      <Toast ref={toastRef} />

      {/* Editing Modal */}
      {editingFood && (
          <Modal transparent animationType="fade">
            <View style={styles.modalBackdrop}>
              <View style={[styles.modalBox, {backgroundColor: isDark ? '#0f172a' : '#fff', borderWidth: 1, borderColor: borderColor}]}>
                <Text style={[styles.modalTitle, {color: textPrimary}]}>Edit entry</Text>
                <Text style={[styles.modalSubtitle, {color: textSecondary}]} numberOfLines={2}>{editingFood.name}</Text>

                {/* Meal-type chips — fix wrong-meal-slot mistakes without re-logging */}
                <Text style={[styles.editMealLabel, {color: textSecondary}]}>Meal</Text>
                <View style={styles.editMealRow}>
                  {MEAL_OPTIONS.map(({ key, label, icon }) => {
                    const active = editingMealType === key;
                    return (
                      <PressableScale
                        key={key}
                        onPress={() => setEditingMealType(key)}
                        style={[
                          styles.editMealChip,
                          {
                            borderColor: active ? palette.primary : borderColor,
                            backgroundColor: active ? palette.primary + '1f' : 'transparent',
                          },
                        ]}
                      >
                        <FontAwesome5
                          name={icon}
                          size={11}
                          color={active ? palette.primary : textSecondary}
                          style={{ marginRight: 6 }}
                        />
                        <Text style={[styles.editMealChipText, { color: active ? palette.primary : textSecondary, fontWeight: active ? '900' : '700' }]}>
                          {label}
                        </Text>
                      </PressableScale>
                    );
                  })}
                </View>

                {/* Quantity row — palette-aware (was hardcoded Tailwind blue
                    so it ignored Mango Sunset / Onyx / Forest Run / Indigo
                    Pulse). Input also has explicit text + bg colors for both
                    modes so the number isn't invisible against its own bg. */}
                <View style={{
                  flexDirection: 'row', alignItems: 'center',
                  backgroundColor: isDark ? palette.primary + '26' : palette.primary + '14',
                  padding: 15, borderRadius: 16, marginBottom: 15,
                  borderWidth: 1, borderColor: palette.primary + '33',
                }}>
                  <Text style={{
                    flex: 1, fontSize: 14, fontWeight: '800',
                    color: isDark ? palette.primary : palette.primaryDark,
                  }}>Quantity ({editingFood.quantityUnit})</Text>
                  <TextInput
                    style={{
                      backgroundColor: isDark ? cardBg : '#fff',
                      paddingVertical: 8, paddingHorizontal: 15,
                      borderRadius: 10, fontSize: 18, fontWeight: '900',
                      color: isDark ? textPrimary : palette.primaryDark,
                      width: 80, textAlign: 'center',
                      borderWidth: 1, borderColor: isDark ? borderColor : 'transparent',
                    }}
                    keyboardType="numeric"
                    value={tempQuantity}
                    onChangeText={setTempQuantity}
                    selectTextOnFocus
                    placeholderTextColor={textSecondary}
                  />
                </View>

                <View style={styles.macroRow}>
                  <View style={styles.macroCol}>
                    <Text style={[styles.labelDark, {color: textSecondary}]}>Calories</Text>
                    <Text style={[styles.lockedValue, {color: textPrimary}]}>{projectedKcal}</Text>
                  </View>
                  <View style={styles.macroCol}>
                    <Text style={[styles.labelDark, {color: textSecondary}]}>Protein (g)</Text>
                    <Text style={[styles.lockedValue, {color: textPrimary}]}>{projectedPro}</Text>
                  </View>
                </View>
                <View style={styles.macroRow}>
                  <View style={styles.macroCol}>
                    <Text style={[styles.labelDark, {color: textSecondary}]}>Carbs (g)</Text>
                    <Text style={[styles.lockedValue, {color: textPrimary}]}>{projectedCarb}</Text>
                  </View>
                  <View style={styles.macroCol}>
                    <Text style={[styles.labelDark, {color: textSecondary}]}>Fats (g)</Text>
                    <Text style={[styles.lockedValue, {color: textPrimary}]}>{projectedFat}</Text>
                  </View>
                </View>

                <View style={styles.modalActionRow}>
                  <PressableScale onPress={deleteFood} style={[styles.modalBtn, {backgroundColor: isDark ? 'transparent' : '#fff', borderWidth: 1, borderColor: '#ef4444', flexDirection: 'row', justifyContent: 'center'}]}>
                    <Text style={[styles.modalBtnText, {color: '#ef4444'}]}>Delete</Text>
                  </PressableScale>
                  <PressableScale
                    disabled={isSavingEdit}
                    onPress={async () => {
                      if (isSavingEdit) return;
                      setIsSavingEdit(true);
                      let succeeded = false;
                      try {
                        const updated: FoodItem = {
                          ...editingFood,
                          quantity: parseFloat(tempQuantity) || 0,
                          calories: projectedKcal,
                          protein: projectedPro,
                          carbs: projectedCarb,
                          fats: projectedFat,
                          mealType: editingMealType,
                        };
                        const dateStr = getLocalDateString(currentDate);
                        await updateFoodInLog(dateStr, updated);
                        succeeded = true;
                      } finally {
                        // Stop the spinner immediately. loadData (which can be
                        // slow if Firestore is sluggish) runs fire-and-forget
                        // so the modal closes and the spinner resets right away
                        // — the dashboard refreshes a moment later.
                        setIsSavingEdit(false);
                        if (succeeded) {
                          setEditingFood(null);
                          loadData();
                        }
                      }
                   }} style={[styles.modalBtn, {backgroundColor: palette.primary, flexDirection: 'row', justifyContent: 'center'}]}>
                    {isSavingEdit
                      ? <ActivityIndicator size="small" color="#fff" />
                      : <Text style={[styles.modalBtnText, {color: '#fff'}]}>Save</Text>
                    }
                  </PressableScale>
                </View>

                <TouchableOpacity onPress={() => setEditingFood(null)} style={styles.modalCloseBtn}>
                   <Text style={styles.modalCloseText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 20 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 30 },
  emptyText: { fontSize: 24, fontWeight: '800', textAlign: 'center', marginBottom: 10 },
  subText: { fontSize: 16, textAlign: 'center', lineHeight: 24 },
  
  dateSelectorRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 24, paddingVertical: 14, paddingHorizontal: 20, marginBottom: 20, shadowColor: '#000', shadowOffset: { width:0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 10, elevation: 4, borderWidth: 1 },
  dateCenter: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  dateTitle: { fontSize: 16, fontWeight: '800', letterSpacing: 0.5 },
  todayResetBtn: { backgroundColor: '#3b82f6', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  todayResetText: { color: '#fff', fontSize: 10, fontWeight: '900' },

  // 7-day strip
  dayStripRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, gap: 8 },
  dayStripScroll: { gap: 8, paddingRight: 4 },
  dayChip: { width: 48, paddingVertical: 10, borderRadius: 16, alignItems: 'center', borderWidth: 1 },
  dayChipLetter: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5, marginBottom: 4 },
  dayChipNumber: { fontSize: 18, fontWeight: '900', letterSpacing: -0.5 },
  dayChipTodayDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#3b82f6', marginTop: 4 },
  dayStripIconBtn: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },

  headerBlock: { marginTop: 5, marginBottom: 20 },
  /** Bottom margin around the alt-style heroes so the next section
      (7-day summary / water) doesn't crowd the bottom edge. */
  heroSpacer: { marginBottom: 22 },

  // Pacing alert (once-per-day "you're behind/ahead" nudge)
  pacingCard: {
    flexDirection: 'row', alignItems: 'center',
    padding: 14, borderRadius: 16, borderWidth: 1, marginBottom: 14,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06, shadowRadius: 8, elevation: 2,
  },
  pacingIcon: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  pacingTitle: { fontSize: 13, fontWeight: '900', letterSpacing: -0.2 },
  pacingBody: { fontSize: 11, fontWeight: '500', marginTop: 2, lineHeight: 15 },
  pacingDismissBtn: { padding: 6 },

  // "What can I eat now?" entry button
  suggesterBtn: {
    flexDirection: 'row', alignItems: 'center',
    padding: 14, borderRadius: 16, borderWidth: 1, marginBottom: 18,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06, shadowRadius: 8, elevation: 2,
  },
  suggesterIcon: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  suggesterTitle: { fontSize: 14, fontWeight: '900', letterSpacing: -0.2 },
  suggesterSub: { fontSize: 11, fontWeight: '500', marginTop: 2 },
  quoteCard: {
    borderRadius: 16, padding: 16, borderWidth: 1, marginBottom: 18,
    flexDirection: 'column', position: 'relative',
  },
  quoteIconWrap: { marginBottom: 8 },
  quoteText: { fontSize: 14, fontWeight: '600', lineHeight: 20, fontStyle: 'italic' },
  quoteAuthor: { fontSize: 11, fontWeight: '700', marginTop: 8, letterSpacing: 0.3 },
  greeting: { fontSize: 13, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1.5 },
  headerTitle: { fontSize: 36, fontWeight: '900', letterSpacing: -1 },
  
  heroCard: { borderRadius: 24, padding: 25, marginBottom: 25, shadowColor: '#2563eb', shadowOffset: { width:0, height: 12 }, shadowOpacity: 0.35, shadowRadius: 20, elevation: 10, overflow: 'hidden' },
  heroOrb1: { position: 'absolute', top: -60, right: -50, width: 180, height: 180, borderRadius: 90 },
  heroOrb2: { position: 'absolute', bottom: -80, left: -60, width: 200, height: 200, borderRadius: 100 },
  heroRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 },
  heroTitle: { color: '#bfdbfe', fontSize: 12, fontWeight: '800', letterSpacing: 1.5, marginBottom: 6 },
  heroValue: { color: '#fff', fontSize: 48, fontWeight: '900', letterSpacing: -2 },
  heroTarget: { color: '#dbeafe', fontSize: 15, fontWeight: '600' },
  heroIconWrap: { backgroundColor: 'rgba(255,255,255,0.2)', padding: 14, borderRadius: 20 },
  progressTrackBig: { height: 10, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 5, overflow: 'hidden', marginBottom: 15 },
  progressFillBig: { height: '100%', backgroundColor: '#fff', borderRadius: 5 },
  heroRemaining: { color: '#eff6ff', fontSize: 15, fontWeight: '500' },
  
  waterQuickCard: { borderRadius: 24, padding: 20, marginBottom: 25, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', shadowColor: '#000', shadowOffset: { width:0, height: 6 }, shadowOpacity: 0.1, shadowRadius: 15, elevation: 4, borderWidth: 1 },
  waterInfo: { flexDirection: 'row', alignItems: 'center' },
  waterIconContainer: { padding: 12, borderRadius: 16, marginRight: 15 },
  waterCardTitle: { fontSize: 16, fontWeight: '800' },
  waterCardSub: { fontSize: 13, fontWeight: '600', marginTop: 2 },
  waterActionRow: { flexDirection: 'row', gap: 10 },
  waterBtnIcon: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  goalAchievedBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.2)', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 12, marginBottom: 8 },
  goalAchievedText: { color: '#fff', fontWeight: '800', marginLeft: 6, fontSize: 11, textTransform: 'uppercase' },

  sectionHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15, paddingRight: 5 },
  sectionHeader: { fontSize: 20, fontWeight: '900', marginLeft: 5, letterSpacing: -0.5 },
  selectBtn: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 10 },
  selectBtnText: { fontSize: 13, fontWeight: '800', textTransform: 'uppercase' },
  
  bulkDeleteBar: { backgroundColor: '#ef4444', padding: 12, borderRadius: 12, marginBottom: 15, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  bulkDeleteBarStandalone: { backgroundColor: '#ef4444', padding: 12, borderRadius: 12, marginBottom: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', shadowColor: '#ef4444', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 6 },
  bulkDeleteText: { color: '#fff', fontSize: 13, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 0.5 },
  checkboxContainer: { marginRight: 15, justifyContent: 'center' },
  macrosCard: { borderRadius: 24, padding: 20, marginBottom: 25, shadowColor: '#000', shadowOffset: { width:0, height: 6 }, shadowOpacity: 0.1, shadowRadius: 15, elevation: 4, borderWidth: 1 },
  progressBlock: { marginBottom: 20 },
  progressLabelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  progressLabel: { fontSize: 13, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 },
  progressValue: { fontSize: 14, fontWeight: '700' },
  macroPctPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, marginLeft: 8 },
  macroPctText: { fontSize: 11, fontWeight: '900' },
  progressTrack: { height: 14, borderRadius: 7, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 7 },
  
  logCard: { borderRadius: 24, padding: 20, shadowColor: '#000', shadowOffset: { width:0, height: 6 }, shadowOpacity: 0.1, shadowRadius: 15, elevation: 4, borderWidth: 1 },
  emptyLogContainer: { alignItems: 'center', paddingVertical: 30, paddingHorizontal: 10 },
  emptyIconCircle: { width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center', marginBottom: 14 },
  emptyTitle: { fontSize: 16, fontWeight: '900', marginBottom: 4 },
  emptyBody: { fontSize: 13, fontWeight: '500', textAlign: 'center', marginBottom: 16 },
  emptyCta: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 18, borderRadius: 999 },
  emptyCtaText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  emptyLog: { fontWeight: '600', fontSize: 15 },
  foodItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, paddingVertical: 18 },
  foodItemLast: { borderBottomWidth: 0, paddingBottom: 0 },
  foodInfo: { flex: 1 },
  foodName: { fontSize: 16, fontWeight: '800', marginBottom: 6 },
  foodDetail: { fontSize: 13, fontWeight: '600' },
  foodKcalWrap: { alignItems: 'flex-end', marginLeft: 15, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 },
  foodKcal: { fontSize: 18, fontWeight: '900', color: '#3b82f6' },
  foodKcalTag: { fontSize: 10, fontWeight: '800', color: '#94a3b8', textTransform: 'uppercase', marginTop: 2 },

  // Modal styles
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalBox: { borderRadius: 24, padding: 25, width: '100%', shadowColor: '#000', shadowOffset: {height: 10, width: 0}, shadowOpacity: 0.3, shadowRadius: 20, elevation: 10 },
  modalTitle: { fontSize: 24, fontWeight: '900', marginBottom: 4, letterSpacing: -0.5 },
  modalSubtitle: { fontSize: 14, fontWeight: '600', marginBottom: 14 },
  editMealLabel: { fontSize: 11, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 },
  editMealRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  editMealChip: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1 },
  editMealChipText: { fontSize: 12 },

  syncBanner: { backgroundColor: '#dc2626', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 12, borderRadius: 12, marginBottom: 16 },
  syncBannerText: { color: '#fff', fontSize: 13, fontWeight: '700', flex: 1 },

  // Skeleton loader
  skelLine: { borderRadius: 6 },
  skelBlock: { borderRadius: 16 },

  // Summary row (streak + 7-day chart)
  summaryRow: { flexDirection: 'row', gap: 12, marginBottom: 25 },
  streakCard: { flex: 1, borderRadius: 24, padding: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  streakIconWrap: { marginBottom: 6 },
  streakNumber: { fontSize: 32, fontWeight: '900', letterSpacing: -1 },
  streakLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 },

  // Macro proportion bar
  macroPropWrap: { marginBottom: 18 },
  macroPropLabel: { fontSize: 9, fontWeight: '900', letterSpacing: 1.2, marginBottom: 8 },
  macroPropBar: { flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden' },
  macroPropLegend: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  macroPropLegendItem: { flexDirection: 'row', alignItems: 'center' },
  macroPropDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  macroPropLegendText: { fontSize: 11, fontWeight: '800' },

  // Quick-add recents strip
  quickAddRow: { gap: 10, paddingRight: 8, paddingBottom: 4 },
  quickAddChip: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12, minWidth: 200, maxWidth: 240, marginBottom: 14 },
  quickAddPlus: { width: 24, height: 24, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  quickAddName: { fontSize: 13, fontWeight: '800' },
  quickAddSub: { fontSize: 11, fontWeight: '600', marginTop: 1 },

  // Welcome card (first-time orientation)
  welcomeCard: { borderRadius: 18, padding: 16, marginBottom: 18, shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.2, shadowRadius: 12, elevation: 6 },
  welcomeHeaderRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  welcomeEmoji: { fontSize: 18, marginRight: 8 },
  welcomeTitle: { color: '#fff', fontSize: 16, fontWeight: '900', flex: 1, letterSpacing: -0.2 },
  welcomeClose: { width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)', justifyContent: 'center', alignItems: 'center' },
  welcomeTipRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 4 },
  welcomeBullet: { color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: '900', marginRight: 8, lineHeight: 18 },
  welcomeTip: { color: '#fff', fontSize: 12, fontWeight: '600', lineHeight: 18, flex: 1 },

  // Hero pacing line
  heroPacing: { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: '600', marginTop: 6 },

  // Cheat-day pill
  cheatDayBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1 },
  cheatDayText: { fontSize: 11, fontWeight: '900', letterSpacing: 0.4 },

  // Empty-state ghost CTA (for "Copy yesterday's meals")
  emptyCtaGhost: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1 },
  emptyCtaGhostText: { fontSize: 12, fontWeight: '800' },

  // Save-as-meal-template modal
  tplBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 28, zIndex: 9500 },
  tplBox: { borderRadius: 20, padding: 22, borderWidth: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.3, shadowRadius: 16, elevation: 12 },
  tplTitle: { fontSize: 17, fontWeight: '900', letterSpacing: -0.2 },
  tplSub: { fontSize: 12, fontWeight: '500', marginTop: 4, marginBottom: 14 },
  tplInput: { borderWidth: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14, fontSize: 15, fontWeight: '700' },
  tplBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
  tplBtnText: { fontSize: 13, fontWeight: '800' },

  // FAB
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 90,
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 10,
  },

  // Milestone celebration
  milestoneOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center', padding: 30, zIndex: 9000 },
  milestoneCard: { paddingVertical: 36, paddingHorizontal: 32, borderRadius: 24, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.4, shadowRadius: 24, elevation: 20 },
  milestoneTitle: { color: '#fff', fontSize: 28, fontWeight: '900', letterSpacing: -0.5, marginTop: 12 },
  milestoneSub: { color: 'rgba(255,255,255,0.9)', fontSize: 14, fontWeight: '600', marginTop: 8, lineHeight: 20, textAlign: 'center', maxWidth: 240 },
  milestoneTap: { color: 'rgba(255,255,255,0.65)', fontSize: 11, fontWeight: '700', marginTop: 18, letterSpacing: 0.5 },

  // Weight card v2 (column layout to fit forecast + inline log)
  weightCardV2: { borderRadius: 24, padding: 18, marginBottom: 25, borderWidth: 1 },
  weightForecastBox: { marginTop: 14, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1 },
  weightForecastText: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  weightQuickRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14 },
  weightQuickInputWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 12 },
  weightQuickInput: { flex: 1, paddingVertical: 10, fontSize: 14, fontWeight: '700' },
  weightQuickSuffix: { fontSize: 12, fontWeight: '700', marginLeft: 6 },
  weightQuickBtn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12, marginLeft: 8, minWidth: 56, alignItems: 'center', flexDirection: 'row', justifyContent: 'center' },
  weightQuickBtnText: { color: '#fff', fontWeight: '800', fontSize: 13 },

  // Weight card (legacy — keep so old refs don't break)
  weightCard: { flexDirection: 'row', alignItems: 'center', borderRadius: 24, padding: 18, marginBottom: 25, borderWidth: 1 },
  weightTitle: { fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 },
  weightValue: { fontSize: 28, fontWeight: '900', letterSpacing: -1 },
  weightUnit: { fontSize: 14, fontWeight: '700' },
  weightDelta: { fontSize: 12, fontWeight: '700', marginLeft: 6 },
  sparklineWrap: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 36, marginLeft: 16 },
  sparklineBar: { width: 4, borderRadius: 2 },

  weekCard: { borderRadius: 24, padding: 18, marginBottom: 25, borderWidth: 1 },
  weekHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  weekTitle: { fontSize: 16, fontWeight: '800' },
  weekAvg: { fontSize: 12, fontWeight: '700' },
  weekBarsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', height: 80 },
  weekBarCol: { alignItems: 'center', flex: 1 },
  weekBar: { width: 16, borderRadius: 4 },
  weekDay: { fontSize: 10, fontWeight: '700', marginTop: 6 },

  mealHeaderRow: { flexDirection: 'row', alignItems: 'center', paddingTop: 4, paddingBottom: 14 },
  mealHeaderText: { fontSize: 11, fontWeight: '900', letterSpacing: 1, flex: 1 },
  mealHeaderKcal: { fontSize: 11, fontWeight: '700' },

  // ── Per-meal cards (Dashboard v3) ─────────────────────────────────────
  // Each visible meal gets its own card with a colored left border and a
  // distinct accent dot — breakfast (amber), lunch (emerald), dinner
  // (purple), snack (pink). This replaces the single tightly-packed log
  // card that used to mush all three meals together.
  mealCard: {
    borderRadius: 18,
    padding: 16,
    paddingLeft: 18,
    borderWidth: 1,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.07,
    shadowRadius: 12,
    elevation: 2,
  },
  mealHeaderIcon: {
    width: 26, height: 26, borderRadius: 9,
    justifyContent: 'center', alignItems: 'center',
    marginRight: 10,
  },
  mealHeaderTextNew: {
    flex: 1, fontSize: 14, fontWeight: '900', letterSpacing: -0.2,
  },
  mealKcalChip: {
    paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 100, borderWidth: 1,
  },
  mealKcalChipText: { fontSize: 11, fontWeight: '900', letterSpacing: 0.2 },
  mealBookmarkBtn: { padding: 6, marginLeft: 6 },
  labelDark: { fontSize: 12, fontWeight: '800', textTransform: 'uppercase', marginBottom: 6, letterSpacing: 1 },
  inputLight: { borderWidth: 1, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 16, fontSize: 16, fontWeight: '700', marginBottom: 15 },
  macroRow: { flexDirection: 'row', gap: 15 },
  macroCol: { flex: 1 },
  lockedValue: { fontSize: 24, fontWeight: '900', marginTop: 10 },
  modalActionRow: { flexDirection: 'row', gap: 15, marginTop: 10 },
  modalBtn: { flex: 1, paddingVertical: 16, borderRadius: 12, alignItems: 'center' },
  modalBtnText: { fontWeight: '800', fontSize: 15 },
  modalCloseBtn: { marginTop: 20, alignItems: 'center' },
  modalCloseText: { color: '#94a3b8', fontWeight: '700', fontSize: 14 },
  versionContainer: { paddingVertical: 10, alignItems: 'center', opacity: 0.5 },
  versionText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 }
});
