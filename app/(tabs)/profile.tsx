import React, { useState, useEffect, useContext, useMemo } from 'react';
import { View, Text, TextInput, StyleSheet, ScrollView, Switch, KeyboardAvoidingView, Platform, Keyboard, ActivityIndicator } from 'react-native';
import { showNutrinoAlert } from '../../src/components/NutrinoAlert';
import DateTimePicker from '@react-native-community/datetimepicker';
import { calculateProfileTargets, MACRO_PRESETS, macrosFromPercents } from '../../src/utils/calculations';
import { saveProfile, getProfile, saveWeightEntry, getWeightHistory, getAuthState, getDailyLog } from '../../src/utils/storage';
import { getRecentDateStrings } from '../../src/utils/date';
import { WeightEntry, UserProfile, Gender, GoalType, ActivityLevel } from '../../src/types';
import { palettes, PALETTE_LIST } from '../../src/theme/tokens';
import { EntranceView } from '../../src/components/EntranceView';
import { PressableScale } from '../../src/components/PressableScale';
import { EditStatModal, EditOption } from '../../src/components/EditStatModal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ThemeContext, usePalette } from '../../src/context/ThemeContext';
import { useSwipeBetweenTabs } from '../../src/hooks/useSwipeBetweenTabs';
import { MeshGradientBackground } from '../../src/components/MeshGradientBackground';
import { timeOfDayTint } from '../../src/utils/timeOfDay';

// ── Static lookup tables ───────────────────────────────────────────────

const ACTIVITY_OPTIONS: EditOption[] = [
  { value: 'sedentary',   label: 'Sedentary — desk job, little exercise' },
  { value: 'light',       label: 'Light — exercise 1–3 days/week' },
  { value: 'moderate',    label: 'Moderate — exercise 3–5 days/week' },
  { value: 'active',      label: 'Active — exercise 6–7 days/week' },
  { value: 'very_active', label: 'Very active — daily training + physical job' },
];

const GOAL_OPTIONS: EditOption[] = [
  { value: 'cutting',     label: 'Lose weight (−500 kcal/day default)' },
  { value: 'maintenance', label: 'Maintain' },
  { value: 'bulking',     label: 'Gain muscle (+500 kcal/day default)' },
];

const GENDER_OPTIONS: EditOption[] = [
  { value: 'male',   label: 'Male' },
  { value: 'female', label: 'Female' },
];

const ACTIVITY_MULT: Record<ActivityLevel, number> = {
  sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very_active: 1.9,
};

const GOAL_OFFSET: Record<GoalType, number> = {
  cutting: -500, maintenance: 0, bulking: 500,
};

const GOAL_LABELS: Record<GoalType, string> = {
  cutting: 'Cutting', maintenance: 'Maintaining', bulking: 'Bulking',
};

const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: 'Sedentary', light: 'Light', moderate: 'Moderate',
  active: 'Active', very_active: 'Very active',
};

// 1 kg of body fat ≈ 7,700 kcal. Standard reference used by every diet calc.
const KCAL_PER_KG = 7700;

// Cap aggressive smart-goal calculations at ±1 kcal/kg/day (~1 kg/week).
const MAX_DAILY_DEFICIT = 1100;

// ───────────────────────────────────────────────────────────────────────

type EditField =
  | 'name'
  | 'weight' | 'height' | 'age' | 'gender'
  | 'goal' | 'activity' | 'targetKcal'
  | 'waterGoal' | 'targetWeight' | 'targetDate'
  | 'glassSize' | 'macroPreset'
  | null;

