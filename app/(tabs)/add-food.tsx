import React, { useState, useContext, useMemo, useCallback, useRef, useEffect } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, ScrollView, Keyboard, KeyboardAvoidingView, Platform, Animated, ActivityIndicator } from 'react-native';
import { showNutrinoAlert } from '../../src/components/NutrinoAlert';
import { FoodItem, CustomFoodTemplate, MealType } from '../../src/types';
import {
  addFoodToLog,
  saveCustomFoodTemplate,
  getCustomFoodTemplates,
  deleteCustomFoodTemplate,
  getRecentTemplateIds,
  pushRecentTemplateId,
  clearRecentTemplateIds,
  getMealTemplates,
  deleteMealTemplate,
  removeFoodFromLog,
  getQuantityMemory,
  rememberQuantity,
  getFavorites,
  toggleFavorite as toggleFavoriteStorage,
  loadAddFoodLocalBundle,
} from '../../src/utils/storage';
import { shortUuid } from '../../src/utils/uuid';
import { successFeedback, tapFeedback } from '../../src/utils/feedback';
import { MealTemplate } from '../../src/types';
import { getLocalDateString, guessMealType } from '../../src/utils/date';
import { LOCAL_FOOD_DB, searchFoods } from '../../src/utils/foodDatabase';
import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ThemeContext, usePalette } from '../../src/context/ThemeContext';
import { useDate } from '../../src/context/DateContext';
import { useFocusEffect } from 'expo-router';
import { EntranceView } from '../../src/components/EntranceView';
import { PressableScale } from '../../src/components/PressableScale';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSwipeBetweenTabs } from '../../src/hooks/useSwipeBetweenTabs';
import { MEAL_OPTIONS } from '../../src/utils/meals';
import { MeshGradientBackground } from '../../src/components/MeshGradientBackground';
import { timeOfDayTint } from '../../src/utils/timeOfDay';

/**
 * Unit presets for the Create-Custom-Food form.
 *
 * Each preset has:
 *  - the canonical `value` we store on the template
 *  - a friendly display `label`
 *  - a typical `defaultBase` that pre-fills the quantity field
 *  - whether the unit is "piece-like" (i.e. it uses `gramsPerPiece` so users
 *    can later log in grams or pieces interchangeably)
 */
const UNIT_PRESETS: { value: string; label: string; defaultBase: string; pieceLike: boolean }[] = [
  { value: 'grams', label: 'Grams (g)',       defaultBase: '100', pieceLike: false },
  { value: 'ml',    label: 'Millilitres (ml)', defaultBase: '100', pieceLike: false },
  { value: 'piece', label: 'Piece',            defaultBase: '1',   pieceLike: true  },
  { value: 'scoop', label: 'Scoop',            defaultBase: '1',   pieceLike: true  },
  { value: 'slice', label: 'Slice',            defaultBase: '1',   pieceLike: true  },
  { value: 'tbsp',  label: 'Tablespoon (tbsp)', defaultBase: '1',  pieceLike: true  },
  { value: 'tsp',   label: 'Teaspoon (tsp)',    defaultBase: '1',  pieceLike: true  },
  { value: 'cup',   label: 'Cup',               defaultBase: '1',  pieceLike: true  },
  { value: 'bowl',  label: 'Bowl',              defaultBase: '1',  pieceLike: true  },
];

