import React, { useState, useEffect, useContext } from 'react';
import { View, Text, TextInput, StyleSheet, ScrollView, TouchableOpacity, Alert, Switch, KeyboardAvoidingView, Platform, Keyboard } from 'react-native';
import { calculateProfileTargets } from '../../src/utils/calculations';
import { saveProfile, getProfile, clearAuthState } from '../../src/utils/storage';
import { auth as firebaseAuth } from '../../src/config/firebase';
import { signOut } from 'firebase/auth';
import { useRouter } from 'expo-router';
import { UserProfile, Gender, GoalType, ActivityLevel } from '../../src/types';
import { FontAwesome5 } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ThemeContext } from '../../src/context/ThemeContext';

export default function ProfileScreen() {
  const { theme, toggleTheme } = useContext(ThemeContext);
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
  const router = useRouter();

  // Theme configuration
  const bgColors = (isDark ? ['#050811', '#0f172a', '#1e293b'] : ['#f0fdfa', '#f8fafc', '#e2e8f0']) as readonly [string, string, ...string[]];
  const cardBg = isDark ? 'rgba(30, 41, 59, 0.6)' : '#fff';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';
  const inputBg = isDark ? 'rgba(15, 23, 42, 0.6)' : '#f8fafc';
  const borderColor = isDark ? 'rgba(255,255,255,0.08)' : '#cbd5e1';

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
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
      Alert.alert('Error', 'Please enter your parameters to generate basal metabolic formulas.');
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
    const n = name.trim() || 'Hero';
    const wg = parseInt(waterGoal) || 8;

    if (isNaN(w)) {
      Alert.alert('Error', 'Please ensure Weight is inputted to generate science baseline.');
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

    setProfile(newProfile);
    await saveProfile(newProfile);
    Alert.alert('Success ✨', 'Your custom overrides are committed to the system.');
  };

  const handleLogout = async () => {
    Alert.alert('Sign Out', 'Are you sure you want to log out of Nutrino Cloud?', [
      { text: 'Cancel', style: 'cancel' },
      { 
        text: 'Sign Out', 
        style: 'destructive', 
        onPress: async () => {
          try {
            await signOut(firebaseAuth);
            await clearAuthState();
            router.replace('/login');
          } catch (e) {
            Alert.alert('Logout Error', 'There was a problem signing out.');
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
        <ScrollView contentContainerStyle={styles.scrollContent}>
        
        <View style={styles.headerBlock}>
          <Text style={[styles.header, {color: textPrimary}]}>Configuration</Text>
          <Text style={[styles.subtext, {color: textSecondary}]}>Adjust parameters. Override generated macros if necessary.</Text>
        </View>

        <View style={[styles.card, {backgroundColor: cardBg, borderColor}]}>
          
          <View style={styles.settingRow}>
            <Text style={[styles.label, {color: textPrimary, fontSize: 15, marginBottom: 0}]}>Dark Mode Integration</Text>
            <Switch 
              value={isDark} 
              onValueChange={toggleTheme} 
              trackColor={{ false: '#cbd5e1', true: '#3b82f6' }}
              thumbColor={isDark ? '#fff' : '#fff'}
            />
          </View>
          <View style={[styles.divider, {backgroundColor: borderColor}]} />

          <View style={styles.inputRow}>
             <View style={[styles.inputGroup, { flex: 1.5 }]}>
               <Text style={[styles.label, {color: textSecondary}]}>Display Name</Text>
               <TextInput style={[styles.input, {backgroundColor: inputBg, borderColor, color: textPrimary}]} placeholder="e.g. John" placeholderTextColor="#94a3b8" value={name} onChangeText={setName} />
             </View>
             <View style={[styles.inputGroup, { flex: 1 }]}>
               <Text style={[styles.label, {color: textSecondary}]}>Water Limit</Text>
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

          <Text style={[styles.label, {color: textSecondary}]}>Gender Requirement</Text>
          <View style={styles.rowWrap}>
            {['male', 'female'].map((g) => (
              <TouchableOpacity key={g} style={[styles.choiceBtn, {backgroundColor: gender === g ? (isDark ? 'rgba(59, 130, 246, 0.2)' : '#e0f2fe') : inputBg, borderColor: gender === g ? '#3b82f6' : borderColor}]} onPress={() => setGender(g as Gender)}>
                <Text style={[styles.choiceText, {color: gender === g ? '#3b82f6' : textSecondary, fontWeight: gender===g ? '900':'700'}]}>{g.toUpperCase()}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.label, {color: textSecondary}]}>Activity Level</Text>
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

          <Text style={[styles.label, {color: textSecondary}]}>Formula Goal</Text>
          <View style={styles.rowWrap}>
            {['cutting', 'maintenance', 'bulking'].map((g) => (
              <TouchableOpacity key={g} style={[styles.choiceBtn, {backgroundColor: goal === g ? (isDark ? 'rgba(59, 130, 246, 0.2)' : '#e0f2fe') : inputBg, borderColor: goal === g ? '#3b82f6' : borderColor}]} onPress={() => setGoal(g as GoalType)}>
                <Text style={[styles.choiceText, {color: goal === g ? '#3b82f6' : textSecondary, fontWeight: goal===g ? '900':'700'}]}>{g.toUpperCase()}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity onPress={autoGenerateMath} style={{marginTop: 5, marginBottom: 20}}>
             <Text style={styles.generateLinkText}>⚡ Auto-Generate via Science Formula</Text>
          </TouchableOpacity>

          <View style={[styles.inputGroup, { marginBottom: 0 }]}>
            <Text style={[styles.label, {color: textSecondary}]}>Absolute Target KCAL</Text>
            <TextInput style={[styles.inputLarge, {backgroundColor: isDark ? 'rgba(59, 130, 246, 0.1)' : '#eff6ff', borderColor: '#3b82f6', color: '#3b82f6'}]} keyboardType="numeric" placeholder="2000" placeholderTextColor="#93c5fd" value={targetKcal} onChangeText={setTargetKcal} />
            <Text style={styles.overrideNote}>You can explicitly override your target calories here if desired.</Text>
          </View>

        </View>

        <TouchableOpacity onPress={saveConfiguration} style={{marginBottom: 25}}>
          <LinearGradient colors={['#3b82f6', '#2563eb']} start={{x:0,y:0}} end={{x:1,y:1}} style={styles.deployBtn}>
            <Text style={styles.deployBtnText}>COMMIT CONFIGURATION</Text>
          </LinearGradient>
        </TouchableOpacity>

        {profile && (
          <View style={[styles.resultCard, {backgroundColor: cardBg, borderColor}]}>
            <View style={styles.resultHeader}>
              <FontAwesome5 name="check-circle" size={20} color="#10b981" style={{marginRight: 10}}/>
              <Text style={[styles.resultTitle, {color: textPrimary}]}>Active System Locked</Text>
            </View>
            <View style={styles.macroSplitRow}>
              <View style={[styles.splitBox, {backgroundColor: inputBg, borderColor}]}>
                <Text style={[styles.splitNum, {color: textPrimary}]}>{profile.macroSplit.protein}g</Text>
                <Text style={[styles.splitTag, {color: textSecondary}]}>Protein</Text>
              </View>
              <View style={[styles.splitBox, {backgroundColor: inputBg, borderColor}]}>
                <Text style={[styles.splitNum, {color: textPrimary}]}>{profile.macroSplit.carbs}g</Text>
                <Text style={[styles.splitTag, {color: textSecondary}]}>Carbs</Text>
              </View>
              <View style={[styles.splitBox, {backgroundColor: inputBg, borderColor}]}>
                <Text style={[styles.splitNum, {color: textPrimary}]}>{profile.macroSplit.fats}g</Text>
                <Text style={[styles.splitTag, {color: textSecondary}]}>Fats</Text>
              </View>
            </View>
          </View>
        )}

        <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
          <Text style={styles.logoutText}>Sign Out of Account</Text>
        </TouchableOpacity>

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
  logoutText: { color: '#ef4444', fontWeight: '800', fontSize: 15 }
});