const formatDate = (iso?: string) => {
  if (!iso) return 'Not set';
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

export default function ProfileScreen() {
  const { theme, toggleTheme, paletteId, setPaletteId } = useContext(ThemeContext);
  const { palette } = usePalette();
  const isDark = theme === 'dark';
  const c = palette[theme];
  const modalColors = { ...c, primary: palette.primary };

  // Profile state
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [name, setName] = useState('');
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<Gender>('male');
  const [goal, setGoal] = useState<GoalType>('maintenance');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');
  const [waterGoal, setWaterGoal] = useState('8');
  const [targetKcal, setTargetKcal] = useState('');
  const [targetWeight, setTargetWeight] = useState('');
  const [targetDate, setTargetDate] = useState(''); // ISO date
  const [glassSizeMl, setGlassSizeMl] = useState('250');
  const [macroPreset, setMacroPreset] = useState<'auto' | 'balanced' | 'keto' | 'highProtein' | 'mediterranean'>('auto');

  // Weight tracking
  const [weightHistory, setWeightHistory] = useState<WeightEntry[]>([]);
  const [todayWeightInput, setTodayWeightInput] = useState('');
  const [isLoggingWeight, setIsLoggingWeight] = useState(false);

  // Misc UI
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [showFormula, setShowFormula] = useState(false);
  const [editing, setEditing] = useState<EditField>(null);
  // 30-day adherence — % of days within ±15% of kcal target
  const [adherence30d, setAdherence30d] = useState<{ pct: number; daysOnTarget: number; daysLogged: number } | null>(null);

  const router = useRouter();
  const insets = useSafeAreaInsets();
  const swipeHandlers = useSwipeBetweenTabs(2); // Profile = index 2

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    const [data, email] = await Promise.all([getProfile(), getAuthState()]);
    setAuthEmail(email);
    setWeightHistory(await getWeightHistory());

    // 30-day adherence — runs in the background, doesn't block first paint.
    // Each on-target day = kcal within ±15% of THAT day's snapshotted target
    // (matches streak math, so they agree). Counts days with no log as not
    // logged, separate from days that were logged but missed the band.
    if (data?.targetCalories) {
      (async () => {
        const dates = getRecentDateStrings(30);
        const logs = await Promise.all(dates.map(d => getDailyLog(d)));
        let daysLogged = 0;
        let daysOnTarget = 0;
        for (const log of logs) {
          if (!log || log.foods.length === 0) continue;
          daysLogged++;
          const target = log.targetCalories || data.targetCalories;
          const lo = target * 0.85;
          const hi = target * 1.15;
          if (log.totalCalories >= lo && log.totalCalories <= hi) daysOnTarget++;
        }
        const pct = daysLogged > 0 ? Math.round((daysOnTarget / daysLogged) * 100) : 0;
        setAdherence30d({ pct, daysOnTarget, daysLogged });
      })();
    }

    if (data) {
      setProfile(data);
      setName(data.name || '');
      setWeight(data.weight.toString());
      setHeight(data.height.toString());
      setAge(data.age.toString());
      setGender(data.gender);
      setGoal(data.goal);
      if (data.activityLevel) setActivityLevel(data.activityLevel);
      if (data.waterGoal !== undefined) setWaterGoal(data.waterGoal.toString());
      if (data.targetCalories !== undefined) setTargetKcal(data.targetCalories.toString());
      if (data.targetWeight !== undefined) setTargetWeight(data.targetWeight.toString());
      if (data.targetDate !== undefined) setTargetDate(data.targetDate);
      if (data.glassSizeMl !== undefined) setGlassSizeMl(data.glassSizeMl.toString());
      if (data.macroPreset !== undefined && data.macroPreset !== 'custom') setMacroPreset(data.macroPreset);
    }
  };

  const closeEdit = () => setEditing(null);

  // ── Computed values ───────────────────────────────────────────────

  const wNum = parseFloat(weight) || 0;
  const hNum = parseFloat(height) || 0;
  const aNum = parseInt(age) || 0;
  const tgtW = parseFloat(targetWeight) || 0;

  const initials = (() => {
    const source = (profile?.name?.trim()) || (authEmail ? authEmail.split('@')[0] : '') || '';
    const parts = source.replace(/[._\-+]+/g, ' ').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return 'NT';
  })();

  const displayName = profile?.name?.trim() || (authEmail
    ? authEmail.split('@')[0].replace(/[._\-+]+/g, ' ').trim().split(/\s+/).map(p => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()).join(' ')
    : 'Champion');

  // BMI
  const bmiVal = wNum > 0 && hNum > 0 ? wNum / Math.pow(hNum / 100, 2) : 0;
  const bmiCategory =
    bmiVal === 0 ? '—'
    : bmiVal < 18.5 ? 'Underweight'
    : bmiVal < 25 ? 'Healthy'
    : bmiVal < 30 ? 'Overweight'
    : 'Obese';
  const bmiColor =
    bmiCategory === 'Healthy' ? '#10b981'
    : bmiCategory === 'Underweight' ? '#3b82f6'
    : bmiCategory === 'Overweight' ? '#f59e0b'
    : bmiCategory === 'Obese' ? '#ef4444'
    : c.textMuted;

  // BMR / TDEE / smart goal computation
  const calc = useMemo(() => {
    const bmr = wNum > 0 && hNum > 0 && aNum > 0
      ? Math.round(10 * wNum + 6.25 * hNum - 5 * aNum + (gender === 'male' ? 5 : -161))
      : 0;
    const tdee = bmr > 0 ? Math.round(bmr * ACTIVITY_MULT[activityLevel]) : 0;

    // Smart goal calc kicks in when both targetWeight and targetDate are set
    // and the date is in the future.
    let smart: { dailyDelta: number; days: number; weeklyKg: number; capped: boolean; achievableDate?: string } | null = null;
    if (tgtW > 0 && targetDate && wNum > 0) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const target = new Date(targetDate);
      const days = Math.max(1, Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)));
      const kgDelta = wNum - tgtW; // +cut, −bulk
      let dailyDelta = (kgDelta * KCAL_PER_KG) / days;
      let capped = false;
      if (Math.abs(dailyDelta) > MAX_DAILY_DEFICIT) {
        capped = true;
        dailyDelta = Math.sign(dailyDelta) * MAX_DAILY_DEFICIT;
      }
      const weeklyKg = (dailyDelta * 7) / KCAL_PER_KG;
      let achievableDate: string | undefined;
      if (capped) {
        const realDays = Math.ceil(Math.abs(kgDelta) * KCAL_PER_KG / MAX_DAILY_DEFICIT);
        const d = new Date();
        d.setDate(d.getDate() + realDays);
        achievableDate = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
      }
      smart = { dailyDelta: Math.round(dailyDelta), days, weeklyKg, capped, achievableDate };
    }

    const smartTarget = smart && tdee > 0 ? Math.max(1200, tdee - smart.dailyDelta) : null;
    const goalOffset = GOAL_OFFSET[goal];
    const baseTarget = tdee > 0 ? tdee + goalOffset : 0;
    return { bmr, tdee, smart, smartTarget, goalOffset, baseTarget };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wNum, hNum, aNum, gender, activityLevel, goal, tgtW, targetDate]);

  // Display priority:
  //  1. Explicit user override → saved profile.targetCalories
  //  2. Smart auto-calc (target weight + target date) → live calc.smartTarget
  //  3. Default (TDEE + goal offset) → calc.baseTarget
  // This ensures changing target weight or target date immediately updates
  // the displayed kcal — without it, the saved profile.targetCalories was
  // always winning and the field looked frozen.
  const isManualOverride = profile?.manualKcalOverride === true;
  const displayedTargetKcal = isManualOverride && profile?.targetCalories
    ? profile.targetCalories
    : (calc.smartTarget ?? calc.baseTarget ?? profile?.targetCalories ?? 2000);

  // Macro percentages (from current profile)
  const macros = profile?.macroSplit ?? { protein: 0, carbs: 0, fats: 0 };
  const macroKcal = macros.protein * 4 + macros.carbs * 4 + macros.fats * 9;
  const proteinPct = macroKcal > 0 ? Math.round((macros.protein * 4 / macroKcal) * 100) : 0;
  const carbsPct = macroKcal > 0 ? Math.round((macros.carbs * 4 / macroKcal) * 100) : 0;
  const fatsPct = macroKcal > 0 ? Math.round((macros.fats * 9 / macroKcal) * 100) : 0;

  // ── Persist with smart-kcal awareness ─────────────────────────────

  const persistProfile = async (
    overrides: Partial<UserProfile>,
    opts?: { scaleMacrosToTarget?: number; isManualKcalEdit?: boolean }
  ) => {
    Keyboard.dismiss();
    const w = parseFloat(overrides.weight !== undefined ? String(overrides.weight) : weight);
    const h = parseFloat(overrides.height !== undefined ? String(overrides.height) : height);
    const a = parseInt(overrides.age !== undefined ? String(overrides.age) : age);
    const g = (overrides.gender ?? gender) as Gender;
    const al = (overrides.activityLevel ?? activityLevel) as ActivityLevel;
    const gl = (overrides.goal ?? goal) as GoalType;
    if (isNaN(w) || w <= 0) {
      showNutrinoAlert({ title: 'Weight needed', message: 'Enter your weight first.', tone: 'warning' });
      return;
    }

    const tw = overrides.targetWeight !== undefined ? overrides.targetWeight as number | undefined : (parseFloat(targetWeight) || undefined);
    const td = (overrides.targetDate !== undefined ? overrides.targetDate as string | undefined : (targetDate || undefined));

    // Smart kcal — same formula as the live `calc.smartTarget` so display
    // and saved value never disagree by rounding.
    let smartTarget: number | null = null;
    if (tw && tw > 0 && td) {
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const target = new Date(td);
      const days = Math.max(1, Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)));
      const bmrLocal = Math.round(10 * w + 6.25 * h + (-5 * a) + (g === 'male' ? 5 : -161));
      const tdee = Math.round(bmrLocal * ACTIVITY_MULT[al]);
      const kgDelta = w - tw;
      let dailyDelta = (kgDelta * KCAL_PER_KG) / days;
      if (Math.abs(dailyDelta) > MAX_DAILY_DEFICIT) {
        dailyDelta = Math.sign(dailyDelta) * MAX_DAILY_DEFICIT;
      }
      smartTarget = Math.max(1200, Math.round(tdee - dailyDelta));
    }

    // Base TDEE+goal calculator (used to compute the macro split percentages)
    const calculated = calculateProfileTargets(w, h || 170, a || 25, g, al, gl);
    const baseTarget = calculated.targetCalories!;

    // Manual override flag handling. Cleared whenever target weight or
    // target date change so smart auto-calc takes priority again.
    let manualOverride = profile?.manualKcalOverride ?? false;
    if (overrides.targetWeight !== undefined || overrides.targetDate !== undefined) {
      manualOverride = false;
    }
    if (opts?.isManualKcalEdit) {
      manualOverride = true;
    }

    // Pick final kcal:
    //  - manual edit just happened → use opts.scaleMacrosToTarget
    //  - existing manual override + we're not changing smart inputs → keep saved
    //  - smart inputs set → use smartTarget
    //  - else → baseTarget
    let finalKcal: number;
    if (opts?.scaleMacrosToTarget !== undefined) {
      finalKcal = opts.scaleMacrosToTarget;
    } else if (manualOverride && profile?.targetCalories) {
      finalKcal = profile.targetCalories;
    } else if (smartTarget) {
      finalKcal = smartTarget;
    } else {
      finalKcal = baseTarget;
    }

    // Macros — preset takes precedence over the per-kg auto formula.
    const preset = (overrides.macroPreset ?? macroPreset) as 'auto' | 'balanced' | 'keto' | 'highProtein' | 'mediterranean';
    let macros: { protein: number; carbs: number; fats: number };
    if (preset && preset !== 'auto' && (preset in MACRO_PRESETS)) {
      macros = macrosFromPercents(finalKcal, MACRO_PRESETS[preset as keyof typeof MACRO_PRESETS]);
    } else {
      const scaleRatio = finalKcal / baseTarget;
      macros = {
        protein: Math.round(calculated.macroSplit!.protein * scaleRatio),
        carbs:   Math.round(calculated.macroSplit!.carbs   * scaleRatio),
        fats:    Math.round(calculated.macroSplit!.fats    * scaleRatio),
      };
    }

    const next: UserProfile = {
      name: (overrides.name ?? name).toString().trim(),
      weight: w,
      height: h || 170,
      age: a || 25,
      gender: g,
      activityLevel: al,
      goal: gl,
      targetCalories: finalKcal,
      macroSplit: macros,
      waterGoal: parseInt(overrides.waterGoal !== undefined ? String(overrides.waterGoal) : waterGoal) || 8,
      targetWeight: tw,
      targetDate: td,
      manualKcalOverride: manualOverride,
      glassSizeMl: parseFloat(overrides.glassSizeMl !== undefined ? String(overrides.glassSizeMl) : glassSizeMl) || 250,
      macroPreset: preset,
    };

    setProfile(next);
    setTargetKcal(next.targetCalories.toString());
    await saveProfile(next);
  };

  // ── Weight logging ────────────────────────────────────────────────

  const handleLogTodayWeight = async () => {
    Keyboard.dismiss();
    const w = parseFloat(todayWeightInput);
    if (isNaN(w) || w <= 0 || w > 500) {
      showNutrinoAlert({ title: 'Invalid weight', message: 'Enter a number between 1 and 500 kg.', tone: 'error' });
      return;
    }
    setIsLoggingWeight(true);
    try {
      await saveWeightEntry(w);
      if (profile) {
        // Update live weight + recompute smart kcal so the target stays in sync
        await persistProfile({ weight: w });
        setWeight(w.toString());
      }
      setWeightHistory(await getWeightHistory());
      setTodayWeightInput('');
    } finally {
      setIsLoggingWeight(false);
    }
  };

  // ── Single edit-modal config dispatcher ───────────────────────────

  type ModalConfig =
    | { mode: 'numeric'; title: string; subtitle?: string; initial: string; placeholder?: string; suffix?: string; keyboardType?: 'numeric' | 'default' | 'email-address'; autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters'; onSave: (v: string) => Promise<void> }
    | { mode: 'picker';  title: string; subtitle?: string; options: EditOption[]; selected: string; onSelect: (v: string) => Promise<void> }
    | null;

  const editConfig: ModalConfig = (() => {
    if (!editing || editing === 'targetDate') return null;
    switch (editing) {
      case 'name':
        return {
          mode: 'numeric', title: 'Display name', subtitle: 'Used in your dashboard greeting.',
          initial: name, placeholder: 'e.g. Aswin',
          keyboardType: 'default', autoCapitalize: 'words',
          onSave: async (v) => { setName(v); closeEdit(); await persistProfile({ name: v }); },
        };
      case 'weight':
        return {
          mode: 'numeric', title: 'Weight',
          initial: weight, placeholder: '70', suffix: 'kg',
          onSave: async (v) => { setWeight(v); closeEdit(); await persistProfile({ weight: parseFloat(v) || 0 }); },
        };
      case 'height':
        return {
          mode: 'numeric', title: 'Height',
          initial: height, placeholder: '170', suffix: 'cm',
          onSave: async (v) => { setHeight(v); closeEdit(); await persistProfile({ height: parseFloat(v) || 0 }); },
        };
      case 'age':
        return {
          mode: 'numeric', title: 'Age',
          initial: age, placeholder: '25', suffix: 'years',
          onSave: async (v) => { setAge(v); closeEdit(); await persistProfile({ age: parseInt(v) || 0 }); },
        };
      case 'gender':
        return {
          mode: 'picker', title: 'Gender',
          options: GENDER_OPTIONS, selected: gender,
          onSelect: async (v) => { setGender(v as Gender); closeEdit(); await persistProfile({ gender: v as Gender }); },
        };
      case 'goal':
        return {
          mode: 'picker', title: 'Goal',
          subtitle: tgtW > 0 && targetDate ? 'Smart calculation is active — your target weight + date drive the calorie target.' : 'Adjusts your daily calorie target.',
          options: GOAL_OPTIONS, selected: goal,
          onSelect: async (v) => { setGoal(v as GoalType); closeEdit(); await persistProfile({ goal: v as GoalType }); },
        };
      case 'activity':
        return {
          mode: 'picker', title: 'Activity level',
          options: ACTIVITY_OPTIONS, selected: activityLevel,
          onSelect: async (v) => { setActivityLevel(v as ActivityLevel); closeEdit(); await persistProfile({ activityLevel: v as ActivityLevel }); },
        };
      case 'targetKcal':
        return {
          mode: 'numeric', title: 'Daily calorie target',
          subtitle: 'Override the calculated target. Macros rescale to match. Set target weight + date to switch back to auto.',
          initial: targetKcal || displayedTargetKcal.toString(),
          placeholder: '2000', suffix: 'kcal',
          onSave: async (v) => {
            const k = parseInt(v); setTargetKcal(v); closeEdit();
            if (!isNaN(k) && k > 0) {
              await persistProfile({}, { scaleMacrosToTarget: k, isManualKcalEdit: true });
            }
          },
        };
      case 'targetWeight':
        return {
          mode: 'numeric', title: 'Target weight',
          subtitle: 'Pair with a target date to auto-calculate the daily calorie target.',
          initial: targetWeight, placeholder: '65', suffix: 'kg',
          onSave: async (v) => {
            const tw = parseFloat(v) || undefined;
            setTargetWeight(v); closeEdit();
            // Anchor the start weight the first time a target is set so the
            // Goal Journey card can show "you're X% of the way there." Don't
            // re-anchor on every edit — that would erase progress visually
            // when users tweak the target mid-cut.
            const patch: Partial<UserProfile> = { targetWeight: tw };
            if (tw && profile && profile.startWeight === undefined && wNum > 0) {
              patch.startWeight = wNum;
            }
            await persistProfile(patch);
          },
        };
      case 'waterGoal':
        return {
          mode: 'numeric', title: 'Water goal', subtitle: `Glasses per day (${glassSizeMl} ml each).`,
          initial: waterGoal, placeholder: '8', suffix: 'glasses',
          onSave: async (v) => { setWaterGoal(v); closeEdit(); await persistProfile({ waterGoal: parseInt(v) || 8 }); },
        };
      case 'glassSize':
        return {
          mode: 'numeric', title: 'Water glass size', subtitle: 'Volume of one glass in millilitres.',
          initial: glassSizeMl, placeholder: '250', suffix: 'ml',
          onSave: async (v) => { setGlassSizeMl(v); closeEdit(); await persistProfile({ glassSizeMl: parseFloat(v) || 250 }); },
        };
      case 'macroPreset':
        return {
          mode: 'picker', title: 'Macro split',
          subtitle: 'How calories are divided across protein, carbs, and fat.',
          options: [
            { value: 'auto',          label: 'Auto (g per kg of body weight)' },
            { value: 'balanced',      label: 'Balanced — 30 / 40 / 30' },
            { value: 'highProtein',   label: 'High protein — 40 / 40 / 20' },
            { value: 'keto',          label: 'Keto — 25 / 5 / 70' },
            { value: 'mediterranean', label: 'Mediterranean — 20 / 50 / 30' },
          ],
          selected: macroPreset,
          onSelect: async (v) => {
            setMacroPreset(v as any);
            closeEdit();
            await persistProfile({ macroPreset: v as any });
          },
        };
      default: return null;
    }
  })();

  // ── Render ────────────────────────────────────────────────────────

  return (
    <LinearGradient colors={c.background} style={styles.container} {...swipeHandlers}>
      <MeshGradientBackground />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: timeOfDayTint() }]} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 12 }]}>

          {/* Page header — eyebrow + title row matches the rest of the
              app's tab headers (Reminders, Studio, Add Food). The 30-day
              adherence pill on the right gives users a "how am I doing"
              cue at a glance without scrolling to insights. */}
          <EntranceView>
            <View style={profileHeaderStyles.headerBlock}>
              <View style={{ flex: 1 }}>
                <Text style={[profileHeaderStyles.eyebrow, { color: palette.primary }]}>YOUR PROFILE</Text>
                <Text style={[profileHeaderStyles.title, { color: c.textPrimary }]}>
                  {(name || 'Hey').split(' ')[0]}
                </Text>
              </View>
              {adherence30d && adherence30d.daysLogged >= 3 && (
                <View style={[
                  profileHeaderStyles.adherencePill,
                  {
                    backgroundColor: (adherence30d.pct >= 70 ? '#10b981' : adherence30d.pct >= 50 ? '#f59e0b' : '#ef4444') + '1f',
                    borderColor:    (adherence30d.pct >= 70 ? '#10b981' : adherence30d.pct >= 50 ? '#f59e0b' : '#ef4444') + '50',
                  },
                ]}>
                  <Text style={[profileHeaderStyles.adherenceLabel, {
                    color: adherence30d.pct >= 70 ? '#10b981' : adherence30d.pct >= 50 ? '#f59e0b' : '#ef4444',
                  }]}>30-DAY HIT</Text>
                  <Text style={[profileHeaderStyles.adherenceValue, { color: c.textPrimary }]}>{adherence30d.pct}%</Text>
                </View>
              )}
            </View>
          </EntranceView>

          {/* Identity card — premium frosted feel with a subtle accent
              gradient strip on the left that picks up the active palette. */}
          <EntranceView>
            <View style={[styles.identityCard, { backgroundColor: c.surface, borderColor: c.border }]}>
              {/* Vertical gradient accent stripe — premium accent like
                  Notion's selection-bar or Linear's left-rail. */}
              <LinearGradient
                colors={[palette.primary, palette.primaryDark]}
                start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }}
                style={styles.identityAccent}
              />
              <View style={styles.identityRowInner}>
                <View style={styles.avatarWrap}>
                  <LinearGradient
                    colors={[palette.primary, palette.primaryDark]}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                    style={styles.avatar}
                  >
                    <Text style={styles.avatarText}>{initials}</Text>
                  </LinearGradient>
                  {/* Removed the always-green "online" dot — it was misleading
                      since it implied a presence/online state that doesn't
                      apply in a personal nutrition app. */}
                </View>
                <View style={{ flex: 1, marginLeft: 14 }}>
                  <Text style={[styles.identityName, { color: c.textPrimary }]} numberOfLines={1}>{displayName}</Text>
                  <Text style={[styles.identityEmail, { color: c.textSecondary }]} numberOfLines={1}>{authEmail || '...'}</Text>
                  {/* Goal pill — now context-rich. Shows delta + units so
                      "Cutting · 2.3 kg to go" reads as a real status, not
                      just a label. */}
                  <View style={[styles.goalPill, { backgroundColor: palette.primary + '20', borderColor: palette.primary + '40' }]}>
                    <View style={[styles.goalPillDot, { backgroundColor: palette.primary }]} />
                    <Text style={[styles.goalPillText, { color: palette.primary }]}>
                      {GOAL_LABELS[goal]}
                      {tgtW > 0 && wNum > 0 && goal !== 'maintenance' && (() => {
                        const deltaKg = goal === 'cutting' ? wNum - tgtW : tgtW - wNum;
                        if (deltaKg > 0.05) return ` · ${deltaKg.toFixed(1)} kg to go`;
                        if (deltaKg <= 0.05 && deltaKg > -0.5) return ' · at goal!';
                        return ` · past goal by ${Math.abs(deltaKg).toFixed(1)} kg`;
                      })()}
                    </Text>
                  </View>
                </View>
                <PressableScale
                  onPress={() => router.push('/settings')}
                  style={[styles.cogBtn, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}
                >
                  <Ionicons name="settings-outline" size={18} color={c.textPrimary} />
                </PressableScale>
              </View>
            </View>
          </EntranceView>

          {/* Goal progress — only when there's actually a target weight
              + current weight to compare. Shows the journey at a glance
              without making the user mentally do the subtraction. */}
          {tgtW > 0 && wNum > 0 && goal !== 'maintenance' && profile?.startWeight !== undefined && (
            <EntranceView delay={45}>
              {(() => {
                const start = profile.startWeight && profile.startWeight > 0 ? profile.startWeight : wNum;
                const totalDelta = Math.abs(start - tgtW);
                const doneDelta  = Math.abs(start - wNum);
                const pct = totalDelta > 0 ? Math.max(0, Math.min(100, (doneDelta / totalDelta) * 100)) : 0;
                const remaining = goal === 'cutting' ? wNum - tgtW : tgtW - wNum;
                const onPath = remaining >= -0.5;
                return (
                  <View style={[styles.cardPremium, { backgroundColor: c.surface, borderColor: c.border, padding: 16, marginBottom: 18 }]}>
                    <View style={styles.goalProgressHeader}>
                      <Text style={[styles.goalProgressLabel, { color: c.textSecondary }]}>GOAL JOURNEY</Text>
                      <Text style={[styles.goalProgressPct, { color: palette.primary }]}>{Math.round(pct)}%</Text>
                    </View>
                    <View style={styles.goalProgressEnds}>
                      <View style={{ alignItems: 'flex-start' }}>
                        <Text style={[styles.goalProgressEndLabel, { color: c.textMuted }]}>START</Text>
                        <Text style={[styles.goalProgressEndValue, { color: c.textPrimary }]}>{start.toFixed(1)} kg</Text>
                      </View>
                      <View style={{ flex: 1, alignItems: 'center' }}>
                        <Text style={[styles.goalProgressNowLabel, { color: c.textMuted }]}>NOW</Text>
                        <Text style={[styles.goalProgressNowValue, { color: palette.primary }]}>{wNum.toFixed(1)} kg</Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={[styles.goalProgressEndLabel, { color: c.textMuted }]}>TARGET</Text>
                        <Text style={[styles.goalProgressEndValue, { color: c.textPrimary }]}>{tgtW.toFixed(1)} kg</Text>
                      </View>
                    </View>
                    <View style={[styles.goalProgressTrack, { backgroundColor: c.surfaceMuted }]}>
                      <View
                        style={[
                          styles.goalProgressFill,
                          {
                            width: `${pct}%`,
                            backgroundColor: onPath ? palette.primary : '#10b981',
                          },
                        ]}
                      />
                    </View>
                    <Text style={[styles.goalProgressFooter, { color: c.textSecondary }]}>
                      {onPath
                        ? `${Math.abs(remaining).toFixed(1)} kg ${goal === 'cutting' ? 'to lose' : 'to gain'} · keep going`
                        : `Past target by ${Math.abs(remaining).toFixed(1)} kg · maintain or set a new goal`}
                    </Text>
                  </View>
                );
              })()}
            </EntranceView>
          )}

          {/* Targets hero */}
          <EntranceView delay={60}>
            <LinearGradient
              colors={palette.heroGradient}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              style={styles.targetsCard}
            >
              <Text style={styles.targetsLabel}>DAILY TARGET</Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                <Text style={styles.targetsValue}>{displayedTargetKcal.toLocaleString()}</Text>
                <Text style={styles.targetsUnit}> kcal</Text>
                {calc.smart && (
                  <View style={styles.smartBadge}>
                    <FontAwesome5 name="bolt" size={9} color="#fff" style={{ marginRight: 4 }} />
                    <Text style={styles.smartBadgeText}>SMART</Text>
                  </View>
                )}
              </View>
              <View style={styles.macroPctRow}>
                <View style={styles.macroPctCol}>
                  <Text style={styles.macroPctVal}>{macros.protein}g</Text>
                  <Text style={styles.macroPctLabel}>{proteinPct}% protein</Text>
                </View>
                <View style={styles.macroPctSep} />
                <View style={styles.macroPctCol}>
                  <Text style={styles.macroPctVal}>{macros.carbs}g</Text>
                  <Text style={styles.macroPctLabel}>{carbsPct}% carbs</Text>
                </View>
                <View style={styles.macroPctSep} />
                <View style={styles.macroPctCol}>
                  <Text style={styles.macroPctVal}>{macros.fats}g</Text>
                  <Text style={styles.macroPctLabel}>{fatsPct}% fat</Text>
                </View>
              </View>

              <PressableScale onPress={() => setShowFormula(s => !s)} style={styles.formulaToggle}>
                <Text style={styles.formulaToggleText}>{showFormula ? 'Hide' : 'Show'} how this is calculated</Text>
                <Ionicons name={showFormula ? 'chevron-up' : 'chevron-down'} size={14} color="#fff" style={{ marginLeft: 4 }} />
              </PressableScale>

              {showFormula && (
                <View style={styles.formulaBox}>
                  <FormulaRow label="BMR (Mifflin-St Jeor)" value={`${calc.bmr} kcal`} />
                  <FormulaRow label={`Activity × ${ACTIVITY_MULT[activityLevel]}`} value={`= ${calc.tdee} kcal TDEE`} />
                  {calc.smart ? (
                    <>
                      <FormulaRow
                        label={`Smart goal — ${calc.smart.dailyDelta > 0 ? 'lose' : 'gain'} ${Math.abs(wNum - tgtW).toFixed(1)} kg over ${calc.smart.days}d`}
                        value={`${calc.smart.dailyDelta >= 0 ? '−' : '+'}${Math.abs(calc.smart.dailyDelta)} kcal/day`}
                      />
                      <FormulaRow
                        label="Pace"
                        value={`${Math.abs(calc.smart.weeklyKg).toFixed(2)} kg/week`}
                      />
                    </>
                  ) : (
                    <FormulaRow
                      label={`Goal · ${GOAL_LABELS[goal]}`}
                      value={`${calc.goalOffset >= 0 ? '+' : ''}${calc.goalOffset} kcal`}
                    />
                  )}
                  <View style={styles.formulaTotalRow}>
                    <Text style={styles.formulaTotalLabel}>Target</Text>
                    <Text style={styles.formulaTotalValue}>{displayedTargetKcal} kcal</Text>
                  </View>
                  {calc.smart?.capped && (
                    <Text style={styles.formulaWarn}>
                      ⚠ Capped at safe rate (~1 kg/week). Realistic date: {calc.smart.achievableDate}
                    </Text>
                  )}
                  {isManualOverride && profile?.targetCalories !== undefined && (
                    <Text style={styles.formulaOverride}>
                      Manually overridden to {profile.targetCalories} kcal.
                    </Text>
                  )}
                </View>
              )}
            </LinearGradient>
          </EntranceView>

          {/* YOU — premium polish: icon-led rows + BMI pill */}
          <Section label="YOU" color={c.textSecondary} accent={palette.primary}>
            <View style={[styles.cardPremium, { backgroundColor: c.surface, borderColor: c.border }]}>
              <StatRow label="Name"   value={name || 'Add your name'}            onPress={() => setEditing('name')}   c={c} icon="person"      accent={palette.primary} />
              <Divider color={c.border} />
              <StatRow label="Weight" value={`${wNum || 0} kg`}                  onPress={() => setEditing('weight')} c={c} icon="scale"       accent="#0ea5e9" />
              <Divider color={c.border} />
              <StatRow label="Height" value={`${hNum || 0} cm`}                  onPress={() => setEditing('height')} c={c} icon="resize"      accent="#a855f7" />
              <Divider color={c.border} />
              <StatRow label="Age"    value={`${aNum || 0} yrs`}                 onPress={() => setEditing('age')}    c={c} icon="calendar"    accent="#f59e0b" />
              <Divider color={c.border} />
              <StatRow label="Gender" value={gender === 'male' ? 'Male' : 'Female'} onPress={() => setEditing('gender')} c={c} icon={gender === 'male' ? 'male' : 'female'} accent="#ec4899" />
              <Divider color={c.border} />
              <View style={styles.row}>
                <View style={[styles.rowIconWrap, { backgroundColor: bmiColor + '22' }]}>
                  <Ionicons name="fitness" size={14} color={bmiColor} />
                </View>
                <Text style={[styles.rowLabel, { color: c.textSecondary, flex: 1 }]}>BMI</Text>
                <View style={[styles.bmiPill, { backgroundColor: bmiColor + '22', borderColor: bmiColor + '40' }]}>
                  <Text style={[styles.bmiText, { color: bmiColor }]}>
                    {bmiVal > 0 ? `${bmiVal.toFixed(1)} · ${bmiCategory}` : '—'}
                  </Text>
                </View>
              </View>
            </View>
          </Section>

          {/* GOAL — premium polish: icon-led rows */}
          <Section label="GOAL" color={c.textSecondary} accent="#10b981">
            <View style={[styles.cardPremium, { backgroundColor: c.surface, borderColor: c.border }]}>
              <StatRow label="Goal"           value={GOAL_LABELS[goal]}                                                        onPress={() => setEditing('goal')}         c={c} icon="trophy"          accent="#10b981" />
              <Divider color={c.border} />
              <StatRow label="Activity level" value={ACTIVITY_LABELS[activityLevel]}                                            onPress={() => setEditing('activity')}     c={c} icon="walk"            accent="#3b82f6" />
              <Divider color={c.border} />
              <StatRow label="Target weight"  value={tgtW > 0 ? `${tgtW} kg` : 'Not set'}                                       onPress={() => setEditing('targetWeight')} c={c} icon="speedometer"     accent="#0ea5e9" />
              <Divider color={c.border} />
              <StatRow label="Reach by"       value={formatDate(targetDate)}                                                    onPress={() => setEditing('targetDate')}   c={c} icon="flag"            accent="#a855f7" />
              <Divider color={c.border} />
              <StatRow
                label="Daily kcal"
                value={`${displayedTargetKcal} kcal${calc.smart ? ' · auto' : ''}`}
                onPress={() => setEditing('targetKcal')}
                c={c} icon="flame" accent="#f97316"
              />
              <Divider color={c.border} />
              <StatRow label="Water goal"     value={`${waterGoal} glasses · ${glassSizeMl} ml each`}                            onPress={() => setEditing('waterGoal')}    c={c} icon="water"           accent="#0ea5e9" />
              <Divider color={c.border} />
              <StatRow label="Glass size"     value={`${glassSizeMl} ml`}                                                       onPress={() => setEditing('glassSize')}    c={c} icon="beaker"          accent="#14b8a6" />
              <Divider color={c.border} />
              <StatRow
                label="Macro split"
                value={
                  macroPreset === 'auto'          ? 'Auto (per kg)'
                  : macroPreset === 'balanced'    ? 'Balanced 30/40/30'
                  : macroPreset === 'highProtein' ? 'High protein 40/40/20'
                  : macroPreset === 'keto'        ? 'Keto 25/5/70'
                  : macroPreset === 'mediterranean' ? 'Mediterranean 20/50/30'
                  : 'Auto'
                }
                onPress={() => setEditing('macroPreset')}
                c={c} icon="pie-chart" accent="#ec4899"
              />
            </View>
          </Section>

          {/* APPEARANCE — moved to the Studio tab. Profile now points users
              to the new dedicated home for theming. */}
          <Section label="APPEARANCE" color={c.textSecondary} accent="#a855f7">
            <PressableScale
              onPress={() => router.push('/(tabs)/studio')}
              style={[styles.card, {
                backgroundColor: c.surface,
                borderColor: palette.primary + '40',
                flexDirection: 'row',
                alignItems: 'center',
                padding: 16,
              }]}
            >
              <View style={{
                width: 40, height: 40, borderRadius: 10,
                backgroundColor: palette.primary + '22',
                justifyContent: 'center', alignItems: 'center',
              }}>
                <Ionicons name="color-palette" size={20} color={palette.primary} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[styles.rowLabel, { color: c.textPrimary, fontWeight: '900' }]}>
                  Open Studio
                </Text>
                <Text style={[styles.themeDescription, { color: c.textSecondary, marginTop: 2 }]}>
                  Theme · Dark mode · Dashboard style
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={c.textSecondary} />
            </PressableScale>
          </Section>

          {/* EXPLORE — direct links to surfaces that used to live behind
              the Settings gear icon. Consolidating reduces the "where is
              that thing again?" friction for users who'd otherwise have
              to dig 2 levels deep to reach Insights or Wrapped. */}
          <Section label="EXPLORE" color={c.textSecondary} accent="#3b82f6">
            <View style={[styles.cardPremium, { backgroundColor: c.surface, borderColor: c.border, padding: 0 }]}>
              <ProfileLinkRow
                icon="bar-chart"
                label="Insights"
                sub="30-day trends · year heat map"
                accent="#0ea5e9"
                c={c}
                onPress={() => router.push('/insights')}
              />
              <Divider color={c.border} />
              <ProfileLinkRow
                icon="ribbon"
                label="Nutrino Wrapped"
                sub="Your year in food — shareable"
                accent="#a855f7"
                c={c}
                onPress={() => router.push('/wrapped')}
              />
              <Divider color={c.border} />
              <ProfileLinkRow
                icon="notifications"
                label="Reminders"
                sub="Meal · water · weigh-in nudges"
                accent="#f59e0b"
                c={c}
                onPress={() => router.push('/(tabs)/reminders')}
              />
              <Divider color={c.border} />
              <ProfileLinkRow
                icon="cloud-upload"
                label="Account & data"
                sub="Sync · export · sign-out · wipe"
                accent="#10b981"
                c={c}
                onPress={() => router.push('/account')}
              />
            </View>
          </Section>

          {/* WEIGHT TRACKING */}
          <Section label="WEIGHT TRACKING" color={c.textSecondary} accent="#f59e0b">
            <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, padding: 18 }]}>
              <Text style={[styles.cardTitle, { color: c.textPrimary }]}>Today's weight</Text>
              <Text style={[styles.cardSubtitle, { color: c.textSecondary }]}>
                {tgtW > 0 && profile
                  ? `Target: ${tgtW} kg · ${(profile.weight - tgtW).toFixed(1)} kg from goal`
                  : 'Log today to see your trend over time.'}
              </Text>

              <View style={styles.weightInputRow}>
                <View style={[styles.weightInputWrap, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}>
                  <TextInput
                    style={[styles.weightInput, { color: c.textPrimary }]}
                    keyboardType="numeric"
                    placeholder={profile?.weight ? profile.weight.toString() : '70'}
                    placeholderTextColor={c.textMuted}
                    value={todayWeightInput}
                    onChangeText={setTodayWeightInput}
                  />
                  <Text style={[styles.weightInputSuffix, { color: c.textSecondary }]}>kg</Text>
                </View>
                <PressableScale
                  onPress={handleLogTodayWeight}
                  disabled={isLoggingWeight}
                  style={[styles.weightLogBtn, { backgroundColor: palette.primary }]}
                >
                  {isLoggingWeight
                    ? <ActivityIndicator size="small" color="#fff" />
                    : <Text style={styles.weightLogBtnText}>Log</Text>}
                </PressableScale>
              </View>

              {weightHistory.length > 0 && (() => {
                const recent = weightHistory.slice(-30);
                const minW = Math.min(...recent.map(e => e.weight), tgtW > 0 ? tgtW : Infinity);
                const maxW = Math.max(...recent.map(e => e.weight), tgtW > 0 ? tgtW : -Infinity);
                const range = Math.max(0.5, maxW - minW);
                const first = recent[0].weight;
                const last = recent[recent.length - 1].weight;
                const delta = last - first;
                const targetLineY = tgtW > 0
                  ? 4 + Math.round(((tgtW - minW) / range) * 56)
                  : null;
                return (
                  <View style={{ marginTop: 18 }}>
                    <View style={styles.weightChartHeader}>
                      <Text style={[styles.rowLabel, { color: c.textSecondary, marginBottom: 0 }]}>Last {recent.length} entries</Text>
                      <Text style={{ color: c.textSecondary, fontSize: 12, fontWeight: '700' }}>
                        {minW.toFixed(1)} – {maxW.toFixed(1)} kg · {delta > 0 ? '+' : ''}{delta.toFixed(1)} kg
                      </Text>
                    </View>
                    <View style={styles.weightChart}>
                      {targetLineY !== null && (
                        <View style={[styles.weightTargetLine, { backgroundColor: palette.primary + 'aa', bottom: targetLineY + 4 }]} />
                      )}
                      {recent.map((entry, i) => {
                        const h = 4 + Math.round(((entry.weight - minW) / range) * 56);
                        return (
                          <View
                            key={entry.date}
                            style={[
                              styles.weightBar,
                              { height: h, backgroundColor: i === recent.length - 1 ? palette.primary : palette.primaryLight + 'cc' },
                            ]}
                          />
                        );
                      })}
                    </View>
                  </View>
                );
              })()}
            </View>
          </Section>

          <View style={{ height: 80 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Single edit modal — replaces 10 separately mounted ones */}
      {editConfig && (
        <EditStatModal
          visible={true}
          colors={modalColors}
          onCancel={closeEdit}
          {...editConfig}
        />
      )}

      {/* Date picker rendered separately when editing target date */}
      {editing === 'targetDate' && (
        <DateTimePicker
          value={targetDate ? new Date(targetDate) : new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          minimumDate={new Date(Date.now() + 1000 * 60 * 60 * 24)}
          onChange={async (_, d) => {
            setEditing(null);
            if (d) {
              const iso = d.toISOString().slice(0, 10);
              setTargetDate(iso);
              await persistProfile({ targetDate: iso });
            }
          }}
        />
      )}
    </LinearGradient>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────

const Section: React.FC<{ label: string; color: string; accent?: string; children: React.ReactNode }> = ({ label, color, accent, children }) => (
  <View style={{ marginBottom: 22 }}>
    <View style={styles.sectionLabelRow}>
      {accent && <View style={[styles.sectionAccentDot, { backgroundColor: accent }]} />}
      <Text style={[styles.sectionLabel, { color }]}>{label}</Text>
    </View>
    {children}
  </View>
);

const StatRow: React.FC<{
  label: string; value: string; onPress: () => void;
  c: { textPrimary: string; textSecondary: string; textMuted: string; surfaceMuted?: string };
  icon?: keyof typeof Ionicons.glyphMap;
  accent?: string;
}> = ({ label, value, onPress, c, icon, accent }) => (
  <PressableScale onPress={onPress} style={styles.row}>
    {icon && (
      <View style={[styles.rowIconWrap, { backgroundColor: (accent || c.textSecondary) + '1f' }]}>
        <Ionicons name={icon} size={14} color={accent || c.textSecondary} />
      </View>
    )}
    <Text style={[styles.rowLabel, { color: c.textSecondary, flex: 1 }]}>{label}</Text>
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Text style={[styles.rowValue, { color: c.textPrimary }]} numberOfLines={1}>{value}</Text>
      <Ionicons name="chevron-forward" size={16} color={c.textMuted} style={{ marginLeft: 6 }} />
    </View>
  </PressableScale>
);

const Divider: React.FC<{ color: string }> = ({ color }) => (
  <View style={{ height: StyleSheet.hairlineWidth, marginHorizontal: 14, backgroundColor: color }} />
);

const ProfileLinkRow: React.FC<{
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  sub?: string;
  accent: string;
  c: { textPrimary: string; textSecondary: string; textMuted: string };
  onPress: () => void;
}> = ({ icon, label, sub, accent, c, onPress }) => (
  <PressableScale onPress={onPress} style={styles.row}>
    <View style={[styles.rowIconWrap, { backgroundColor: accent + '22' }]}>
      <Ionicons name={icon} size={14} color={accent} />
    </View>
    <View style={{ flex: 1 }}>
      <Text style={[styles.rowLabel, { color: c.textPrimary, fontWeight: '800' }]}>{label}</Text>
      {sub && <Text style={{ fontSize: 11, fontWeight: '500', color: c.textSecondary, marginTop: 1 }}>{sub}</Text>}
    </View>
    <Ionicons name="chevron-forward" size={16} color={c.textMuted} />
  </PressableScale>
);

const FormulaRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <View style={styles.formulaRow}>
    <Text style={styles.formulaLabel}>{label}</Text>
    <Text style={styles.formulaValue}>{value}</Text>
  </View>
);

// ── Styles ────────────────────────────────────────────────────────────

// Header styles split into their own object so they don't clutter the
// main `styles` block (which has 80+ entries already).
const profileHeaderStyles = StyleSheet.create({
  headerBlock: {
    flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between',
    marginTop: 4, marginBottom: 18,
  },
  eyebrow: { fontSize: 11, fontWeight: '900', letterSpacing: 1.5, marginBottom: 4 },
  title: { fontSize: 32, fontWeight: '900', letterSpacing: -0.8 },
  adherencePill: {
    paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 14, borderWidth: 1, marginTop: 4,
    minWidth: 80, alignItems: 'center',
  },
  adherenceLabel: { fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
  adherenceValue: { fontSize: 16, fontWeight: '900', letterSpacing: -0.3, marginTop: 2 },
});

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 20 },

  identityRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 22 },
  identityCard: {
    borderRadius: 22, borderWidth: 1, marginBottom: 22,
    overflow: 'hidden', position: 'relative',
    shadowColor: '#000', shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08, shadowRadius: 14, elevation: 4,
  },
  identityAccent: {
    position: 'absolute', left: 0, top: 0, bottom: 0,
    width: 4,
  },
  identityRowInner: {
    flexDirection: 'row', alignItems: 'center',
    padding: 18, paddingLeft: 22,
  },
  avatarWrap: { position: 'relative' },
  avatar: { width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: '#fff', fontSize: 20, fontWeight: '900', letterSpacing: 0.5 },
  avatarStatusDot: {
    position: 'absolute', right: 0, bottom: 0,
    width: 14, height: 14, borderRadius: 7,
    borderWidth: 2.5,
  },
  identityName: { fontSize: 20, fontWeight: '900', letterSpacing: -0.4 },
  identityEmail: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  goalPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 999, marginTop: 8,
    borderWidth: 0.6,
  },
  goalPillDot: { width: 5, height: 5, borderRadius: 2.5, marginRight: 5 },
  goalPillText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.6 },
  cogBtn: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 1, flexDirection: 'row' },

  targetsCard: {
    borderRadius: 24, padding: 22, marginBottom: 22,
    shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.25, shadowRadius: 20, elevation: 10,
  },
  targetsLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: '900', letterSpacing: 1.5, marginBottom: 6 },
  targetsValue: { color: '#fff', fontSize: 44, fontWeight: '900', letterSpacing: -2 },
  targetsUnit: { color: 'rgba(255,255,255,0.7)', fontSize: 16, fontWeight: '700', marginLeft: 4 },
  smartBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.22)', paddingVertical: 3, paddingHorizontal: 8, borderRadius: 6, marginLeft: 10, alignSelf: 'flex-end', marginBottom: 6 },
  smartBadgeText: { color: '#fff', fontSize: 9, fontWeight: '900', letterSpacing: 0.5 },

  macroPctRow: { flexDirection: 'row', marginTop: 16, paddingVertical: 12, paddingHorizontal: 8, backgroundColor: 'rgba(0,0,0,0.18)', borderRadius: 12 },
  macroPctCol: { flex: 1, alignItems: 'center' },
  macroPctSep: { width: 1, backgroundColor: 'rgba(255,255,255,0.18)' },
  macroPctVal: { color: '#fff', fontSize: 17, fontWeight: '900' },
  macroPctLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 10, fontWeight: '700', marginTop: 2, letterSpacing: 0.3 },

  formulaToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  formulaToggleText: { color: '#fff', fontSize: 12, fontWeight: '700', letterSpacing: 0.3 },
  formulaBox: { backgroundColor: 'rgba(0,0,0,0.18)', borderRadius: 12, padding: 14, marginTop: 12 },
  formulaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4, gap: 12 },
  formulaLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 12, fontWeight: '600', flex: 1 },
  formulaValue: { color: '#fff', fontSize: 12, fontWeight: '800' },
  formulaTotalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, marginTop: 6, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.12)' },
  formulaTotalLabel: { color: '#fff', fontSize: 13, fontWeight: '900', letterSpacing: 0.3 },
  formulaTotalValue: { color: '#fff', fontSize: 14, fontWeight: '900' },
  formulaWarn: { color: '#fde68a', fontSize: 11, fontWeight: '600', marginTop: 8, lineHeight: 16 },
  formulaOverride: { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontStyle: 'italic', marginTop: 6, textAlign: 'center' },

  sectionLabel: { fontSize: 11, fontWeight: '900', letterSpacing: 1.5 },
  sectionLabelRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, marginLeft: 4 },
  sectionAccentDot: { width: 4, height: 4, borderRadius: 2, marginRight: 8 },
  card: { borderRadius: 18, paddingVertical: 4, borderWidth: 1 },
  // Premium variant — slightly larger radius and a subtle shadow so the
  // YOU + GOAL sections feel elevated above the page background.
  cardPremium: {
    borderRadius: 20, paddingVertical: 6, borderWidth: 1,
    shadowColor: '#000', shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.07, shadowRadius: 14, elevation: 3,
  },

  // ── Goal-progress card ────────────────────────────────────────────────
  goalProgressHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  goalProgressLabel: { fontSize: 11, fontWeight: '900', letterSpacing: 1.2 },
  goalProgressPct: { fontSize: 16, fontWeight: '900', letterSpacing: -0.3 },
  goalProgressEnds: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end',
    marginBottom: 12,
  },
  goalProgressEndLabel: { fontSize: 9, fontWeight: '900', letterSpacing: 1, marginBottom: 2 },
  goalProgressEndValue: { fontSize: 13, fontWeight: '800', letterSpacing: -0.2 },
  goalProgressNowLabel: { fontSize: 9, fontWeight: '900', letterSpacing: 1, marginBottom: 2 },
  goalProgressNowValue: { fontSize: 18, fontWeight: '900', letterSpacing: -0.4 },
  goalProgressTrack: {
    height: 8, borderRadius: 4, overflow: 'hidden', marginBottom: 10,
  },
  goalProgressFill: { height: '100%', borderRadius: 4 },
  goalProgressFooter: { fontSize: 11, fontWeight: '600', textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, paddingHorizontal: 16 },
  rowIconWrap: {
    width: 28, height: 28, borderRadius: 9,
    justifyContent: 'center', alignItems: 'center',
    marginRight: 12,
  },
  rowLabel: { fontSize: 13, fontWeight: '600' },
  rowValue: { fontSize: 14, fontWeight: '700' },

  bmiPill: { paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999, borderWidth: 0.6 },
  bmiText: { fontSize: 11, fontWeight: '900', letterSpacing: 0.3 },

  themeBlock: { paddingHorizontal: 16, paddingVertical: 14 },
  themeDescription: { fontSize: 11, fontWeight: '500', marginTop: 2, marginBottom: 12 },
  themeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  themeCard: { flexBasis: '48%', flexGrow: 1, borderRadius: 12, padding: 10, borderWidth: 1.5, position: 'relative' },
  swatchRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  swatch: { width: 16, height: 16, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  themeName: { fontSize: 12, fontWeight: '800' },
  themeActiveBadge: { position: 'absolute', top: 6, right: 6, width: 14, height: 14, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },

  cardTitle: { fontSize: 16, fontWeight: '900', marginBottom: 4, letterSpacing: -0.2 },
  cardSubtitle: { fontSize: 12, fontWeight: '500', lineHeight: 18 },
  weightInputRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14 },
  weightInputWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 14 },
  weightInput: { flex: 1, paddingVertical: 12, fontSize: 16, fontWeight: '700' },
  weightInputSuffix: { fontSize: 13, fontWeight: '700', marginLeft: 8 },
  weightLogBtn: { paddingHorizontal: 22, paddingVertical: 12, borderRadius: 12, marginLeft: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minWidth: 64 },
  weightLogBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  weightChartHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 },
  weightChart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'flex-start', height: 64, gap: 3, paddingVertical: 4, position: 'relative' },
  weightBar: { width: 6, borderRadius: 3, flex: 1, maxWidth: 8 },
  weightTargetLine: { position: 'absolute', left: 0, right: 0, height: 1.5, borderRadius: 1 },
});
