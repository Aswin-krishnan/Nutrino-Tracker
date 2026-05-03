import React, { useState, useContext } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { showNutrinoAlert } from '../src/components/NutrinoAlert';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { ThemeContext, usePalette } from '../src/context/ThemeContext';
import { saveProfile } from '../src/utils/storage';
import { calculateProfileTargets } from '../src/utils/calculations';
import { UserProfile, Gender, GoalType, ActivityLevel } from '../src/types';
import { tokens, colorsFor } from '../src/theme/tokens';
import { EntranceView } from '../src/components/EntranceView';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * 3-step onboarding shown to first-time users (no saved profile yet).
 *  Step 1 — welcome / what we'll do
 *  Step 2 — name + stats
 *  Step 3 — goal + activity → calculate targets and save
 *
 * Triggered from `_layout.tsx`: if there's no profile after auth, the user
 * is redirected here instead of dropped on an empty dashboard.
 */
export default function OnboardingScreen() {
  const router = useRouter();
  const { theme } = useContext(ThemeContext);
  const { palette } = usePalette();
  const c = palette[theme];

  const [step, setStep] = useState(0);
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<Gender>('male');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');
  const [goal, setGoal] = useState<GoalType>('maintenance');

  const goNext = () => setStep(s => Math.min(2, s + 1));
  const goBack = () => setStep(s => Math.max(0, s - 1));

  const finish = async () => {
    const w = parseFloat(weight);
    const h = parseFloat(height);
    const a = parseInt(age);
    if (isNaN(w) || isNaN(h) || isNaN(a)) {
      showNutrinoAlert({ title: 'Missing info', message: 'Fill in weight, height, and age first.', tone: 'warning' });
      setStep(1);
      return;
    }
    const calc = calculateProfileTargets(w, h, a, gender, activityLevel, goal);
    const newProfile: UserProfile = {
      name: name.trim() || '',
      weight: w,
      height: h,
      age: a,
      gender,
      activityLevel,
      goal,
      targetCalories: calc.targetCalories!,
      macroSplit: calc.macroSplit!,
      waterGoal: 8,
    };
    await saveProfile(newProfile);
    router.replace('/(tabs)');
  };

  const canAdvanceStep1 = !!weight && !!height && !!age;

  return (
    <LinearGradient colors={c.background} style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{flex: 1}}>
        <ScrollView contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 24 }]} keyboardShouldPersistTaps="handled">
          {/* Step indicator */}
          <View style={styles.dotsRow}>
            {[0, 1, 2].map(i => (
              <View key={i} style={[styles.dot, { backgroundColor: i === step ? palette.primary : c.border }]} />
            ))}
          </View>

          {step === 0 && (
            <EntranceView key="step-0" duration={320} offsetY={20} style={styles.stepBlock}>
              <View style={[styles.heroIcon, { backgroundColor: 'rgba(59, 130, 246, 0.15)' }]}>
                <FontAwesome5 name="apple-alt" size={48} color={palette.primary} />
              </View>
              <Text style={[styles.title, {color: c.textPrimary}]}>Welcome to Nutrino</Text>
              <Text style={[styles.subtitle, {color: c.textSecondary}]}>
                Track what you eat, how much water you drink, and your weight over time. Built for Indian and Kerala food, with 180+ items ready to log.
              </Text>

              <View style={styles.featureList}>
                <Feature icon="utensils" title="Log meals in seconds" body="Search a database of branded protein powders, oats, breakfast items, fruits, and more." c={c} accent={palette.primary} />
                <Feature icon="bullseye" title="Personalized targets" body="We calculate your daily calories and macros based on your stats and goals." c={c} accent={palette.primary} />
                <Feature icon="chart-line" title="See your progress" body="Streaks, weight trends, and a 7-day overview keep you on track." c={c} accent={palette.primary} />
              </View>
            </EntranceView>
          )}

          {step === 1 && (
            <EntranceView key="step-1" duration={320} offsetY={20} style={styles.stepBlock}>
              <Text style={[styles.title, {color: c.textPrimary}]}>About you</Text>
              <Text style={[styles.subtitle, {color: c.textSecondary}]}>This helps us calculate your daily targets accurately.</Text>

              <View style={styles.inputGroup}>
                <Text style={[styles.label, {color: c.textSecondary}]}>Name (optional)</Text>
                <TextInput
                  style={[styles.input, {backgroundColor: c.surfaceMuted, borderColor: c.border, color: c.textPrimary}]}
                  placeholder="e.g. Aswin"
                  placeholderTextColor={c.textMuted}
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                />
              </View>

              <View style={styles.row}>
                <View style={[styles.inputGroup, {flex: 1}]}>
                  <Text style={[styles.label, {color: c.textSecondary}]}>Weight (kg)</Text>
                  <TextInput style={[styles.input, {backgroundColor: c.surfaceMuted, borderColor: c.border, color: c.textPrimary}]} keyboardType="numeric" placeholder="70" placeholderTextColor={c.textMuted} value={weight} onChangeText={setWeight} />
                </View>
                <View style={[styles.inputGroup, {flex: 1}]}>
                  <Text style={[styles.label, {color: c.textSecondary}]}>Height (cm)</Text>
                  <TextInput style={[styles.input, {backgroundColor: c.surfaceMuted, borderColor: c.border, color: c.textPrimary}]} keyboardType="numeric" placeholder="175" placeholderTextColor={c.textMuted} value={height} onChangeText={setHeight} />
                </View>
                <View style={[styles.inputGroup, {flex: 0.7}]}>
                  <Text style={[styles.label, {color: c.textSecondary}]}>Age</Text>
                  <TextInput style={[styles.input, {backgroundColor: c.surfaceMuted, borderColor: c.border, color: c.textPrimary}]} keyboardType="numeric" placeholder="25" placeholderTextColor={c.textMuted} value={age} onChangeText={setAge} />
                </View>
              </View>

              <Text style={[styles.label, {color: c.textSecondary, marginTop: 8}]}>Gender</Text>
              <View style={styles.chipRow}>
                {(['male', 'female'] as Gender[]).map(g => (
                  <Chip key={g} label={g.charAt(0).toUpperCase() + g.slice(1)} active={gender === g} onPress={() => setGender(g)} c={c} accent={palette.primary} />
                ))}
              </View>
            </EntranceView>
          )}

          {step === 2 && (
            <EntranceView key="step-2" duration={320} offsetY={20} style={styles.stepBlock}>
              <Text style={[styles.title, {color: c.textPrimary}]}>Your goal</Text>
              <Text style={[styles.subtitle, {color: c.textSecondary}]}>We'll set your daily targets to match.</Text>

              <Text style={[styles.label, {color: c.textSecondary, marginTop: 12}]}>I want to</Text>
              <View style={styles.chipRow}>
                {([
                  { k: 'cutting' as GoalType, label: 'Lose weight' },
                  { k: 'maintenance' as GoalType, label: 'Maintain' },
                  { k: 'bulking' as GoalType, label: 'Gain muscle' },
                ]).map(({ k, label }) => (
                  <Chip key={k} label={label} active={goal === k} onPress={() => setGoal(k)} c={c} accent={palette.primary} />
                ))}
              </View>

              <Text style={[styles.label, {color: c.textSecondary, marginTop: 18}]}>Activity level</Text>
              <View style={styles.chipRow}>
                {([
                  { k: 'sedentary' as ActivityLevel,   label: 'Sedentary' },
                  { k: 'light' as ActivityLevel,       label: 'Light' },
                  { k: 'moderate' as ActivityLevel,    label: 'Moderate' },
                  { k: 'active' as ActivityLevel,      label: 'Active' },
                  { k: 'very_active' as ActivityLevel, label: 'Very active' },
                ]).map(({ k, label }) => (
                  <Chip key={k} label={label} active={activityLevel === k} onPress={() => setActivityLevel(k)} c={c} accent={palette.primary} />
                ))}
              </View>

              <View style={[styles.tipCard, {backgroundColor: c.surfaceMuted, borderColor: c.border}]}>
                <Ionicons name="bulb-outline" size={18} color={palette.primary} style={{marginRight: 10}} />
                <Text style={[styles.tipText, {color: c.textSecondary}]}>
                  Sedentary = desk job, little exercise. Active = train 4–5 days/week. Very active = train daily and have a physical job.
                </Text>
              </View>
            </EntranceView>
          )}
        </ScrollView>

        {/* Bottom action bar */}
        <View style={[styles.actionBar, {borderTopColor: c.border, backgroundColor: c.surface, paddingBottom: 16 + insets.bottom}]}>
          {step > 0 ? (
            <TouchableOpacity onPress={goBack} style={styles.backBtn}>
              <Text style={[styles.backBtnText, {color: c.textSecondary}]}>Back</Text>
            </TouchableOpacity>
          ) : <View style={{width: 60}} />}

          <TouchableOpacity
            onPress={step === 2 ? finish : goNext}
            disabled={step === 1 && !canAdvanceStep1}
            style={[styles.nextBtn, { backgroundColor: palette.primary, opacity: (step === 1 && !canAdvanceStep1) ? 0.5 : 1 }]}
          >
            <Text style={styles.nextBtnText}>{step === 2 ? "Let's go" : 'Next'}</Text>
            <FontAwesome5 name="arrow-right" size={12} color="#fff" style={{marginLeft: 8}} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const Feature = ({ icon, title, body, c, accent }: { icon: string; title: string; body: string; c: ReturnType<typeof colorsFor>; accent: string }) => (
  <View style={styles.featureRow}>
    <View style={[styles.featureIcon, { backgroundColor: c.surfaceMuted }]}>
      <FontAwesome5 name={icon} size={16} color={accent} />
    </View>
    <View style={{flex: 1}}>
      <Text style={[styles.featureTitle, { color: c.textPrimary }]}>{title}</Text>
      <Text style={[styles.featureBody, { color: c.textSecondary }]}>{body}</Text>
    </View>
  </View>
);

