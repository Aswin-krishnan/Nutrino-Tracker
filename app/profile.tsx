import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { calculateProfileTargets } from '../src/utils/calculations';
import { saveProfile, getProfile } from '../src/utils/storage';
import { UserProfile, Gender, ActivityLevel, GoalType } from '../src/types';

export default function ProfileScreen() {
  const [weight, setWeight] = useState('70');
  const [height, setHeight] = useState('175');
  const [age, setAge] = useState('25');
  const [gender, setGender] = useState<Gender>('male');
  const [activity, setActivity] = useState<ActivityLevel>('moderate');
  const [goal, setGoal] = useState<GoalType>('maintenance');

  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    const data = await getProfile();
    if (data) {
      setProfile(data);
      setWeight(data.weight.toString());
      setHeight(data.height.toString());
      setAge(data.age.toString());
      setGender(data.gender);
      setActivity(data.activityLevel);
      setGoal(data.goal);
    }
  };

  const calculateAndSave = async () => {
    const w = parseFloat(weight);
    const h = parseFloat(height);
    const a = parseInt(age);

    if (isNaN(w) || isNaN(h) || isNaN(a)) {
      Alert.alert('Error', 'Please enter valid numbers for weight, height, and age.');
      return;
    }

    const calculated = calculateProfileTargets(w, h, a, gender, activity, goal);
    
    const newProfile: UserProfile = {
      weight: w,
      height: h,
      age: a,
      gender,
      activityLevel: activity,
      goal,
      targetCalories: calculated.targetCalories!,
      macroSplit: calculated.macroSplit!,
    };

    setProfile(newProfile);
    await saveProfile(newProfile);
    Alert.alert('Success', 'Profile saved! Your daily targets are updated.');
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>Your Details</Text>
      
      <View style={styles.inputGroup}>
        <Text style={styles.label}>Weight (kg)</Text>
        <TextInput style={styles.input} keyboardType="numeric" value={weight} onChangeText={setWeight} />
      </View>
      
      <View style={styles.inputGroup}>
        <Text style={styles.label}>Height (cm)</Text>
        <TextInput style={styles.input} keyboardType="numeric" value={height} onChangeText={setHeight} />
      </View>
      
      <View style={styles.inputGroup}>
        <Text style={styles.label}>Age</Text>
        <TextInput style={styles.input} keyboardType="numeric" value={age} onChangeText={setAge} />
      </View>

      <Text style={styles.label}>Gender</Text>
      <View style={styles.row}>
        {['male', 'female'].map((g) => (
          <TouchableOpacity key={g} style={[styles.choiceBtn, gender === g && styles.activeBtn]} onPress={() => setGender(g as Gender)}>
            <Text style={gender === g ? styles.activeBtnText : styles.btnText}>{g.toUpperCase()}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>Activity Level</Text>
      <View style={styles.rowWrap}>
        {['sedentary', 'light', 'moderate', 'active', 'very_active'].map((act) => (
          <TouchableOpacity key={act} style={[styles.choiceBtn, activity === act && styles.activeBtn]} onPress={() => setActivity(act as ActivityLevel)}>
            <Text style={activity === act ? styles.activeBtnText : styles.btnText}>{act.replace('_', ' ').toUpperCase()}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>Goal</Text>
      <View style={styles.rowWrap}>
        {['cutting', 'maintenance', 'bulking'].map((g) => (
          <TouchableOpacity key={g} style={[styles.choiceBtn, goal === g && styles.activeBtn]} onPress={() => setGoal(g as GoalType)}>
            <Text style={goal === g ? styles.activeBtnText : styles.btnText}>{g.toUpperCase()}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity style={styles.saveBtn} onPress={calculateAndSave}>
        <Text style={styles.saveBtnText}>CALCULATE & SAVE PROFILE</Text>
      </TouchableOpacity>

      {profile && (
        <View style={styles.resultsCard}>
          <Text style={styles.resultsHeader}>Your Daily Targets</Text>
          <Text style={styles.resultsText}>Calories: {profile.targetCalories} kcal</Text>
          <Text style={styles.resultsText}>Protein: {profile.macroSplit.protein} g</Text>
          <Text style={styles.resultsText}>Carbs: {profile.macroSplit.carbs} g</Text>
          <Text style={styles.resultsText}>Fats: {profile.macroSplit.fats} g</Text>
        </View>
      )}
      
      <View style={{height: 40}} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#fcfcfc' },
  header: { fontSize: 24, fontWeight: 'bold', marginBottom: 20, color: '#333' },
  inputGroup: { marginBottom: 15 },
  label: { fontSize: 16, marginBottom: 5, color: '#555', fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12, fontSize: 16, backgroundColor: '#fff' },
  row: { flexDirection: 'row', marginBottom: 15, gap: 10 },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 15, gap: 10 },
  choiceBtn: { paddingVertical: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: '#0a7ea4', borderRadius: 20, backgroundColor: '#fff' },
  activeBtn: { backgroundColor: '#0a7ea4' },
  btnText: { color: '#0a7ea4' },
  activeBtnText: { color: '#fff', fontWeight: 'bold' },
  saveBtn: { backgroundColor: '#0a7ea4', padding: 15, borderRadius: 8, alignItems: 'center', marginVertical: 20 },
  saveBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  resultsCard: { backgroundColor: '#eef8fc', padding: 20, borderRadius: 12, borderWidth: 1, borderColor: '#d3eaf2' },
  resultsHeader: { fontSize: 20, fontWeight: 'bold', marginBottom: 15, color: '#0a7ea4' },
  resultsText: { fontSize: 18, marginBottom: 5, color: '#333' }
});
