import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { getProfile, getDailyLog } from '../src/utils/storage';
import { UserProfile, DailyLog } from '../src/types';

export default function DashboardScreen() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [log, setLog] = useState<DailyLog | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    const prof = await getProfile();
    setProfile(prof);

    const date = new Date().toISOString().split('T')[0];
    const daily = await getDailyLog(date);
    setLog(daily);
  };

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  if (!profile) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>Welcome to Nutrino Tracker!</Text>
        <Text style={styles.subText}>Please navigate to the Profile tab to set up your details and calculate your targets.</Text>
      </View>
    );
  }

  const consumedCal = log?.totalCalories || 0;
  const calPercent = Math.min((consumedCal / profile.targetCalories) * 100, 100);

  const renderProgressBar = (label: string, consumed: number, target: number, color: string) => {
    const safeTarget = target > 0 ? target : 1;
    const widthPercent = Math.min((consumed / safeTarget) * 100, 100);
    return (
      <View style={styles.progressBlock}>
        <View style={styles.progressLabelRow}>
          <Text style={styles.progressLabel}>{label}</Text>
          <Text style={styles.progressValue}>{consumed} / {target}g</Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${widthPercent}%`, backgroundColor: color }]} />
        </View>
      </View>
    );
  };

  return (
    <ScrollView 
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <Text style={styles.header}>Today's Overview</Text>

      <View style={styles.heroCard}>
        <Text style={styles.heroTitle}>Calories</Text>
        <Text style={styles.heroValue}>{consumedCal} / {profile.targetCalories} kcal</Text>
        <View style={styles.progressTrackBig}>
          <View style={[styles.progressFillBig, { width: `${calPercent}%` }]} />
        </View>
        <Text style={styles.heroRemaining}>
          {profile.targetCalories - consumedCal > 0 
            ? `${profile.targetCalories - consumedCal} kcal remaining` 
            : `Over target by Math.abs(profile.targetCalories - consumedCal) kcal`}
        </Text>
      </View>

      <Text style={styles.sectionTitle}>Macros</Text>
      <View style={styles.macrosCard}>
        {renderProgressBar('Protein', log?.totalProtein || 0, profile.macroSplit.protein, '#ff6b6b')}
        {renderProgressBar('Carbs', log?.totalCarbs || 0, profile.macroSplit.carbs, '#4ecdc4')}
        {renderProgressBar('Fats', log?.totalFats || 0, profile.macroSplit.fats, '#feca57')}
      </View>

      <Text style={styles.sectionTitle}>Food Log</Text>
      <View style={styles.logCard}>
        {(!log || log.foods.length === 0) ? (
          <Text style={styles.emptyLog}>No foods added today. Head to Add Food!</Text>
        ) : (
          log.foods.map((food, idx) => (
            <View key={idx} style={styles.foodItem}>
              <Text style={styles.foodName}>{food.name}</Text>
              <Text style={styles.foodDetail}>{food.quantity}{food.quantityUnit} - {food.calories} kcal</Text>
            </View>
          ))
        )}
      </View>
      
      <View style={{height: 40}}/>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fcfcfc', padding: 20 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  emptyText: { fontSize: 24, fontWeight: 'bold', color: '#0a7ea4', textAlign: 'center', marginBottom: 15 },
  subText: { fontSize: 16, color: '#666', textAlign: 'center', lineHeight: 22 },
  header: { fontSize: 28, fontWeight: 'bold', color: '#333', marginBottom: 20 },
  heroCard: { backgroundColor: '#0a7ea4', borderRadius: 20, padding: 25, marginBottom: 25, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10, elevation: 5 },
  heroTitle: { color: '#eef8fc', fontSize: 18, fontWeight: '600', marginBottom: 5 },
  heroValue: { color: '#fff', fontSize: 32, fontWeight: 'bold', marginBottom: 15 },
  progressTrackBig: { height: 12, backgroundColor: 'rgba(255,255,255,0.3)', borderRadius: 6, overflow: 'hidden', marginBottom: 10 },
  progressFillBig: { height: '100%', backgroundColor: '#fff', borderRadius: 6 },
  heroRemaining: { color: '#eef8fc', fontSize: 14 },
  sectionTitle: { fontSize: 20, fontWeight: 'bold', color: '#333', marginBottom: 15 },
  macrosCard: { backgroundColor: '#fff', borderRadius: 16, padding: 20, marginBottom: 25, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, elevation: 2, borderWidth: 1, borderColor: '#eee' },
  progressBlock: { marginBottom: 15 },
  progressLabelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  progressLabel: { fontSize: 15, fontWeight: '600', color: '#555' },
  progressValue: { fontSize: 14, color: '#888' },
  progressTrack: { height: 10, backgroundColor: '#f0f0f0', borderRadius: 5, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 5 },
  logCard: { backgroundColor: '#fff', borderRadius: 16, padding: 15, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, elevation: 2, borderWidth: 1, borderColor: '#eee' },
  emptyLog: { color: '#888', fontStyle: 'italic', textAlign: 'center', paddingVertical: 10 },
  foodItem: { flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#f0f0f0', paddingVertical: 12 },
  foodName: { fontSize: 16, fontWeight: '500', color: '#333' },
  foodDetail: { fontSize: 14, color: '#666' }
});
