import React, { useState, useCallback, useContext, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, Dimensions, TouchableOpacity, Modal, TextInput, Alert, Platform, Animated, Easing } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { getProfile, getDailyLog, addWaterToLog, updateFoodInLog, removeFoodFromLog, removeMultipleFoodsFromLog, getAuthState, getSyncStatus, SyncStatus, computeKcalStreak, getWeightHistory } from '../../src/utils/storage';
import { getLocalDateString, getRecentDateStrings } from '../../src/utils/date';
import { UserProfile, DailyLog, FoodItem, MealType, WeightEntry } from '../../src/types';
import { tokens } from '../../src/theme/tokens';
import { EntranceView } from '../../src/components/EntranceView';
import { AnimatedNumber } from '../../src/components/AnimatedNumber';
import { Shimmer } from '../../src/components/Shimmer';
import { FontAwesome5 } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import DateTimePicker from '@react-native-community/datetimepicker';
import { ThemeContext } from '../../src/context/ThemeContext';
import { useDate } from '../../src/context/DateContext';
import { Ionicons } from '@expo/vector-icons';
import { APP_VERSION } from '../../src/utils/version';

const { width } = Dimensions.get('window');

export default function DashboardScreen() {
  const { theme } = useContext(ThemeContext);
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
  
  const { selectedDate: currentDate, setSelectedDate: setCurrentDate } = useDate();
  const [showPicker, setShowPicker] = useState(false);

  const [editingFood, setEditingFood] = useState<FoodItem | null>(null);
  const [tempQuantity, setTempQuantity] = useState('');

  // Bulk Selection
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedFoodIds, setSelectedFoodIds] = useState<string[]>([]);

  // Theme configuration
  const bgColors = (isDark ? ['#050811', '#0f172a', '#1e293b'] : ['#f8fafc', '#f1f5f9', '#e2e8f0']) as readonly [string, string, ...string[]];
  const cardBg = isDark ? 'rgba(30, 41, 59, 0.6)' : '#ffffff';
  const textPrimary = isDark ? '#f8fafc' : '#1e293b';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';
  const borderColor = isDark ? 'rgba(255,255,255,0.08)' : '#cbd5e1';
  
  const getGreeting = () => {
    const hours = new Date().getHours();
    if (hours < 12) return 'Good morning';
    if (hours < 17) return 'Good afternoon';
    return 'Good evening';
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

  const loadData = async () => {
    try {
      const [prof, email, sync] = await Promise.all([getProfile(), getAuthState(), getSyncStatus()]);
      setProfile(prof);
      setAuthEmail(email);
      setSyncStatus(sync);

      const dateStr = getLocalDateString(currentDate);
      const daily = await getDailyLog(dateStr);
      setLog(daily);
      setWater(daily?.waterIntake ?? 0);

      // 7-day kcal trail, streak, and weight history — only when viewing
      // today, to keep loads cheap on past-day browsing.
      if (dateStr === getLocalDateString(new Date())) {
        const dates = getRecentDateStrings(7);
        const logs = await Promise.all(dates.map(d => getDailyLog(d)));
        setWeekKcal(logs.map(l => l?.totalCalories ?? 0));

        if (prof?.targetCalories) {
          setStreakDays(await computeKcalStreak(prof.targetCalories));
        }
        setWeightHistory(await getWeightHistory());
      }
    } catch (e: any) {
      console.error('loadData failed', e);
      Alert.alert("Couldn't refresh", "Pull down to try again.");
    } finally {
      setInitialLoadDone(true);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [currentDate])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const forceSync = async () => {
    try {
      setRefreshing(true);
      await loadData();
      Alert.alert('Synced', 'Latest data pulled from the cloud.');
    } catch (e) {
      Alert.alert("Sync failed", "Check your internet connection.");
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

  const handleAddWater = async () => {
    try {
      const dateStr = getLocalDateString(currentDate);
      await addWaterToLog(dateStr, 1);
      loadData();
    } catch (e: any) {
      Alert.alert('Water', "Couldn't save — try again.");
    }
  };

  const handleRemoveWater = async () => {
    try {
      if (water <= 0) return;
      const dateStr = getLocalDateString(currentDate);
      await addWaterToLog(dateStr, -1);
      loadData();
    } catch (e: any) {
      Alert.alert('Water', "Couldn't update — try again.");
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
    Alert.alert('Delete this entry?', `Remove "${editingFood.name}" from your log?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
          const dateStr = getLocalDateString(currentDate);
          await removeFoodFromLog(dateStr, editingFood.id);
          setEditingFood(null);
          loadData();
        }
      }
    ]);
  };

  const toggleSelection = (id: string) => {
    setSelectedFoodIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleBulkDelete = async () => {
    if (selectedFoodIds.length === 0) return;
    Alert.alert('Delete entries?', `Remove ${selectedFoodIds.length} items from your log?`, [
       { text: 'Cancel', style: 'cancel' },
       { text: 'Delete', style: 'destructive', onPress: async () => {
           const dateStr = getLocalDateString(currentDate);
           await removeMultipleFoodsFromLog(dateStr, selectedFoodIds);
           setSelectedFoodIds([]);
           setIsSelectionMode(false);
           loadData();
       }}
    ]);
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

  // Streak flame pulse — only animates while the streak is active.
  const flamePulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (streakDays > 0) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(flamePulse, { toValue: 1.18, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.timing(flamePulse, { toValue: 1,    duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        ])
      );
      loop.start();
      return () => loop.stop();
    }
  }, [streakDays]);

  // Skeleton loader: shown briefly on first mount before AsyncStorage read
  // resolves. The shimmer sweep makes the placeholder feel alive instead of
  // looking like a frozen UI.
  if (!initialLoadDone) {
    return (
      <LinearGradient colors={bgColors} style={styles.container}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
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

  const kcalDiff = profile.targetCalories - consumedCal;
  const kcalRemainingText = kcalDiff >= 0 
    ? `${kcalDiff} kcal remaining today` 
    : `Over target by ${Math.abs(kcalDiff)} kcal`;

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
    const widthPercent = Math.min((consumed / safeTarget) * 100, 100);
    return (
      <View style={styles.progressBlock} key={label}>
        <View style={styles.progressLabelRow}>
          <Text style={[styles.progressLabel, {color: textPrimary}]}>{label}</Text>
          <Text style={[styles.progressValue, {color: textSecondary}]}>{consumed} / {target}g</Text>
        </View>
        <View style={[styles.progressTrack, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : bgColorLocal }]}>
          <LinearGradient
            colors={gradientColors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.progressFill, { width: `${widthPercent}%` }]}
          />
        </View>
      </View>
    );
  };

  return (
    <LinearGradient colors={bgColors} style={styles.container}>
      {showPicker && (
        <DateTimePicker
          value={currentDate}
          mode="date"
          display="default"
          onChange={onDateChange}
        />
      )}

      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#3b82f6" />}
      >
        <View style={[styles.dateSelectorRow, {backgroundColor: cardBg, borderColor: borderColor}]}>
          <TouchableOpacity onPress={() => setShowPicker(true)} style={styles.dateCenter}>
            <FontAwesome5 name="calendar-alt" size={16} color="#3b82f6" style={{marginRight: 10}}/>
            <Text style={[styles.dateTitle, {color: textPrimary}]}>
              {currentDate.toDateString() === new Date().toDateString() ? 'Today' : currentDate.toLocaleDateString(undefined, {weekday: 'short', month: 'short', day: 'numeric'})}
            </Text>
            <FontAwesome5 name="chevron-down" size={12} color="#94a3b8" style={{marginLeft: 10}}/>
          </TouchableOpacity>
          
          {currentDate.toDateString() !== new Date().toDateString() && (
            <TouchableOpacity 
              onPress={() => {
                setCurrentDate(new Date());
                loadData();
              }}
              style={styles.todayResetBtn}
            >
              <Text style={styles.todayResetText}>TODAY</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity onPress={forceSync} style={{marginLeft: 10, padding: 5}}>
            <Ionicons name="cloud-download-outline" size={20} color="#3b82f6" />
          </TouchableOpacity>
        </View>
        
        <View style={styles.headerBlock}>
          <Text style={[styles.greeting, {color: textSecondary}]}>{getGreeting()},</Text>
          <Text style={[styles.headerTitle, {color: textPrimary}]}>{displayName}!</Text>
        </View>

        {!syncStatus.ok && (
          <TouchableOpacity onPress={forceSync} style={styles.syncBanner}>
            <Ionicons name="cloud-offline-outline" size={16} color="#fff" style={{marginRight: 8}} />
            <Text style={styles.syncBannerText} numberOfLines={2}>
              Cloud sync failed{syncStatus.lastErrorAt ? ` at ${new Date(syncStatus.lastErrorAt).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}` : ''}. Tap to retry.
            </Text>
          </TouchableOpacity>
        )}

        <EntranceView delay={60}>
          <LinearGradient
            colors={['#1e3a8a', '#2563eb', '#3b82f6']}
            start={{x: 0, y: 0}}
            end={{x: 1, y: 1}}
            style={styles.heroCard}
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
                <Text style={styles.heroTitle}>CALORIES TODAY</Text>
                <AnimatedNumber value={consumedCal} style={styles.heroValue} />
                <Text style={styles.heroTarget}>of {profile.targetCalories} kcal target</Text>
              </View>
              <View style={styles.heroIconWrap}>
                <FontAwesome5 name="fire" size={28} color="#fff" />
              </View>
            </View>

            <View style={styles.progressTrackBig}>
              <View style={[styles.progressFillBig, { width: `${calPercent}%` }]} />
            </View>

            <Text style={styles.heroRemaining}>
              {kcalRemainingText}
            </Text>
          </LinearGradient>
        </EntranceView>

        {/* 7-day mini summary — only shown when viewing today */}
        {weekKcal.length === 7 && currentDate.toDateString() === new Date().toDateString() && (
          <EntranceView delay={120} style={styles.summaryRow}>
            {/* Streak card */}
            <View style={[styles.streakCard, {backgroundColor: cardBg, borderColor}]}>
              <Animated.View style={[styles.streakIconWrap, { transform: [{ scale: streakDays > 0 ? flamePulse : 1 }] }]}>
                <FontAwesome5 name="fire" size={18} color={streakDays > 0 ? tokens.brand.streak : textSecondary} solid={streakDays > 0} />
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
                      <View style={[styles.weekBar, { height: h, backgroundColor: isToday ? tokens.brand.primary : (isDark ? 'rgba(59,130,246,0.4)' : '#bfdbfe') }]} />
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

        {/* Weight trend mini card */}
        {weightHistory.length >= 2 && currentDate.toDateString() === new Date().toDateString() && (() => {
          const recent = weightHistory.slice(-14);
          const minW = Math.min(...recent.map(e => e.weight));
          const maxW = Math.max(...recent.map(e => e.weight));
          const range = Math.max(0.5, maxW - minW);
          const first = recent[0].weight;
          const last = recent[recent.length - 1].weight;
          const delta = last - first;
          const trendIcon = Math.abs(delta) < 0.2 ? 'arrow-right' : delta > 0 ? 'arrow-trend-up' : 'arrow-trend-down';
          const trendColor = Math.abs(delta) < 0.2 ? textSecondary
            : (profile.goal === 'cutting' ? (delta < 0 ? '#10b981' : '#ef4444')
              : profile.goal === 'bulking' ? (delta > 0 ? '#10b981' : '#ef4444')
              : textSecondary);
          return (
            <EntranceView delay={180}>
            <View style={[styles.weightCard, {backgroundColor: cardBg, borderColor}]}>
              <View style={{flex: 1}}>
                <Text style={[styles.weightTitle, {color: textPrimary}]}>Weight</Text>
                <View style={{flexDirection: 'row', alignItems: 'baseline'}}>
                  <Text style={[styles.weightValue, {color: textPrimary}]}>{last.toFixed(1)}</Text>
                  <Text style={[styles.weightUnit, {color: textSecondary}]}> kg</Text>
                </View>
                <View style={{flexDirection: 'row', alignItems: 'center', marginTop: 4}}>
                  <FontAwesome5 name={trendIcon} size={11} color={trendColor} solid />
                  <Text style={[styles.weightDelta, {color: trendColor}]}>
                    {delta > 0 ? '+' : ''}{delta.toFixed(1)} kg over {recent.length}d
                  </Text>
                </View>
              </View>
              {/* Sparkline */}
              <View style={styles.sparklineWrap}>
                {recent.map((entry, i) => {
                  const h = 4 + Math.round(((entry.weight - minW) / range) * 28);
                  return (
                    <View key={entry.date} style={[styles.sparklineBar, { height: h, backgroundColor: i === recent.length - 1 ? tokens.brand.primary : (isDark ? 'rgba(59,130,246,0.4)' : '#bfdbfe') }]} />
                  );
                })}
              </View>
            </View>
            </EntranceView>
          );
        })()}

        <LinearGradient 
           colors={waterAchieved ? ['#14b8a6', '#0d9488'] : (isDark ? ['rgba(30, 41, 59, 0.8)', 'rgba(30, 41, 59, 0.8)'] : ['#fff', '#fff'])}
           start={{x:0, y:0}} end={{x:1, y:1}}
           style={[styles.waterQuickCard, {borderColor: waterAchieved ? 'transparent' : borderColor}]}
        >
          <View style={styles.waterInfo}>
             <View style={[styles.waterIconContainer, waterAchieved ? {backgroundColor: 'rgba(255,255,255,0.3)'} : {backgroundColor: isDark ? 'rgba(59, 130, 246, 0.2)' : '#ebf8ff'}]}>
               <FontAwesome5 name="tint" size={20} color={waterAchieved ? "#fff" : "#3b82f6"} />
             </View>
             <View>
               <Text style={[styles.waterCardTitle, {color: waterAchieved ? '#fff' : textPrimary}]}>Daily Water</Text>
               <Text style={[styles.waterCardSub, {color: waterAchieved ? '#ccfbf1' : textSecondary}]}>{water} / {targetWater} glasses</Text>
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
               <TouchableOpacity style={[styles.waterBtnIcon, {borderColor: waterAchieved ? 'rgba(255,255,255,0.5)' : borderColor}]} onPress={handleRemoveWater}>
                 <FontAwesome5 name="minus" size={14} color={waterAchieved ? "#fff" : textSecondary}/>
               </TouchableOpacity>
               <TouchableOpacity style={[styles.waterBtnIcon, {backgroundColor: waterAchieved ? '#fff' : '#3b82f6', borderColor: waterAchieved ? '#fff' : '#3b82f6'}]} onPress={handleAddWater}>
                 <FontAwesome5 name="plus" size={14} color={waterAchieved ? "#0f766e" : "#fff"}/>
               </TouchableOpacity>
            </View>
          </View>
        </LinearGradient>

        <EntranceView delay={240}>
          <Text style={[styles.sectionHeader, {color: textPrimary}]}>Macros</Text>
          <View style={[styles.macrosCard, {backgroundColor: cardBg, borderColor: borderColor}]}>
            {renderProgressBar('Protein', log?.totalProtein || 0, profile.macroSplit.protein, ['#f87171', '#dc2626'], '#fee2e2')}
            {renderProgressBar('Carbs', log?.totalCarbs || 0, profile.macroSplit.carbs, ['#2dd4bf', '#0d9488'], '#ccfbf1')}
            {renderProgressBar('Fats', log?.totalFats || 0, profile.macroSplit.fats, ['#facc15', '#ca8a04'], '#fef08a')}
          </View>
        </EntranceView>

         <EntranceView delay={300}>
         <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionHeader, {color: textPrimary}]}>Today's meals</Text>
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
              <Text style={[styles.selectBtnText, { color: '#3b82f6' }]}>
                {isSelectionMode ? 'Cancel' : 'Select'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={[styles.logCard, {backgroundColor: cardBg, borderColor: borderColor}]}>
          {isSelectionMode && selectedFoodIds.length > 0 && (
            <TouchableOpacity onPress={handleBulkDelete} style={styles.bulkDeleteBar}>
               <FontAwesome5 name="trash-alt" size={12} color="#fff" style={{marginRight: 8}}/>
               <Text style={styles.bulkDeleteText}>Delete selected ({selectedFoodIds.length})</Text>
            </TouchableOpacity>
          )}

          {(!log || log.foods.length === 0) ? (
            <View style={styles.emptyLogContainer}>
              <FontAwesome5 name="utensils" size={24} color={textSecondary} style={{marginBottom: 10}}/>
              <Text style={[styles.emptyLog, {color: textSecondary}]}>Nothing logged yet today.</Text>
              <Text style={[styles.emptyLog, {color: textSecondary, fontSize: 13, fontWeight: '500', marginTop: 6}]}>Head to "Add food" to log your first meal.</Text>
            </View>
          ) : (
            visibleMeals.map((mealKey, mealIdx) => {
              const items = groupedFoods[mealKey];
              const sumKcal = items.reduce((a, f) => a + (f.calories || 0), 0);
              return (
                <View key={mealKey} style={{marginBottom: mealIdx === visibleMeals.length - 1 ? 0 : 18}}>
                  <View style={styles.mealHeaderRow}>
                    <FontAwesome5 name={mealIcons[mealKey]} size={11} color={textSecondary} style={{marginRight: 7}} />
                    <Text style={[styles.mealHeaderText, {color: textSecondary}]}>{mealLabels[mealKey].toUpperCase()}</Text>
                    <Text style={[styles.mealHeaderKcal, {color: textSecondary}]}>{sumKcal} kcal</Text>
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
        </View>
        </EntranceView>

        <View style={styles.versionContainer}>
          <Text style={[styles.versionText, {color: textSecondary}]}>v{APP_VERSION}</Text>
        </View>
        <View style={{height: 60}}/>
      </ScrollView>

      {/* Editing Modal */}
      {editingFood && (
          <Modal transparent animationType="fade">
            <View style={styles.modalBackdrop}>
              <View style={[styles.modalBox, {backgroundColor: isDark ? '#0f172a' : '#fff', borderWidth: 1, borderColor: borderColor}]}>
                <Text style={[styles.modalTitle, {color: textPrimary}]}>Adjust quantity</Text>
                <Text style={[styles.modalSubtitle, {color: textSecondary}]} numberOfLines={2}>{editingFood.name}</Text>

                <View style={{flexDirection: 'row', alignItems: 'center', backgroundColor: isDark?'rgba(59, 130, 246, 0.2)':'#eff6ff', padding: 15, borderRadius: 16, marginBottom: 15}}>
                   <Text style={{flex: 1, fontSize: 14, fontWeight: '800', color: isDark? '#93c5fd' : '#1e3a8a'}}>Quantity ({editingFood.quantityUnit})</Text>
                   <TextInput style={{backgroundColor: '#fff', paddingVertical: 8, paddingHorizontal: 15, borderRadius: 10, fontSize: 18, fontWeight: '900', color: '#1e293b', width: 80, textAlign: 'center'}} keyboardType="numeric" value={tempQuantity} onChangeText={setTempQuantity} />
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
                  <TouchableOpacity onPress={deleteFood} style={[styles.modalBtn, {backgroundColor: isDark ? 'transparent' : '#fff', borderWidth: 1, borderColor: '#ef4444'}]}>
                    <Text style={[styles.modalBtnText, {color: '#ef4444'}]}>Delete</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={async () => {
                     // Save directly with the freshly-computed values instead of
                     // round-tripping through state. The previous setEditingFood
                     // + setTimeout(saveFoodEdits) pattern hit a stale-closure
                     // bug where saveFoodEdits captured the OLD editingFood from
                     // its render, so totals never updated.
                     const updated: FoodItem = {
                       ...editingFood,
                       quantity: parseFloat(tempQuantity) || 0,
                       calories: projectedKcal,
                       protein: projectedPro,
                       carbs: projectedCarb,
                       fats: projectedFat,
                     };
                     const dateStr = getLocalDateString(currentDate);
                     await updateFoodInLog(dateStr, updated);
                     setEditingFood(null);
                     loadData();
                  }} style={[styles.modalBtn, {backgroundColor: '#3b82f6'}]}>
                    <Text style={[styles.modalBtnText, {color: '#fff'}]}>Save</Text>
                  </TouchableOpacity>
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

  headerBlock: { marginTop: 5, marginBottom: 20 },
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
  bulkDeleteText: { color: '#fff', fontSize: 13, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 0.5 },
  checkboxContainer: { marginRight: 15, justifyContent: 'center' },
  macrosCard: { borderRadius: 24, padding: 20, marginBottom: 25, shadowColor: '#000', shadowOffset: { width:0, height: 6 }, shadowOpacity: 0.1, shadowRadius: 15, elevation: 4, borderWidth: 1 },
  progressBlock: { marginBottom: 20 },
  progressLabelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  progressLabel: { fontSize: 13, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 },
  progressValue: { fontSize: 14, fontWeight: '700' },
  progressTrack: { height: 14, borderRadius: 7, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 7 },
  
  logCard: { borderRadius: 24, padding: 20, shadowColor: '#000', shadowOffset: { width:0, height: 6 }, shadowOpacity: 0.1, shadowRadius: 15, elevation: 4, borderWidth: 1 },
  emptyLogContainer: { alignItems: 'center', paddingVertical: 25 },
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
  modalSubtitle: { fontSize: 14, fontWeight: '600', marginBottom: 18 },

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

  // Weight card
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

  mealHeaderRow: { flexDirection: 'row', alignItems: 'center', paddingTop: 4, paddingBottom: 6 },
  mealHeaderText: { fontSize: 11, fontWeight: '900', letterSpacing: 1, flex: 1 },
  mealHeaderKcal: { fontSize: 11, fontWeight: '700' },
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