export default function AddFoodScreen() {
  const { theme } = useContext(ThemeContext);
  const { palette } = usePalette();
  const isDark = theme === 'dark';

  const [mode, setMode] = useState<'search' | 'create'>('search');

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  // Debounced version — used for the actual filter pass. Avoids rerunning
  // the fuzzy-score pass on every keystroke (was 6-8× more renders).
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [multiplierVal, setMultiplierVal] = useState('1');
  const [logUnit, setLogUnit] = useState('grams');

  const { selectedDate } = useDate();
  const logDate = useMemo(() => getLocalDateString(selectedDate), [selectedDate]);
  const insets = useSafeAreaInsets();
  const swipeHandlers = useSwipeBetweenTabs(1); // Add Food = tab 1

  // Custom templates + recents
  const [customFoods, setCustomFoods] = useState<CustomFoodTemplate[]>([]);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [mealTemplates, setMealTemplates] = useState<MealTemplate[]>([]);
  const [mtLogging, setMtLogging] = useState<string | null>(null);

  const allFoods = useMemo(() => [...LOCAL_FOOD_DB, ...customFoods], [customFoods]);

  // Selection / template editing
  const [selectedTemplate, setSelectedTemplate] = useState<CustomFoodTemplate | null>(null);
  const [mealType, setMealType] = useState<MealType>(guessMealType());
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);

  // Custom food form state. Macros start as empty strings so the placeholder
  // "0" shows but vanishes the moment the user types — without this, the
  // user had to manually delete the leading 0 every time.
  const [cName, setCName] = useState('');
  const [cQty, setCQty]   = useState('100');
  const [cUnit, setCUnit] = useState('grams');
  const [cGramsPerPiece, setCGramsPerPiece] = useState('');
  const [cKcal, setCKcal] = useState('');
  const [cPro, setCPro]   = useState('');
  const [cCarb, setCCarb] = useState('');
  const [cFat, setCFat]   = useState('');

  const currentUnitPreset = UNIT_PRESETS.find(p => p.value === cUnit);
  const isPieceLikeUnit = currentUnitPreset?.pieceLike ?? false;

  const [isLogging, setIsLogging] = useState(false);
  const [isSavingTemplate, setIsSavingTemplate] = useState(false);
  /** Active search filter — narrows the result list. */
  const [searchFilter, setSearchFilter] = useState<'all' | 'highProtein' | 'lowCarb' | 'lowKcal' | 'mine'>('all');

  // ── Toast w/ optional undo action ──
  // Extended from a plain (message, tone) toast so successful-log toasts
  // can offer "Undo" for ~4s — letting users fix a misclick without
  // navigating to the dashboard.
  const [toast, setToast] = useState<{
    message: string;
    tone: 'success' | 'error';
    action?: { label: string; onPress: () => void };
  } | null>(null);
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (
    message: string,
    tone: 'success' | 'error' = 'success',
    action?: { label: string; onPress: () => void },
    durationMs: number = 1800,
  ) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ message, tone, action });
    Animated.timing(toastOpacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    toastTimer.current = setTimeout(() => {
      Animated.timing(toastOpacity, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => {
        setToast(null);
      });
    }, durationMs);
  };

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  // ── Search input ref — auto-focused when user enters Search mode so
  //    they can start typing without an extra tap.
  const searchInputRef = useRef<TextInput | null>(null);

  // ── Favorites (starred foods) ──
  const [favorites, setFavorites] = useState<string[]>([]);

  // ── Size multiplier (S/M/L) for piece-based foods ──
  // Scales the entry's macros for that one log without mutating the
  // template. Useful when the canonical "1 banana" is medium but the user
  // is actually eating a small or large one.
  type SizeKey = 'S' | 'M' | 'L';
  const [sizeMul, setSizeMul] = useState<SizeKey>('M');
  const sizeFactor: Record<SizeKey, number> = { S: 0.75, M: 1.0, L: 1.3 };

  // ── Quantity memory ──
  // Per-food "last logged quantity". When the user picks a food they ate
  // before, the quantity field defaults to whatever they typed last time.
  const [quantityMemory, setQuantityMemory] = useState<Record<string, number>>({});

  useFocusEffect(useCallback(() => {
    (async () => {
      // Single multiGet bundle — replaces 5 sequential getItem calls.
      const bundle = await loadAddFoodLocalBundle();
      setCustomFoods(bundle.customFoods);
      setRecentIds(bundle.recentIds);
      setMealTemplates(bundle.mealTemplates);
      setFavorites(bundle.favorites);
      setQuantityMemory(bundle.quantityMemory);
      setMealType(guessMealType());
    })();
  }, []));

  // Auto-focus search input when entering Search mode so the user can
  // start typing immediately. Skips initial mount if we have content
  // (saved meals / recents / favorites) so users can scan first.
  useEffect(() => {
    if (mode !== 'search') return;
    const hasContent = mealTemplates.length > 0 || recentIds.length > 0 || favorites.length > 0;
    if (hasContent) return; // user might want to scan, don't pop the keyboard
    const t = setTimeout(() => searchInputRef.current?.focus(), 220);
    return () => clearTimeout(t);
  }, [mode, mealTemplates.length, recentIds.length, favorites.length]);

  // Debounce the search query — fuzzy scoring 330+ foods on every keystroke
  // burns CPU. Wait 150ms of "user stopped typing" before recomputing.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(searchQuery), 150);
    return () => clearTimeout(t);
  }, [searchQuery]);

  /** Re-log a meal template — clones every food item into today's log
   *  with the current meal slot. */
  const handleLogMealTemplate = async (tpl: MealTemplate) => {
    if (mtLogging) return;
    setMtLogging(tpl.id);
    try {
      const m = guessMealType();
      for (const item of tpl.items) {
        const clone: FoodItem = {
          ...item,
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          mealType: m,
          loggedAt: new Date().toISOString(),
        };
        await addFoodToLog(logDate, clone);
      }
      showToast(`Added ${tpl.name}`);
    } catch {
      showToast("Couldn't add", 'error');
    } finally {
      setMtLogging(null);
    }
  };

  const handleDeleteMealTemplate = (tpl: MealTemplate) => {
    showNutrinoAlert({
      title: 'Delete template?',
      message: `Remove "${tpl.name}"? Logged meals aren't affected.`,
      tone: 'warning',
      icon: 'trash',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: async () => {
            await deleteMealTemplate(tpl.id);
            setMealTemplates(await getMealTemplates());
            showToast('Deleted');
          },
        },
      ],
    });
  };

  // Theme — driven by active palette
  const c = palette[theme];
  const bgColors = c.background;
  const cardBg = c.surface;
  const textPrimary = c.textPrimary;
  const textSecondary = c.textSecondary;
  const inputBg = c.surfaceMuted;
  const borderColor = c.border;

  // Computed scale factor
  const factor = useMemo(() => {
    if (!selectedTemplate) return 0;
    const isPieceBased = selectedTemplate.baseUnit !== 'grams';
    const currentVal = parseFloat(multiplierVal) || 0;
    if (isPieceBased && logUnit === 'grams' && selectedTemplate.gramsPerPiece) {
      return (currentVal / selectedTemplate.gramsPerPiece) / (selectedTemplate.baseQuantity || 1);
    }
    return currentVal / (selectedTemplate.baseQuantity || 1);
  }, [selectedTemplate, multiplierVal, logUnit]);

  // Recent templates resolved to objects, in original order.
  const recentFoods = useMemo(() => {
    const map = new Map(allFoods.map(f => [f.id, f] as const));
    return recentIds.map(id => map.get(id)).filter(Boolean) as CustomFoodTemplate[];
  }, [recentIds, allFoods]);

  const handleSelectTemplate = (template: CustomFoodTemplate) => {
    setSelectedTemplate(template);
    // Default the quantity to whatever the user logged this food at LAST
    // time — falls back to the template's baseQuantity for new foods.
    const remembered = quantityMemory[template.id];
    setMultiplierVal((remembered != null ? remembered : template.baseQuantity).toString());
    setLogUnit(template.baseUnit);
    setMealType(guessMealType());
    setSizeMul('M'); // reset size each time
    Keyboard.dismiss();
    setSearchQuery('');
  };

  // Toggle a star on/off the current selected food. Updates local state
  // optimistically so the icon flips instantly.
  const onToggleFavorite = async () => {
    if (!selectedTemplate) return;
    const id = selectedTemplate.id;
    const next = await toggleFavoriteStorage(id);
    setFavorites(prev => next ? [id, ...prev.filter(x => x !== id)] : prev.filter(x => x !== id));
  };

  const handleLogFood = async () => {
    if (!selectedTemplate || isLogging) return;
    Keyboard.dismiss();
    setIsLogging(true);
    try {
      // Apply the size multiplier on top of the quantity factor. Size only
      // matters for piece-based foods; for grams-based foods sizeMul stays
      // at 1.0 (we never offer S/M/L for them).
      const isPiece = selectedTemplate.baseUnit !== 'grams';
      const sf = isPiece ? sizeFactor[sizeMul] : 1;
      const totalFactor = factor * sf;

      const finalItem: FoodItem = {
        id: Date.now().toString(),
        name: selectedTemplate.name + (isPiece && sizeMul !== 'M' ? ` (${sizeMul === 'S' ? 'small' : 'large'})` : ''),
        calories: Math.round(selectedTemplate.baseCalories * totalFactor),
        protein:  Math.round(selectedTemplate.baseProtein  * totalFactor),
        carbs:    Math.round(selectedTemplate.baseCarbs    * totalFactor),
        fats:     Math.round(selectedTemplate.baseFats     * totalFactor),
        quantity: parseFloat(multiplierVal) || 0,
        quantityUnit: logUnit,
        mealType,
        loggedAt: new Date().toISOString(),
      };
      await addFoodToLog(logDate, finalItem);
      await pushRecentTemplateId(selectedTemplate.id);
      successFeedback();

      // Remember this quantity for next time the user logs this food.
      const qty = parseFloat(multiplierVal) || 0;
      if (qty > 0) {
        await rememberQuantity(selectedTemplate.id, qty);
        setQuantityMemory(prev => ({ ...prev, [selectedTemplate.id]: qty }));
      }

      setRecentIds(await getRecentTemplateIds());

      // Undo toast — gives the user 4s to take it back without navigating
      // to the dashboard.
      const loggedItemId = finalItem.id;
      showToast(
        `Added · ${Math.round(finalItem.calories)} kcal`,
        'success',
        {
          label: 'Undo',
          onPress: async () => {
            try {
              await removeFoodFromLog(logDate, loggedItemId);
              showToast('Removed', 'success', undefined, 1400);
            } catch {
              showToast("Couldn't undo", 'error');
            }
          },
        },
        4000,
      );

      setSelectedTemplate(null);
      setMultiplierVal('1');
      setSizeMul('M');
    } catch (e: any) {
      console.error('Log Food Error:', e);
      showToast("Couldn't save — try again", 'error');
    } finally {
      setIsLogging(false);
    }
  };

  // Editing custom template (re-uses Create form)
  const startEditingTemplate = (t: CustomFoodTemplate) => {
    setMode('create');
    setEditingTemplateId(t.id);
    setCName(t.name);
    setCQty(t.baseQuantity.toString());
    setCUnit(t.baseUnit);
    setCGramsPerPiece(t.gramsPerPiece ? t.gramsPerPiece.toString() : '');
    setCKcal(t.baseCalories.toString());
    setCPro(t.baseProtein.toString());
    setCCarb(t.baseCarbs.toString());
    setCFat(t.baseFats.toString());
  };

  const resetCreateForm = () => {
    setEditingTemplateId(null);
    setCName(''); setCQty('100'); setCUnit('grams');
    setCGramsPerPiece('');
    setCKcal(''); setCPro(''); setCCarb(''); setCFat('');
  };

  // When user switches unit in the create form, pre-fill the typical base
  // quantity for that unit so they don't have to re-think it for piece-based
  // foods (e.g. switching to "scoop" auto-fills 1, "grams" auto-fills 100).
  const handleSelectCustomUnit = (unitValue: string) => {
    setCUnit(unitValue);
    const preset = UNIT_PRESETS.find(p => p.value === unitValue);
    if (preset && (cQty === '100' || cQty === '1' || !cQty)) {
      setCQty(preset.defaultBase);
    }
    if (!preset?.pieceLike) {
      setCGramsPerPiece('');
    }
  };

  const handleSaveCustom = async () => {
    Keyboard.dismiss();
    if (!cName.trim() || !cQty || !cUnit) {
      showToast('Add a name and a base quantity', 'error');
      return;
    }
    // Validate inputs — clamp to sane ranges so users can't pollute their
    // log with negative-calorie banana or 9999-protein chicken.
    const qty = parseFloat(cQty);
    if (isNaN(qty) || qty <= 0 || qty > 10000) {
      showToast('Base quantity must be 1–10000', 'error');
      return;
    }
    const kcal = parseFloat(cKcal) || 0;
    const pro  = parseFloat(cPro)  || 0;
    const carb = parseFloat(cCarb) || 0;
    const fat  = parseFloat(cFat)  || 0;
    if (kcal < 0 || pro < 0 || carb < 0 || fat < 0) {
      showToast('Macros can\'t be negative', 'error');
      return;
    }
    if (kcal > 5000 || pro > 500 || carb > 1000 || fat > 500) {
      showToast('Those macros look unrealistic — double-check', 'error');
      return;
    }
    if (isSavingTemplate) return;
    setIsSavingTemplate(true);
    try {
      // UUID-style ID (Date.now() prefix + random) so two templates created
      // in the same millisecond can't collide.
      const id = editingTemplateId ?? shortUuid('custom_');
      const gpp = parseFloat(cGramsPerPiece);
      const nft: CustomFoodTemplate = {
        id,
        name: cName.trim().slice(0, 80), // cap name length too
        baseQuantity: qty,
        baseUnit: cUnit.trim(),
        baseCalories: kcal,
        baseProtein:  pro,
        baseCarbs:    carb,
        baseFats:     fat,
        ...(isPieceLikeUnit && !isNaN(gpp) && gpp > 0 ? { gramsPerPiece: gpp } : {}),
      };
      await saveCustomFoodTemplate(nft);
      setCustomFoods(await getCustomFoodTemplates());
      showToast(editingTemplateId ? 'Food updated' : 'Food saved');
      resetCreateForm();
      setMode('search');
    } finally {
      setIsSavingTemplate(false);
    }
  };

  const handleDeleteCustom = (t: CustomFoodTemplate) => {
    showNutrinoAlert({
      title: 'Delete custom food?',
      message: `Remove "${t.name}" from your custom foods? Existing logs aren't affected.`,
      tone: 'warning',
      icon: 'trash',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: async () => {
            await deleteCustomFoodTemplate(t.id);
            setCustomFoods(await getCustomFoodTemplates());
            showToast('Deleted');
          },
        },
      ],
    });
  };

  // Search results — fuzzy scored + filter chip applied. Uses the
  // DEBOUNCED query so we don't re-rank 330+ foods on every keystroke.
  const results = useMemo(() => {
    let pool = debouncedQuery.trim() ? searchFoods(allFoods, debouncedQuery) : allFoods;
    if (searchFilter === 'highProtein') {
      pool = pool.filter(f => (f.baseProtein / Math.max(1, f.baseQuantity)) >= 0.15 || f.baseProtein >= 18);
    } else if (searchFilter === 'lowCarb') {
      pool = pool.filter(f => (f.baseCarbs / Math.max(1, f.baseQuantity)) <= 0.10 || f.baseCarbs <= 10);
    } else if (searchFilter === 'lowKcal') {
      pool = pool.filter(f => f.baseCalories < 200);
    } else if (searchFilter === 'mine') {
      pool = pool.filter(f => f.id.startsWith('custom_'));
    }
    return pool;
  }, [allFoods, debouncedQuery, searchFilter]);

  const isCustom = (id: string) => id.startsWith('custom_');

  return (
    <LinearGradient colors={bgColors} style={styles.container} {...swipeHandlers}>
      <MeshGradientBackground />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: timeOfDayTint() }]} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 12 }]} keyboardShouldPersistTaps="handled">

          <EntranceView>
            <View style={styles.headerBlock}>
              <View style={styles.headerTopRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.headerEyebrow, { color: palette.primary }]}>LOG A MEAL</Text>
                  <Text style={[styles.header, {color: textPrimary}]}>Add food</Text>
                </View>
                {/* Meal-time pill — auto-picked by current hour, gives premium polish */}
                <View style={[styles.mealTimePill, { backgroundColor: palette.primary + '14', borderColor: palette.primary + '40' }]}>
                  <Ionicons name="time-outline" size={13} color={palette.primary} style={{ marginRight: 5 }} />
                  <Text style={[styles.mealTimePillText, { color: palette.primary }]}>{mealType.toUpperCase()}</Text>
                </View>
              </View>
              <Text style={[styles.subtext, {color: textSecondary}]}>Search the database, reuse recents, or create your own.</Text>
            </View>
          </EntranceView>

          <EntranceView delay={60}>
          <View style={[styles.tabRow, { backgroundColor: cardBg, borderColor }]}>
            <TouchableOpacity
              onPress={() => { setMode('search'); resetCreateForm(); }}
              style={[
                styles.tabBtn,
                mode === 'search'
                  ? { ...styles.tabBtnActive, backgroundColor: palette.primary, shadowColor: palette.primary }
                  : { backgroundColor: 'transparent' }
              ]}
            >
              <Ionicons name="search" size={14} color={mode === 'search' ? '#fff' : textSecondary} style={{ marginRight: 6 }} />
              <Text style={[styles.tabText, { color: mode === 'search' ? '#fff' : textSecondary }]}>Search</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setMode('create')}
              style={[
                styles.tabBtn,
                mode === 'create'
                  ? { ...styles.tabBtnActive, backgroundColor: palette.primary, shadowColor: palette.primary }
                  : { backgroundColor: 'transparent' }
              ]}
            >
              <Ionicons name="add-circle" size={14} color={mode === 'create' ? '#fff' : textSecondary} style={{ marginRight: 6 }} />
              <Text style={[styles.tabText, { color: mode === 'create' ? '#fff' : textSecondary }]}>Create new</Text>
            </TouchableOpacity>
          </View>
          </EntranceView>

          <EntranceView delay={120}>
          {mode === 'search' ? (
            <View>
              {!selectedTemplate ? (
                <View style={[styles.card, {backgroundColor: cardBg, borderColor}]}>
                  <View style={[styles.searchContainer, {backgroundColor: inputBg, borderColor}]}>
                    <Ionicons name="search" size={20} color={textSecondary} style={{marginRight: 10}} />
                    <TextInput
                      ref={searchInputRef}
                      style={[styles.searchInput, {color: textPrimary}]}
                      placeholder="Search foods — try 'idli' or 'whey'"
                      placeholderTextColor={textSecondary}
                      value={searchQuery}
                      onChangeText={setSearchQuery}
                      returnKeyType="search"
                    />
                    {searchQuery.length > 0 && (
                      <TouchableOpacity onPress={() => setSearchQuery('')}>
                        <Ionicons name="close-circle" size={20} color={textSecondary}/>
                      </TouchableOpacity>
                    )}
                  </View>

                  {/* Filter chips — narrow results without re-typing the query */}
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterChipsRow}>
                    {([
                      { key: 'all',         label: 'All' },
                      { key: 'highProtein', label: 'High protein' },
                      { key: 'lowCarb',     label: 'Low carb' },
                      { key: 'lowKcal',     label: '< 200 kcal' },
                      { key: 'mine',        label: 'My foods' },
                    ] as const).map(f => {
                      const active = searchFilter === f.key;
                      return (
                        <PressableScale
                          key={f.key}
                          onPress={() => setSearchFilter(f.key)}
                          style={[
                            styles.filterChip,
                            {
                              borderColor: active ? palette.primary : borderColor,
                              backgroundColor: active ? palette.primary + '1f' : 'transparent',
                            },
                          ]}
                        >
                          <Text style={[styles.filterChipText, { color: active ? palette.primary : textSecondary, fontWeight: active ? '900' : '700' }]}>
                            {f.label}
                          </Text>
                        </PressableScale>
                      );
                    })}
                  </ScrollView>

                  {/* Meal templates — only when there's no active query/filter */}
                  {searchQuery.length === 0 && searchFilter === 'all' && mealTemplates.length > 0 && (
                    <View style={{ marginTop: 5 }}>
                      <Text style={[styles.recentHeader, {color: textSecondary}]}>SAVED MEALS</Text>
                      {mealTemplates.map(tpl => {
                        const totalKcal = tpl.items.reduce((a, i) => a + i.calories, 0);
                        return (
                          <View key={tpl.id} style={[styles.resultItem, {borderColor, flexDirection: 'row', alignItems: 'center'}]}>
                            <TouchableOpacity style={{flex: 1}} onPress={() => handleLogMealTemplate(tpl)} disabled={!!mtLogging}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 2 }}>
                                <Ionicons name="bookmark" size={12} color={palette.primary} style={{ marginRight: 6 }} />
                                <Text style={[styles.resultName, {color: textPrimary, marginBottom: 0}]} numberOfLines={1}>{tpl.name}</Text>
                              </View>
                              <Text style={[styles.resultSub, {color: textSecondary}]}>{tpl.items.length} item{tpl.items.length > 1 ? 's' : ''} · {totalKcal} kcal total</Text>
                            </TouchableOpacity>
                            {mtLogging === tpl.id ? (
                              <ActivityIndicator size="small" color={palette.primary} style={{ marginRight: 8 }} />
                            ) : (
                              <TouchableOpacity onPress={() => handleDeleteMealTemplate(tpl)} style={styles.iconBtn}>
                                <Ionicons name="trash-outline" size={18} color="#ef4444" />
                              </TouchableOpacity>
                            )}
                          </View>
                        );
                      })}
                      <View style={{ height: 8 }} />
                    </View>
                  )}

                  {/* Favorites — starred foods, persistent until untoggled.
                      Renders ABOVE recents because favorites are explicit
                      user choices; recents are just time-decaying. */}
                  {searchQuery.length === 0 && favorites.length > 0 && searchFilter === 'all' && (() => {
                    const favMap = new Map(allFoods.map(f => [f.id, f] as const));
                    const favFoods = favorites.map(id => favMap.get(id)).filter(Boolean) as CustomFoodTemplate[];
                    if (favFoods.length === 0) return null;
                    return (
                      <View style={{ marginTop: 5 }}>
                        <View style={styles.recentHeaderRow}>
                          <Text style={[styles.recentHeader, { color: textSecondary, marginBottom: 0 }]}>★ FAVORITES</Text>
                        </View>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recentChipRow}>
                          {favFoods.map(f => (
                            <TouchableOpacity
                              key={f.id}
                              onPress={() => handleSelectTemplate(f)}
                              style={[styles.recentChip, { backgroundColor: inputBg, borderColor: '#f59e0b' + '55' }]}
                            >
                              <Ionicons name="star" size={12} color="#f59e0b" style={{ marginRight: 8 }} />
                              <View style={{ flex: 1 }}>
                                <Text style={[styles.recentChipName, { color: textPrimary }]} numberOfLines={1}>{f.name}</Text>
                                <Text style={[styles.recentChipSub, { color: textSecondary }]} numberOfLines={1}>
                                  {f.baseCalories} kcal · {f.baseQuantity} {f.baseUnit}
                                </Text>
                              </View>
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      </View>
                    );
                  })()}

                  {searchQuery.length === 0 && recentFoods.length > 0 && searchFilter === 'all' && (
                    <View style={{marginTop: 5}}>
                      <View style={styles.recentHeaderRow}>
                        <Text style={[styles.recentHeader, {color: textSecondary, marginBottom: 0}]}>RECENTLY LOGGED</Text>
                        <TouchableOpacity
                          onPress={() => {
                            showNutrinoAlert({
                              title: 'Clear recents?',
                              message: 'This only clears the recently-logged shortcut list. Your meal log is unaffected.',
                              tone: 'warning',
                              buttons: [
                                { text: 'Cancel', style: 'cancel' },
                                { text: 'Clear', style: 'destructive', onPress: async () => {
                                    await clearRecentTemplateIds();
                                    setRecentIds([]);
                                  },
                                },
                              ],
                            });
                          }}
                          style={styles.clearRecentsBtn}
                        >
                          <Text style={styles.clearRecentsText}>Clear</Text>
                        </TouchableOpacity>
                      </View>
                      {/* Compact horizontal-scroll strip — saves a ton of
                          vertical space vs the previous full-width rows
                          and drops the redundant clock icon. */}
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.recentChipRow}
                      >
                        {recentFoods.map(f => (
                          <TouchableOpacity
                            key={f.id}
                            onPress={() => handleSelectTemplate(f)}
                            style={[styles.recentChip, { backgroundColor: inputBg, borderColor }]}
                          >
                            <View style={[styles.recentChipDot, { backgroundColor: palette.primary }]} />
                            <View style={{ flex: 1 }}>
                              <Text style={[styles.recentChipName, { color: textPrimary }]} numberOfLines={1}>{f.name}</Text>
                              <Text style={[styles.recentChipSub, { color: textSecondary }]} numberOfLines={1}>
                                {f.baseCalories} kcal · {f.baseQuantity} {f.baseUnit}
                              </Text>
                            </View>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    </View>
                  )}

                  {searchQuery.length === 0 && customFoods.length > 0 && searchFilter === 'all' && (
                    <View style={{marginTop: 15}}>
                      <Text style={[styles.recentHeader, {color: textSecondary}]}>YOUR CUSTOM FOODS</Text>
                      {customFoods.map(f => (
                        <View key={f.id} style={[styles.resultItem, {borderColor, flexDirection: 'row', alignItems: 'center'}]}>
                          <TouchableOpacity style={{flex: 1}} onPress={() => handleSelectTemplate(f)}>
                            <Text style={[styles.resultName, {color: textPrimary}]}>{f.name}</Text>
                            <Text style={[styles.resultSub, {color: textSecondary}]}>{f.baseQuantity} {f.baseUnit} • {f.baseCalories} kcal</Text>
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => startEditingTemplate(f)} style={styles.iconBtn}>
                            <Ionicons name="pencil" size={18} color={textSecondary} />
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => handleDeleteCustom(f)} style={styles.iconBtn}>
                            <Ionicons name="trash-outline" size={18} color="#ef4444" />
                          </TouchableOpacity>
                        </View>
                      ))}
                    </View>
                  )}

                  {(searchQuery.length > 0 || searchFilter !== 'all') && results.map(f => (
                    <View key={f.id} style={[styles.resultItem, {borderColor, flexDirection: 'row', alignItems: 'center'}]}>
                      <TouchableOpacity style={{flex: 1}} onPress={() => handleSelectTemplate(f)}>
                        <Text style={[styles.resultName, {color: textPrimary}]}>{f.name}</Text>
                        <Text style={[styles.resultSub, {color: textSecondary}]}>{f.baseQuantity} {f.baseUnit} • {f.baseCalories} kcal</Text>
                      </TouchableOpacity>
                      {isCustom(f.id) && (
                        <>
                          <TouchableOpacity onPress={() => startEditingTemplate(f)} style={styles.iconBtn}>
                            <Ionicons name="pencil" size={18} color={textSecondary} />
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => handleDeleteCustom(f)} style={styles.iconBtn}>
                            <Ionicons name="trash-outline" size={18} color="#ef4444" />
                          </TouchableOpacity>
                        </>
                      )}
                    </View>
                  ))}

                  {(searchQuery.length > 0 || searchFilter !== 'all') && results.length === 0 && (
                    <View style={{paddingVertical: 30, alignItems: 'center'}}>
                      <Text style={{color: textSecondary, fontSize: 14, marginBottom: 12}}>No matches. Add it as a custom food?</Text>
                      <TouchableOpacity onPress={() => { setCName(searchQuery); setMode('create'); }}>
                        <Text style={{color: palette.primary, fontWeight: '800'}}>+ Create "{searchQuery}"</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              ) : (
                // Selected-template detail view, palette-aware
                <View style={[styles.macroCard, { backgroundColor: isDark ? cardBg : palette.primary + '14', borderColor: isDark ? borderColor : palette.primary + '40' }]}>
                  <View style={styles.macroHeaderRow}>
                    <TouchableOpacity onPress={() => setSelectedTemplate(null)} style={{marginRight: 15}}>
                      <Ionicons name="arrow-back" size={28} color={palette.primary}/>
                    </TouchableOpacity>
                    <Text style={[styles.resultsHeader, {color: textPrimary, flexShrink: 1}]} numberOfLines={2}>{selectedTemplate.name}</Text>
                    {/* Favorite star — toggles permanent star list */}
                    <TouchableOpacity onPress={onToggleFavorite} style={styles.favStarBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                      <Ionicons
                        name={favorites.includes(selectedTemplate.id) ? 'star' : 'star-outline'}
                        size={24}
                        color={favorites.includes(selectedTemplate.id) ? '#f59e0b' : textSecondary}
                      />
                    </TouchableOpacity>
                  </View>

                  {/* Meal type chips */}
                  <Text style={[styles.miniLabel, {color: textSecondary}]}>Add to</Text>
                  <View style={styles.mealChipRow}>
                    {MEAL_OPTIONS.map(({ key, label, icon }) => (
                      <TouchableOpacity
                        key={key}
                        onPress={() => setMealType(key)}
                        style={[styles.mealChip, {
                          borderColor: mealType === key ? palette.primary : borderColor,
                          backgroundColor: mealType === key
                            ? (isDark ? palette.primary + '33' : palette.primary + '20')
                            : 'transparent',
                        }]}
                      >
                        <FontAwesome5 name={icon} size={11} color={mealType === key ? palette.primary : textSecondary} style={{marginRight: 6}} />
                        <Text style={[styles.mealChipText, {
                          color: mealType === key ? palette.primary : textSecondary,
                          fontWeight: mealType === key ? '900' : '700',
                        }]}>{label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {/* Quick portion buttons — set the quantity in one tap.
                      ½ / 1 / 2 / 3 covers ~80% of typical logs without
                      needing to open the keyboard. */}
                  <View style={styles.quickPortionRow}>
                    {[0.5, 1, 2, 3].map(mult => {
                      const qty = (selectedTemplate.baseQuantity * mult).toString();
                      const active = parseFloat(multiplierVal) === selectedTemplate.baseQuantity * mult;
                      return (
                        <TouchableOpacity
                          key={mult}
                          onPress={() => setMultiplierVal(qty)}
                          style={[
                            styles.quickPortionBtn,
                            {
                              borderColor: active ? palette.primary : borderColor,
                              backgroundColor: active ? palette.primary + '22' : 'transparent',
                            },
                          ]}
                        >
                          <Text style={[styles.quickPortionText, { color: active ? palette.primary : textSecondary }]}>
                            {mult === 0.5 ? '½' : `${mult}`}×
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Size multiplier — only for piece-based foods. Adjusts
                      the macros of THIS log without mutating the template,
                      so users can log "1 small banana" or "1 large
                      banana" without entering grams. */}
                  {selectedTemplate.baseUnit !== 'grams' && (
                    <View style={styles.sizeRow}>
                      <Text style={[styles.miniLabel, {color: textSecondary, marginBottom: 6}]}>Size</Text>
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        {(['S', 'M', 'L'] as SizeKey[]).map(s => {
                          const active = sizeMul === s;
                          const labels = { S: 'Small', M: 'Medium', L: 'Large' };
                          const subs = { S: '× 0.75', M: 'standard', L: '× 1.3' };
                          return (
                            <TouchableOpacity
                              key={s}
                              onPress={() => setSizeMul(s)}
                              style={[
                                styles.sizeBtn,
                                {
                                  borderColor: active ? palette.primary : borderColor,
                                  backgroundColor: active ? palette.primary + '22' : 'transparent',
                                },
                              ]}
                            >
                              <Text style={[styles.sizeBtnText, { color: active ? palette.primary : textPrimary }]}>{labels[s]}</Text>
                              <Text style={[styles.sizeBtnSub, { color: active ? palette.primary : textSecondary }]}>{subs[s]}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  )}

                  {/* Quantity row */}
                  <View style={[styles.formulaRow, {backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : palette.primary + '2a'}]}>
                    <View style={{flex: 1}}>
                      <Text style={[styles.formulaLabel, {color: isDark ? '#fff' : palette.primaryDark}]}>QUANTITY ({logUnit.toUpperCase()})</Text>
                      {selectedTemplate.gramsPerPiece && selectedTemplate.baseUnit !== 'grams' && (
                        <View style={{flexDirection: 'row', gap: 5, marginTop: 8}}>
                          <TouchableOpacity
                            onPress={() => setLogUnit(selectedTemplate.baseUnit)}
                            style={[
                              styles.unitSmallBtn,
                              logUnit === selectedTemplate.baseUnit && { backgroundColor: palette.primary, borderColor: palette.primary },
                            ]}
                          >
                            <Text style={[styles.unitSmallBtnText, logUnit === selectedTemplate.baseUnit && {color: '#fff'}]}>{selectedTemplate.baseUnit.toUpperCase()}</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => setLogUnit('grams')}
                            style={[
                              styles.unitSmallBtn,
                              logUnit === 'grams' && { backgroundColor: palette.primary, borderColor: palette.primary },
                            ]}
                          >
                            <Text style={[styles.unitSmallBtnText, logUnit === 'grams' && {color: '#fff'}]}>GRAMS</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                    <TextInput
                      style={[
                        styles.formulaInput,
                        {
                          backgroundColor: isDark ? cardBg : '#fff',
                          color: isDark ? textPrimary : palette.primaryDark,
                          borderColor: isDark ? borderColor : 'transparent',
                          borderWidth: isDark ? 1 : 0,
                        },
                      ]}
                      keyboardType="numeric"
                      value={multiplierVal}
                      onChangeText={setMultiplierVal}
                      selectTextOnFocus
                      placeholderTextColor={textSecondary}
                    />
                  </View>
                  <Text style={[styles.mathNote, {color: textSecondary}]}>Macros scale automatically from a {selectedTemplate.baseQuantity} {selectedTemplate.baseUnit} reference.</Text>

                  <View style={styles.macroRow}>
                    <View style={[styles.macroCol, {backgroundColor: inputBg, borderColor}]}>
                      <Text style={[styles.labelDark, {color: textSecondary}]}>Calories</Text>
                      <Text style={[styles.lockedValue, {color: textPrimary}]}>{Math.round(selectedTemplate.baseCalories * factor)}</Text>
                    </View>
                    <View style={[styles.macroCol, {backgroundColor: inputBg, borderColor}]}>
                      <Text style={[styles.labelDark, {color: textSecondary}]}>Protein (g)</Text>
                      <Text style={[styles.lockedValue, {color: textPrimary}]}>{Math.round(selectedTemplate.baseProtein * factor)}</Text>
                    </View>
                  </View>

                  <View style={styles.macroRow}>
                    <View style={[styles.macroCol, {backgroundColor: inputBg, borderColor}]}>
                      <Text style={[styles.labelDark, {color: textSecondary}]}>Carbs (g)</Text>
                      <Text style={[styles.lockedValue, {color: textPrimary}]}>{Math.round(selectedTemplate.baseCarbs * factor)}</Text>
                    </View>
                    <View style={[styles.macroCol, {backgroundColor: inputBg, borderColor}]}>
                      <Text style={[styles.labelDark, {color: textSecondary}]}>Fats (g)</Text>
                      <Text style={[styles.lockedValue, {color: textPrimary}]}>{Math.round(selectedTemplate.baseFats * factor)}</Text>
                    </View>
                  </View>

                  <PressableScale onPress={handleLogFood} disabled={isLogging} style={{marginTop: 10}}>
                    <LinearGradient colors={[palette.primaryDark, palette.primary]} start={{x:0, y:0}} end={{x:1, y:1}} style={styles.btnSuccess}>
                      {isLogging
                        ? <ActivityIndicator size="small" color="#fff" />
                        : <Text style={styles.btnText}>Add to log</Text>}
                    </LinearGradient>
                  </PressableScale>
                </View>
              )}
            </View>
          ) : (
            <View style={[styles.card, {backgroundColor: cardBg, borderColor}]}>
              {/* Form header with live preview */}
              <View style={styles.formHeader}>
                <View style={[styles.formHeaderIcon, { backgroundColor: palette.primary + '22' }]}>
                  <Ionicons
                    name={editingTemplateId ? 'pencil' : 'add'}
                    size={18}
                    color={palette.primary}
                  />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={[styles.formHeaderTitle, { color: textPrimary }]}>
                    {editingTemplateId ? 'Edit custom food' : 'Create custom food'}
                  </Text>
                  <Text style={[styles.formHeaderSub, { color: textSecondary }]} numberOfLines={1}>
                    {cName.trim() || (editingTemplateId ? 'Update the values below' : 'Save your own meals or supplements')}
                  </Text>
                </View>
              </View>

              {/* SECTION: Identity */}
              <Text style={[styles.formSectionLabel, { color: textSecondary }]}>IDENTITY</Text>
              <View style={styles.inputGroup}>
                <TextInput
                  style={[styles.inputLight, {backgroundColor: inputBg, color: textPrimary, borderColor}]}
                  value={cName}
                  onChangeText={setCName}
                  placeholder="Food name — e.g. Mom's biryani"
                  placeholderTextColor={textSecondary}
                />
              </View>

              {/* SECTION: Unit & quantity */}
              <Text style={[styles.formSectionLabel, { color: textSecondary, marginTop: 4 }]}>UNIT & QUANTITY</Text>

              {/* Unit selector — chip row */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.unitChipsRow}>
                {UNIT_PRESETS.map(preset => {
                  const active = cUnit === preset.value;
                  return (
                    <PressableScale
                      key={preset.value}
                      onPress={() => handleSelectCustomUnit(preset.value)}
                      style={[
                        styles.unitChip,
                        {
                          borderColor: active ? palette.primary : borderColor,
                          backgroundColor: active ? palette.primary + '1f' : 'transparent',
                        },
                      ]}
                    >
                      <Text style={[styles.unitChipText, { color: active ? palette.primary : textPrimary, fontWeight: active ? '900' : '700' }]}>
                        {preset.label}
                      </Text>
                    </PressableScale>
                  );
                })}
              </ScrollView>

              {/* Reference quantity (per N units) + optional grams-per-piece */}
              <View style={styles.macroRow}>
                <View style={styles.inputGroupCol}>
                  <Text style={[styles.labelDark, {color: textSecondary}]}>
                    Per ({cUnit})
                  </Text>
                  <TextInput
                    style={[styles.inputLight, {backgroundColor: inputBg, color: textPrimary, borderColor}]}
                    value={cQty}
                    onChangeText={setCQty}
                    keyboardType="numeric"
                    placeholder={currentUnitPreset?.defaultBase ?? '1'}
                    placeholderTextColor={textSecondary}
                    selectTextOnFocus
                  />
                </View>
                {isPieceLikeUnit && (
                  <View style={styles.inputGroupCol}>
                    <Text style={[styles.labelDark, {color: textSecondary}]}>
                      Grams per {cUnit}
                    </Text>
                    <TextInput
                      style={[styles.inputLight, {backgroundColor: inputBg, color: textPrimary, borderColor}]}
                      value={cGramsPerPiece}
                      onChangeText={setCGramsPerPiece}
                      keyboardType="numeric"
                      placeholder="optional"
                      placeholderTextColor={textSecondary}
                      selectTextOnFocus
                    />
                  </View>
                )}
              </View>

              {isPieceLikeUnit && (
                <Text style={[styles.helpText, { color: textSecondary }]}>
                  Add the grams-per-{cUnit} to log this food in either {cUnit}s or grams later.
                </Text>
              )}

              {/* SECTION: Nutrition */}
              <Text style={[styles.formSectionLabel, { color: textSecondary, marginTop: 14 }]}>
                NUTRITION · per {cQty || currentUnitPreset?.defaultBase || '1'} {cUnit}
              </Text>
              <View style={styles.macroRow}>
                <View style={styles.inputGroupCol}>
                  <Text style={[styles.macroFieldLabel, {color: textSecondary}]}>Calories</Text>
                  <View style={[styles.inputWithSuffix, {backgroundColor: inputBg, borderColor}]}>
                    <TextInput
                      selectTextOnFocus
                      style={[styles.inputLightInner, { color: textPrimary }]}
                      value={cKcal}
                      onChangeText={setCKcal}
                      keyboardType="numeric"
                      placeholder="0"
                      placeholderTextColor={textSecondary}
                    />
                    <Text style={[styles.inputSuffix, { color: textSecondary }]}>kcal</Text>
                  </View>
                </View>
                <View style={styles.inputGroupCol}>
                  <Text style={[styles.macroFieldLabel, {color: textSecondary}]}>Protein</Text>
                  <View style={[styles.inputWithSuffix, {backgroundColor: inputBg, borderColor}]}>
                    <TextInput
                      selectTextOnFocus
                      style={[styles.inputLightInner, { color: textPrimary }]}
                      value={cPro}
                      onChangeText={setCPro}
                      keyboardType="numeric"
                      placeholder="0"
                      placeholderTextColor={textSecondary}
                    />
                    <Text style={[styles.inputSuffix, { color: textSecondary }]}>g</Text>
                  </View>
                </View>
              </View>

              <View style={styles.macroRow}>
                <View style={styles.inputGroupCol}>
                  <Text style={[styles.macroFieldLabel, {color: textSecondary}]}>Carbs</Text>
                  <View style={[styles.inputWithSuffix, {backgroundColor: inputBg, borderColor}]}>
                    <TextInput
                      selectTextOnFocus
                      style={[styles.inputLightInner, { color: textPrimary }]}
                      value={cCarb}
                      onChangeText={setCCarb}
                      keyboardType="numeric"
                      placeholder="0"
                      placeholderTextColor={textSecondary}
                    />
                    <Text style={[styles.inputSuffix, { color: textSecondary }]}>g</Text>
                  </View>
                </View>
                <View style={styles.inputGroupCol}>
                  <Text style={[styles.macroFieldLabel, {color: textSecondary}]}>Fat</Text>
                  <View style={[styles.inputWithSuffix, {backgroundColor: inputBg, borderColor}]}>
                    <TextInput
                      selectTextOnFocus
                      style={[styles.inputLightInner, { color: textPrimary }]}
                      value={cFat}
                      onChangeText={setCFat}
                      keyboardType="numeric"
                      placeholder="0"
                      placeholderTextColor={textSecondary}
                    />
                    <Text style={[styles.inputSuffix, { color: textSecondary }]}>g</Text>
                  </View>
                </View>
              </View>

              {/* Macro consistency check (Atwater factors). Only shows when
                  the entered kcal differ from 4×P + 4×C + 9×F by >15%. */}
              {(() => {
                const enteredKcal = parseFloat(cKcal) || 0;
                const computedKcal =
                  (parseFloat(cPro) || 0) * 4 +
                  (parseFloat(cCarb) || 0) * 4 +
                  (parseFloat(cFat) || 0) * 9;
                if (enteredKcal <= 0 || computedKcal <= 0) return null;
                const diff = Math.abs(enteredKcal - computedKcal);
                const tolerance = Math.max(15, enteredKcal * 0.15);
                if (diff <= tolerance) {
                  return (
                    <View style={[styles.macroCheckRow, { backgroundColor: '#10b98115' }]}>
                      <Ionicons name="checkmark-circle" size={14} color="#10b981" style={{ marginRight: 6 }} />
                      <Text style={[styles.macroCheckText, { color: '#10b981' }]}>
                        Macros add up — looks good.
                      </Text>
                    </View>
                  );
                }
                return (
                  <View style={[styles.macroCheckRow, { backgroundColor: '#f59e0b22' }]}>
                    <Ionicons name="alert-circle-outline" size={14} color="#f59e0b" style={{ marginRight: 6 }} />
                    <Text style={[styles.macroCheckText, { color: '#f59e0b' }]}>
                      Macros math says {Math.round(computedKcal)} kcal, you entered {Math.round(enteredKcal)} kcal.
                    </Text>
                  </View>
                );
              })()}

              <PressableScale onPress={handleSaveCustom} disabled={isSavingTemplate} style={{marginTop: 15}}>
                <LinearGradient colors={[palette.primaryDark, palette.primary]} start={{x:0, y:0}} end={{x:1, y:1}} style={styles.btnPrimary}>
                  {isSavingTemplate
                    ? <ActivityIndicator size="small" color="#fff" />
                    : <Text style={styles.btnText}>{editingTemplateId ? 'Update food' : 'Save food'}</Text>}
                </LinearGradient>
              </PressableScale>

              {editingTemplateId && (
                <TouchableOpacity onPress={() => { resetCreateForm(); setMode('search'); }} style={{marginTop: 10, alignItems: 'center'}}>
                  <Text style={{color: textSecondary, fontWeight: '700'}}>Cancel</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
          </EntranceView>

          <View style={{ height: 60 }}/>
        </ScrollView>
      </KeyboardAvoidingView>

      {toast && (
        <Animated.View
          pointerEvents={toast.action ? 'auto' : 'none'}
          style={[styles.toast, {opacity: toastOpacity, backgroundColor: toast.tone === 'success' ? '#0d9488' : '#dc2626'}]}
        >
          <Ionicons name={toast.tone === 'success' ? 'checkmark-circle' : 'alert-circle'} size={18} color="#fff" style={{marginRight: 8}} />
          <Text style={[styles.toastText, { flex: 1 }]} numberOfLines={1}>{toast.message}</Text>
          {toast.action && (
            <TouchableOpacity
              onPress={() => {
                toast.action!.onPress();
                if (toastTimer.current) clearTimeout(toastTimer.current);
                Animated.timing(toastOpacity, { toValue: 0, duration: 180, useNativeDriver: true }).start(() => setToast(null));
              }}
              style={styles.toastActionBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text style={styles.toastActionText}>{toast.action.label}</Text>
            </TouchableOpacity>
          )}
        </Animated.View>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 20 },
  headerBlock: { marginBottom: 20, marginTop: 8 },
  headerTopRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  headerEyebrow: { fontSize: 11, fontWeight: '900', letterSpacing: 1.5, marginBottom: 6 },
  header: { fontSize: 36, fontWeight: '900', letterSpacing: -1 },
  subtext: { fontSize: 14, marginTop: 8, lineHeight: 21, fontWeight: '500' },
  mealTimePill: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 100, borderWidth: 1, marginTop: 4,
  },
  mealTimePillText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.4 },

  tabRow: {
    flexDirection: 'row', borderRadius: 14,
    padding: 4, marginBottom: 20, borderWidth: 1,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05, shadowRadius: 8, elevation: 1,
  },
  tabBtn: {
    flex: 1, paddingVertical: 12, paddingHorizontal: 8,
    alignItems: 'center', justifyContent: 'center',
    flexDirection: 'row', borderRadius: 10,
  },
  tabBtnActive: {
    shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  tabText: { fontSize: 12, fontWeight: '900', letterSpacing: 0.4 },

  card: { borderRadius: 24, padding: 25, shadowColor: '#000', shadowOffset: { width:0, height: 8 }, shadowOpacity: 0.1, shadowRadius: 15, elevation: 4, borderWidth: 1 },

  searchContainer: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 16, paddingHorizontal: 15, marginBottom: 15 },
  searchInput: { flex: 1, paddingVertical: 18, fontSize: 16, fontWeight: '600' },

  resultItem: { borderBottomWidth: 1, paddingVertical: 15, paddingHorizontal: 5 },
  resultName: { fontSize: 17, fontWeight: '800', marginBottom: 4 },
  resultSub: { fontSize: 13, fontWeight: '600' },
  iconBtn: { padding: 8, marginLeft: 4 },

  inputGroup: { marginBottom: 20 },
  inputGroupCol: { flex: 1, marginBottom: 20 },
  labelDark: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', marginBottom: 6, letterSpacing: 1 },
  inputLight: { borderWidth: 1, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 16, fontSize: 16, fontWeight: '700' },

  btnPrimary: { paddingVertical: 18, borderRadius: 16, alignItems: 'center', shadowColor: '#3b82f6', shadowOffset:{width:0, height:6}, shadowOpacity: 0.3, shadowRadius: 12, elevation: 5 },
  btnSuccess: { paddingVertical: 18, borderRadius: 16, alignItems: 'center', shadowColor: '#0d9488', shadowOffset:{width:0, height:6}, shadowOpacity: 0.3, shadowRadius: 12, elevation: 5 },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 15 },

  macroCard: { borderRadius: 24, padding: 25, shadowColor: '#000', shadowOffset: { width:0, height: 10 }, shadowOpacity: 0.1, shadowRadius: 20, elevation: 6, borderWidth: 1 },
  macroHeaderRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  resultsHeader: { fontSize: 24, fontWeight: '900', letterSpacing: -0.5 },
  miniLabel: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 },
  mealChipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  mealChip: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1 },
  mealChipText: { fontSize: 12 },

  formulaRow: { flexDirection: 'row', alignItems: 'center', padding: 15, borderRadius: 16, marginBottom: 5 },
  formulaLabel: { flex: 1, fontSize: 13, fontWeight: '900', letterSpacing: 0.5 },
  formulaInput: { backgroundColor: '#fff', borderRadius: 12, paddingVertical: 8, paddingHorizontal: 15, fontSize: 22, fontWeight: '900', width: 100, textAlign: 'center' },
  mathNote: { fontSize: 12, fontStyle: 'italic', marginBottom: 25, paddingHorizontal: 5, marginTop: 2, lineHeight: 18 },
  // Custom-food form header
  formHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 18, paddingBottom: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(148,163,184,0.25)' },
  formHeaderIcon: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  formHeaderTitle: { fontSize: 17, fontWeight: '900', letterSpacing: -0.2, marginBottom: 2 },
  formHeaderSub: { fontSize: 12, fontWeight: '500' },
  formSectionLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 1.4, marginBottom: 10 },

  // Macro consistency check banner
  macroCheckRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, marginTop: 6 },
  macroCheckText: { fontSize: 12, fontWeight: '700', flex: 1 },

  // Search filter chips (above results)
  filterChipsRow: { flexDirection: 'row', gap: 8, paddingRight: 8, marginBottom: 14 },
  filterChip: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1.5 },
  filterChipText: { fontSize: 12 },

  // Custom-food unit chips
  unitChipsRow: { flexDirection: 'row', gap: 8, paddingVertical: 4, paddingRight: 8, marginBottom: 16, marginTop: 6 },
  unitChip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1.5 },
  unitChipText: { fontSize: 12 },
  helpText: { fontSize: 12, fontWeight: '500', lineHeight: 17, marginTop: -4, marginBottom: 14, fontStyle: 'italic' },

  // Macro field with inline suffix (kcal, g)
  macroFieldLabel: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', marginBottom: 6, letterSpacing: 0.6 },
  inputWithSuffix: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 14 },
  inputLightInner: { flex: 1, paddingVertical: 12, fontSize: 16, fontWeight: '700' },
  inputSuffix: { fontSize: 12, fontWeight: '700', marginLeft: 6 },

  recentHeader: { fontSize: 11, fontWeight: '900', letterSpacing: 1, marginBottom: 10, marginTop: 5 },

  // Recents — compact horizontal strip (replaced the old vertical list +
  // clock icon, which was eating screen real estate).
  recentChipRow: { paddingVertical: 6, paddingRight: 4, gap: 8 },
  recentChip: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 9, paddingHorizontal: 12,
    borderRadius: 12, borderWidth: 1,
    minWidth: 170, maxWidth: 220,
    marginRight: 8,
  },
  recentChipDot: { width: 5, height: 5, borderRadius: 2.5, marginRight: 9 },
  recentChipName: { fontSize: 13, fontWeight: '800', letterSpacing: -0.1 },
  recentChipSub: { fontSize: 10, fontWeight: '600', marginTop: 1 },
  recentHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, marginTop: 5 },
  clearRecentsBtn: { paddingVertical: 4, paddingHorizontal: 8 },
  clearRecentsText: { fontSize: 11, fontWeight: '800', color: '#ef4444', letterSpacing: 0.3 },
  unitSmallBtn: { paddingVertical: 4, paddingHorizontal: 8, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.2)', borderWidth: 1, borderColor: 'rgba(0,0,0,0.1)' },
  unitSmallBtnActive: { backgroundColor: '#3b82f6', borderColor: '#2563eb' },
  unitSmallBtnText: { fontSize: 9, fontWeight: '900', color: '#64748b' },
  macroRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 15, marginBottom: 15 },
  macroCol: { flex: 1, padding: 15, borderRadius: 16, borderWidth: 1, alignItems: 'center' },
  lockedValue: { fontSize: 24, fontWeight: '900' },

  editingBadge: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, alignSelf: 'flex-start', marginBottom: 15 },

  toast: {
    position: 'absolute',
    bottom: 100,
    left: 30, right: 30,
    paddingVertical: 14, paddingHorizontal: 18,
    borderRadius: 14,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOffset: {width: 0, height: 6}, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8,
  },
  toastText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  toastActionBtn: {
    paddingVertical: 6, paddingHorizontal: 12,
    borderRadius: 8, marginLeft: 12,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  toastActionText: { color: '#fff', fontSize: 13, fontWeight: '900', letterSpacing: 0.4 },

  // Quick-portion row (½ · 1 · 2 · 3 multipliers)
  quickPortionRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  quickPortionBtn: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingVertical: 10, borderRadius: 10, borderWidth: 1,
  },
  quickPortionText: { fontSize: 15, fontWeight: '900', letterSpacing: -0.2 },

  // Size selector (S/M/L) for piece foods
  sizeRow: { marginBottom: 12 },
  sizeBtn: {
    flex: 1, alignItems: 'center', paddingVertical: 10,
    borderRadius: 10, borderWidth: 1,
  },
  sizeBtnText: { fontSize: 12, fontWeight: '900', letterSpacing: 0.2 },
  sizeBtnSub: { fontSize: 9, fontWeight: '600', marginTop: 2 },

  // Favorite-star button on the selected food header
  favStarBtn: { padding: 6, marginLeft: 'auto' },
});
