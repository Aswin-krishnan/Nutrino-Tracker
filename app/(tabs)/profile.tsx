import React, { useState, useEffect, useContext } from 'react';
import { View, Text, TextInput, StyleSheet, ScrollView, TouchableOpacity, Alert, Switch, KeyboardAvoidingView, Platform, Keyboard, ActivityIndicator } from 'react-native';
import { calculateProfileTargets } from '../../src/utils/calculations';
import { saveProfile, getProfile, clearAuthState, clearAllLocalData, saveWeightEntry, getWeightHistory } from '../../src/utils/storage';
import { WeightEntry } from '../../src/types';
import { tokens } from '../../src/theme/tokens';
import { EntranceView } from '../../src/components/EntranceView';
import { AnimatedNumber } from '../../src/components/AnimatedNumber';
import { PressableScale } from '../../src/components/PressableScale';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { auth as firebaseAuth } from '../../src/config/firebase';
import { signOut } from 'firebase/auth';
import { useRouter } from 'expo-router';
import { UserProfile, Gender, GoalType, ActivityLevel } from '../../src/types';
import { FontAwesome5 } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ThemeContext, usePalette } from '../../src/context/ThemeContext';
import { palettes, PALETTE_LIST, PaletteId } from '../../src/theme/tokens';

export default function ProfileScreen() {
  const { theme, toggleTheme, paletteId, setPaletteId } = useContext(ThemeContext);
  const { palette } = usePalette();
  const isDark = theme === 'dark';

  const [name, setName] = useState('');
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<Gender>('male');
  const [goal, setGoal] = useState<GoalType>('maintenance');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');
  const [waterGoal, setWaterGoal] = useState('8');
  
  const [targetKcal, setTargetKcal] = useState('');

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [weightHistory, setWeightHistory] = useState<WeightEntry[]>([]);
  const [todayWeightInput, setTodayWeightInput] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isLoggingWeight, setIsLoggingWeight] = useState(false);
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // Theme configuration — driven by the active palette
  const c = palette[theme];
  const bgColors = c.background;
  const cardBg = c.surface;
  const textPrimary = c.textPrimary;
  const textSecondary = c.textSecondary;
  const inputBg = c.surfaceMuted;
  const borderColor = c.border;

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setWeightHistory(await getWeightHistory());
    const data = await getProfile();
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
    }
  };

  const autoGenerateMath = () => {
    const w = parseFloat(weight);
    const h = parseFloat(height);
    const a = parseInt(age);

    if (isNaN(w) || isNaN(h) || isNaN(a)) {
      Alert.alert('Missing info', 'Fill in weight, height, and age first.');
      return;
    }
    const calculated = calculateProfileTargets(w, h, a, gender, activityLevel, goal);
    setTargetKcal(calculated.targetCalories?.toString() || '2000');
  };

  const saveConfiguration = async () => {
    Keyboard.dismiss();
    const w = parseFloat(weight);
    const h = parseFloat(height);
    const a = parseInt(age);
    const n = name.trim() || '';
    const wg = parseInt(waterGoal) || 8;

    if (isNaN(w)) {
      Alert.alert('Weight needed', 'Enter your weight to calculate your daily targets.');
      return;
    }

    const calculated = calculateProfileTargets(w, h || 170, a || 25, gender, activityLevel, goal);
    
    const customKcal = parseInt(targetKcal);
    let finalKcal = calculated.targetCalories!;
    
    if (!isNaN(customKcal) && customKcal > 0 && targetKcal.trim() !== '') {
       finalKcal = customKcal;
    }
    
    setTargetKcal(finalKcal.toString());
    const scaleRatio = finalKcal / calculated.targetCalories!;
    
    const newProfile: UserProfile = {
      name: n,
      weight: w,
      height: h || 170,
      age: a || 25,
      gender,
      activityLevel,
      goal,
      targetCalories: finalKcal,
      macroSplit: {
         protein: Math.round(calculated.macroSplit!.protein * scaleRatio),
         carbs: Math.round(calculated.macroSplit!.carbs * scaleRatio),
         fats: Math.round(calculated.macroSplit!.fats * scaleRatio)
      },
      waterGoal: wg
    };

    setIsSavingProfile(true);
    try {
      setProfile(newProfile);
      await saveProfile(newProfile);
      Alert.alert('Saved', 'Your profile and targets are updated.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleLogTodayWeight = async () => {
    Keyboard.dismiss();
    const w = parseFloat(todayWeightInput);
    if (isNaN(w) || w <= 0 || w > 500) {
      Alert.alert('Invalid weight', 'Enter a number between 1 and 500 kg.');
      return;
    }
    setIsLoggingWeight(true);
    try {
      await saveWeightEntry(w);
      // Also update the live profile weight so the calorie calc reflects it.
      if (profile) {
        const updated: UserProfile = { ...profile, weight: w };
        await saveProfile(updated);
        setProfile(updated);
        setWeight(w.toString());
      }
      setWeightHistory(await getWeightHistory());
      setTodayWeightInput('');
    } finally {
      setIsLoggingWeight(false);
    }
  };

  const handleLogout = async () => {
    Alert.alert('Sign out', 'Sign out of your Nutrino account on this device?', [
      { text: 'Cancel', style: 'cancel' },
      { 
        text: 'Sign Out', 
        style: 'destructive', 
        onPress: async () => {
          try {
            await signOut(firebaseAuth);
            await clearAllLocalData();
            router.replace('/login');
          } catch (e) {
            Alert.alert('Sign-out failed', 'Something went wrong. Please try again.');
          }
        } 
      },
    ]);
  };

  return (
    <LinearGradient colors={bgColors} style={styles.container}>
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 12 }]}>
        
        <EntranceView>
          <View style={styles.headerBlock}>
            <Text style={[styles.header, {color: textPrimary}]}>Profile</Text>
            <Text style={[styles.subtext, {color: textSecondary}]}>Your stats and goals. We use these to set your daily targets.</Text>
          </View>
        </EntranceView>

        <EntranceView delay={60}>
        <View style={[styles.card, {backgroundColor: cardBg, borderColor}]}>
          
          <View style={styles.settingRow}>
            <Text style={[styles.label, {color: textPrimary, fontSize: 15, marginBottom: 0}]}>Dark mode</Text>
            <Switch
              value={isDark}
              onValueChange={toggleTheme}
              trackColor={{ false: '#cbd5e1', true: palette.primary }}
              thumbColor={'#fff'}
            />
          </View>
          <View style={[styles.divider, {backgroundColor: borderColor}]} />

          <View style={{marginBottom: 4}}>
            <Text style={[styles.label, {color: textSecondary}]}>Theme</Text>
            <Text style={{fontSize: 12, color: textSecondary, marginBottom: 12, marginTop: -4, fontWeight: '500'}}>
              {palette.description}
            </Text>
            <View style={styles.themeRow}>
              {PALETTE_LIST.map(id => {
                const p = palettes[id];
                const active = paletteId === id;
                return (
                  <PressableScale
                    key={id}
                    onPress={() => setPaletteId(id)}
                    style={[
                      styles.themeCard,
                      { borderColor: active ? p.primary : borderColor, backgroundColor: active ? (isDark ? 'rgba(255,255,255,0.04)' : '#f8fafc') : 'transparent' }
                    ]}
                  >
                    <View style={styles.swatchRow}>
                      {p.swatch.map((c, i) => (
                        <View key={i} style={[styles.swatch, { backgroundColor: c, marginLeft: i === 0 ? 0 : -8, zIndex: 3 - i }]} />
                      ))}
                    </View>
                    <Text style={[styles.themeName, { color: active ? p.primary : textPrimary }]} numberOfLines={1}>{p.name}</Text>
                    {active && (
                      <View style={[styles.themeActiveBadge, { backgroundColor: p.primary }]}>
                        <FontAwesome5 name="check" size={8} color="#fff" />
                      </View>
                    )}
                  </PressableScale>
                );
              })}
            </View>
          </View>
          <View style={[styles.divider, {backgroundColor: borderColor}]} />

          <View style={styles.inputRow}>
             <View style={[styles.inputGroup, { flex: 1.5 }]}>
               <Text style={[styles.label, {color: textSecondary}]}>Name</Text>
               <TextInput style={[styles.input, {backgroundColor: inputBg, borderColor, color: textPrimary}]} placeholder="e.g. John" placeholderTextColor="#94a3b8" value={name} onChangeText={setName} />
             </View>
             <View style={[styles.inputGroup, { flex: 1 }]}>
               <Text style={[styles.label, {color: textSecondary}]}>Water goal</Text>
               <TextInput style={[styles.input, {backgroundColor: inputBg, borderColor, color: textPrimary}]} keyboardType="numeric" placeholder="8" placeholderTextColor="#94a3b8" value={waterGoal} onChangeText={setWaterGoal} />
             </View>
          </View>

          <View style={styles.inputRow}>
             <View style={[styles.inputGroup, { flex: 1 }]}>
               <Text style={[styles.label, {color: textSecondary}]}>Weight (kg)</Text>
               <TextInput style={[styles.input, {backgroundColor: inputBg, borderColor, color: textPrimary}]} keyboardType="numeric" placeholder="70" placeholderTextColor="#94a3b8" value={weight} onChangeText={setWeight} />
             </View>
             <View style={[styles.inputGroup, { flex: 1 }]}>
               <Text style={[styles.label, {color: textSecondary}]}>Height (cm)</Text>
               <TextInput style={[styles.input, {backgroundColor: inputBg, borderColor, color: textPrimary}]} keyboardType="numeric" placeholder="175" placeholderTextColor="#94a3b8" value={height} onChangeText={setHeight} />
             </View>
             <View style={[styles.inputGroup, { flex: 0.8 }]}>
               <Text style={[styles.label, {color: textSecondary}]}>Age</Text>
               <TextInput style={[styles.input, {backgroundColor: inputBg, borderColor, color: textPrimary}]} keyboardType="numeric" placeholder="25" placeholderTextColor="#94a3b8" value={age} onChangeText={setAge} />
             </View>
          </View>

          <Text style={[styles.label, {color: textSecondary}]}>Gender</Text>
          <View style={styles.rowWrap}>
            {['male', 'female'].map((g) => (
              <TouchableOpacity key={g} style={[styles.choiceBtn, {backgroundColor: gender === g ? (isDark ? 'rgba(59, 130, 246, 0.2)' : '#e0f2fe') : inputBg, borderColor: gender === g ? '#3b82f6' : borderColor}]} onPress={() => setGender(g as Gender)}>
                <Text style={[styles.choiceText, {color: gender === g ? '#3b82f6' : textSecondary, fontWeight: gender===g ? '900':'700'}]}>{g.toUpperCase()}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.label, {color: textSecondary}]}>Activity level</Text>
          <View style={styles.rowWrap}>
            {([
              { key: 'sedentary',   label: 'Sedentary' },
              { key: 'light',       label: 'Light' },
              { key: 'moderate',    label: 'Moderate' },
              { key: 'active',      label: 'Active' },
              { key: 'very_active', label: 'Very Active' },
            ] as { key: ActivityLevel; label: string }[]).map(({ key, label }) => (
              <TouchableOpacity
                key={key}
                style={[styles.choiceBtn, {backgroundColor: activityLevel === key ? (isDark ? 'rgba(59, 130, 246, 0.2)' : '#e0f2fe') : inputBg, borderColor: activityLevel === key ? '#3b82f6' : borderColor}]}
                onPress={() => setActivityLevel(key)}
              >
                <Text style={[styles.choiceText, {color: activityLevel === key ? '#3b82f6' : textSecondary, fontWeight: activityLevel === key ? '900' : '700'}]}>{label.toUpperCase()}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.label, {color: textSecondary}]}>Goal</Text>
          <View style={styles.rowWrap}>
            {['cutting', 'maintenance', 'bulking'].map((g) => (
              <TouchableOpacity key={g} style={[styles.choiceBtn, {backgroundColor: goal === g ? (isDark ? 'rgba(59, 130, 246, 0.2)' : '#e0f2fe') : inputBg, borderColor: goal === g ? '#3b82f6' : borderColor}]} onPress={() => setGoal(g as GoalType)}>
                <Text style={[styles.choiceText, {color: goal === g ? '#3b82f6' : textSecondary, fontWeight: goal===g ? '900':'700'}]}>{g.toUpperCase()}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity onPress={autoGenerateMath} style={{marginTop: 5, marginBottom: 20}}>
             <Text style={styles.generateLinkText}>⚡ Calculate from my stats</Text>
          </TouchableOpacity>

          <View style={[styles.inputGroup, { marginBottom: 0 }]}>
            <Text style={[styles.label, {color: textSecondary}]}>Daily calorie target</Text>
            <TextInput style={[styles.inputLarge, {backgroundColor: isDark ? 'rgba(59, 130, 246, 0.1)' : '#eff6ff', borderColor: '#3b82f6', color: '#3b82f6'}]} keyboardType="numeric" placeholder="2000" placeholderTextColor="#93c5fd" value={targetKcal} onChangeText={setTargetKcal} />
            <Text style={styles.overrideNote}>Edit this to override the calculated target.</Text>
          </View>

        </View>
        </EntranceView>

        <EntranceView delay={120}>
        <PressableScale onPress={saveConfiguration} disabled={isSavingProfile} style={{marginBottom: 25}}>
          <LinearGradient colors={[palette.primary, palette.primaryDark]} start={{x:0,y:0}} end={{x:1,y:1}} style={styles.deployBtn}>
            {isSavingProfile
              ? <ActivityIndicator size="small" color="#fff" />
              : <Text style={styles.deployBtnText}>Save profile</Text>}
          </LinearGradient>
        </PressableScale>

        {profile && (
          <View style={[styles.resultCard, {backgroundColor: cardBg, borderColor}]}>
            <View style={styles.resultHeader}>
              <FontAwesome5 name="check-circle" size={20} color="#10b981" style={{marginRight: 10}}/>
              <Text style={[styles.resultTitle, {color: textPrimary}]}>Your daily macro split</Text>
            </View>
            <View style={styles.macroSplitRow}>
              <View style={[styles.splitBox, {backgroundColor: inputBg, borderColor}]}>
                <AnimatedNumber value={profile.macroSplit.protein} formatter={(n) => `${Math.round(n)}g`} style={[styles.splitNum, {color: textPrimary}]} />
                <Text style={[styles.splitTag, {color: textSecondary}]}>Protein</Text>
              </View>
              <View style={[styles.splitBox, {backgroundColor: inputBg, borderColor}]}>
                <AnimatedNumber value={profile.macroSplit.carbs} formatter={(n) => `${Math.round(n)}g`} style={[styles.splitNum, {color: textPrimary}]} />
                <Text style={[styles.splitTag, {color: textSecondary}]}>Carbs</Text>
              </View>
              <View style={[styles.splitBox, {backgroundColor: inputBg, borderColor}]}>
                <AnimatedNumber value={profile.macroSplit.fats} formatter={(n) => `${Math.round(n)}g`} style={[styles.splitNum, {color: textPrimary}]} />
                <Text style={[styles.splitTag, {color: textSecondary}]}>Fats</Text>
              </View>
            </View>
          </View>
        )}
        </EntranceView>

        <EntranceView delay={180}>
        {/* Weight tracking — separate from the static profile fields so users
            can quickly log today's weight without re-saving the whole profile. */}
        <View style={[styles.card, {backgroundColor: cardBg, borderColor, marginTop: 0}]}>
          <Text style={[styles.cardTitle, {color: textPrimary}]}>Weight tracking</Text>
          <Text style={[styles.cardSubtitle, {color: textSecondary}]}>Log today's weight to see your trend over time.</Text>

          <View style={[styles.inputRow, {marginTop: 16, alignItems: 'flex-end'}]}>
            <View style={[styles.inputGroup, { flex: 1, marginBottom: 0 }]}>
              <Text style={[styles.label, {color: textSecondary}]}>Today (kg)</Text>
              <TextInput
                style={[styles.input, {backgroundColor: inputBg, borderColor, color: textPrimary}]}
                keyboardType="numeric"
                placeholder={profile?.weight ? profile.weight.toString() : '70'}
                placeholderTextColor="#94a3b8"
                value={todayWeightInput}
                onChangeText={setTodayWeightInput}
              />
            </View>
            <PressableScale onPress={handleLogTodayWeight} disabled={isLoggingWeight} style={[styles.weightLogBtn, {backgroundColor: palette.primary}]}>
              {isLoggingWeight
                ? <ActivityIndicator size="small" color="#fff" />
                : <Text style={styles.weightLogBtnText}>Log</Text>}
            </PressableScale>
          </View>

          {weightHistory.length > 0 && (() => {
            const recent = weightHistory.slice(-30);
            const minW = Math.min(...recent.map(e => e.weight));
            const maxW = Math.max(...recent.map(e => e.weight));
            const range = Math.max(0.5, maxW - minW);
            const first = recent[0].weight;
            const last = recent[recent.length - 1].weight;
            const delta = last - first;
            return (
              <View style={{marginTop: 22}}>
                <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12}}>
                  <Text style={[styles.label, {color: textSecondary, marginBottom: 0}]}>Last {recent.length} entries</Text>
                  <Text style={{color: textSecondary, fontSize: 12, fontWeight: '700'}}>
                    {minW.toFixed(1)} – {maxW.toFixed(1)} kg • {delta > 0 ? '+' : ''}{delta.toFixed(1)} kg
                  </Text>
                </View>
                <View style={styles.weightChart}>
                  {recent.map((entry, i) => {
                    const h = 4 + Math.round(((entry.weight - minW) / range) * 56);
                    return (
                      <View key={entry.date} style={[styles.weightBar, { height: h, backgroundColor: i === recent.length - 1 ? palette.primary : palette.primaryLight + 'cc' }]} />
                    );
                  })}
                </View>
              </View>
            );
          })()}
        </View>
        </EntranceView>

        <PressableScale onPress={handleLogout} style={styles.logoutBtn}>
          <Text style={styles.logoutText}>Sign out</Text>
        </PressableScale>

        <View style={{height: 60}}/>
      </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 20 },
  headerBlock: { marginBottom: 25, marginTop: 15 },
  header: { fontSize: 36, fontWeight: '900', letterSpacing: -1 },
  subtext: { fontSize: 15, marginTop: 8, lineHeight: 22, fontWeight: '500' },
  
  card: { borderRadius: 24, padding: 25, marginBottom: 25, borderWidth: 1 },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  divider: { height: 1, marginVertical: 20 },
  
  inputRow: { flexDirection: 'row', gap: 15 },
  inputGroup: { marginBottom: 20 },
  label: { fontSize: 12, fontWeight: '800', textTransform: 'uppercase', marginBottom: 8, letterSpacing: 1 },
  input: { borderWidth: 1, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 16, fontSize: 16, fontWeight: '600' },
  inputLarge: { borderWidth: 2, borderRadius: 16, paddingVertical: 18, paddingHorizontal: 20, fontSize: 24, fontWeight: '900', textAlign: 'center' },
  overrideNote: { fontSize: 12, color: '#3b82f6', marginTop: 8, fontWeight: '600', textAlign: 'center' },
  generateLinkText: { color: '#3b82f6', fontWeight: '800', fontSize: 14 },
  
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  choiceBtn: { paddingVertical: 12, paddingHorizontal: 18, borderRadius: 20, borderWidth: 1 },
  choiceText: { fontSize: 14 },
  
  deployBtn: { paddingVertical: 18, borderRadius: 16, alignItems: 'center', shadowColor: '#3b82f6', shadowOffset: { width:0, height:6 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 5 },
  deployBtnText: { color: '#fff', fontSize: 16, fontWeight: '900', letterSpacing: 1.5 },
  
  resultCard: { borderRadius: 24, padding: 25, borderWidth: 1 },
  resultHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  resultTitle: { fontSize: 20, fontWeight: '900', letterSpacing: 0.5 },
  macroSplitRow: { flexDirection: 'row', gap: 12, justifyContent: 'space-between' },
  splitBox: { flex: 1, paddingVertical: 18, alignItems: 'center', borderRadius: 16, borderWidth: 1 },
  splitNum: { fontSize: 22, fontWeight: '900' },
  splitTag: { fontSize: 12, fontWeight: '800', marginTop: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
  logoutBtn: { marginVertical: 30, paddingVertical: 15, alignItems: 'center', borderWidth: 1, borderColor: '#ef4444', borderRadius: 12 },
  logoutText: { color: '#ef4444', fontWeight: '800', fontSize: 15 },

  cardTitle: { fontSize: 18, fontWeight: '900', marginBottom: 4, letterSpacing: -0.3 },
  cardSubtitle: { fontSize: 13, fontWeight: '500', lineHeight: 18 },

  weightLogBtn: { paddingHorizontal: 22, paddingVertical: 14, borderRadius: 12, marginLeft: 12 },
  weightLogBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },

  weightChart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'flex-start', height: 64, gap: 3, paddingVertical: 4 },
  weightBar: { width: 6, borderRadius: 3, flex: 1, maxWidth: 8 },

  // Theme picker
  themeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  themeCard: { flexBasis: '48%', flexGrow: 1, borderRadius: 14, padding: 12, borderWidth: 1.5, position: 'relative' },
  swatchRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  swatch: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  themeName: { fontSize: 13, fontWeight: '800' },
  themeActiveBadge: { position: 'absolute', top: 8, right: 8, width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
});