const Chip = ({ label, active, onPress, c, accent }: { label: string; active: boolean; onPress: () => void; c: ReturnType<typeof colorsFor>; accent: string }) => (
  <TouchableOpacity
    onPress={onPress}
    style={[styles.chip, { borderColor: active ? accent : c.border, backgroundColor: active ? accent + '1f' : 'transparent' }]}
  >
    <Text style={[styles.chipText, { color: active ? accent : c.textSecondary, fontWeight: active ? '900' : '700' }]}>{label}</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: tokens.spacing.lg, paddingTop: 60, paddingBottom: 40 },

  dotsRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 36 },
  dot: { width: 28, height: 4, borderRadius: 2 },

  stepBlock: { marginBottom: 24 },

  heroIcon: { alignSelf: 'center', width: 96, height: 96, borderRadius: 48, justifyContent: 'center', alignItems: 'center', marginBottom: 24 },

  title: { fontSize: 32, fontWeight: '900', letterSpacing: -1, marginBottom: 8, textAlign: 'center' },
  subtitle: { fontSize: 15, fontWeight: '500', lineHeight: 22, textAlign: 'center', marginBottom: 32 },

  featureList: { gap: 18 },
  featureRow: { flexDirection: 'row', alignItems: 'flex-start' },
  featureIcon: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  featureTitle: { fontSize: 15, fontWeight: '800', marginBottom: 3 },
  featureBody: { fontSize: 13, fontWeight: '500', lineHeight: 18 },

  inputGroup: { marginBottom: 16 },
  row: { flexDirection: 'row', gap: 12 },
  label: { fontSize: 12, fontWeight: '800', textTransform: 'uppercase', marginBottom: 8, letterSpacing: 1 },
  input: { borderWidth: 1, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 16, fontSize: 16, fontWeight: '600' },

  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1 },
  chipText: { fontSize: 14 },

  tipCard: { flexDirection: 'row', alignItems: 'flex-start', borderRadius: 12, padding: 14, borderWidth: 1, marginTop: 24 },
  tipText: { fontSize: 13, fontWeight: '500', lineHeight: 18, flex: 1 },

  actionBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 16, borderTopWidth: 1 },
  backBtn: { paddingVertical: 12, paddingHorizontal: 8 },
  backBtnText: { fontSize: 15, fontWeight: '700' },
  nextBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 28, borderRadius: 999 },
  nextBtnText: { color: '#fff', fontSize: 15, fontWeight: '800' },
});
