import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { FoodItem } from '../src/types';
import { addFoodToLog } from '../src/utils/storage';

export default function AddFoodScreen() {
  const [query, setQuery] = useState('');
  const [quantity, setQuantity] = useState('100');
  const [loading, setLoading] = useState(false);
  const [fetchedMacro, setFetchedMacro] = useState<FoodItem | null>(null);

  const fetchNutrition = async () => {
    if (!query.trim()) return;
    setLoading(true);
    try {
      const resp = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1`);
      const data = await resp.json();

      if (data.products && data.products.length > 0) {
        // Find first item with sensible nutriments
        const product = data.products.find((p: any) => p.nutriments && p.nutriments['energy-kcal_100g'] !== undefined) || data.products[0];
        
        const qNum = parseFloat(quantity) || 100;
        const multiplier = qNum / 100;

        const nutriments = product.nutriments || {};
        const calories = Math.round((nutriments['energy-kcal_100g'] || 0) * multiplier);
        const protein = Math.round((nutriments['proteins_100g'] || 0) * multiplier);
        const carbs = Math.round((nutriments['carbohydrates_100g'] || 0) * multiplier);
        const fats = Math.round((nutriments['fat_100g'] || 0) * multiplier);

        setFetchedMacro({
          id: product._id || Date.now().toString(),
          name: product.product_name || query,
          calories,
          protein,
          carbs,
          fats,
          quantity: qNum,
          quantityUnit: 'g'
        });
      } else {
        Alert.alert("Not Found", "Could not find nutrition info for this food.");
      }
    } catch (e) {
      console.error(e);
      Alert.alert("Error", "Failed to fetch nutrition data. Please check your connection.");
    } finally {
      setLoading(false);
    }
  };

  const handleManualOverride = (key: keyof FoodItem, value: string) => {
    if (!fetchedMacro) return;
    setFetchedMacro({
      ...fetchedMacro,
      [key]: key === 'name' ? value : parseFloat(value) || 0
    });
  };

  const saveFoodLog = async () => {
    if (!fetchedMacro) return;
    try {
      // Get today's date YYYY-MM-DD
      const date = new Date().toISOString().split('T')[0];
      await addFoodToLog(date, fetchedMacro);
      Alert.alert('Success', `${fetchedMacro.name} added to today's log!`);
      // Reset form
      setQuery('');
      setFetchedMacro(null);
    } catch (e) {
      Alert.alert('Error', 'Could not save food log.');
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>Add Food entry</Text>

      <View style={styles.inputGroup}>
        <Text style={styles.label}>Food Name (e.g. Dosa, Chicken Breast)</Text>
        <TextInput style={styles.input} value={query} onChangeText={setQuery} placeholder="Search food..." />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.label}>Quantity (in grams)</Text>
        <TextInput style={styles.input} keyboardType="numeric" value={quantity} onChangeText={setQuantity} />
      </View>

      <TouchableOpacity style={styles.btnPrimary} onPress={fetchNutrition} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>FETCH MACROS</Text>}
      </TouchableOpacity>

      {fetchedMacro && (
        <View style={styles.resultsContainer}>
          <Text style={styles.resultsHeader}>Details (You can edit below)</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Name</Text>
            <TextInput style={styles.input} value={fetchedMacro.name} onChangeText={(val) => handleManualOverride('name', val)} />
          </View>

          <View style={styles.macroRow}>
            <View style={styles.macroCol}>
              <Text style={styles.label}>Calories (kcal)</Text>
              <TextInput style={styles.input} keyboardType="numeric" value={fetchedMacro.calories.toString()} onChangeText={(val) => handleManualOverride('calories', val)} />
            </View>
            <View style={styles.macroCol}>
              <Text style={styles.label}>Protein (g)</Text>
              <TextInput style={styles.input} keyboardType="numeric" value={fetchedMacro.protein.toString()} onChangeText={(val) => handleManualOverride('protein', val)} />
            </View>
          </View>

          <View style={styles.macroRow}>
            <View style={styles.macroCol}>
              <Text style={styles.label}>Carbs (g)</Text>
              <TextInput style={styles.input} keyboardType="numeric" value={fetchedMacro.carbs.toString()} onChangeText={(val) => handleManualOverride('carbs', val)} />
            </View>
            <View style={styles.macroCol}>
              <Text style={styles.label}>Fats (g)</Text>
              <TextInput style={styles.input} keyboardType="numeric" value={fetchedMacro.fats.toString()} onChangeText={(val) => handleManualOverride('fats', val)} />
            </View>
          </View>

          <TouchableOpacity style={styles.btnSuccess} onPress={saveFoodLog}>
            <Text style={styles.btnText}>ADD TO DIARY</Text>
          </TouchableOpacity>
        </View>
      )}
      
      <View style={{ height: 40 }}/>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#fcfcfc' },
  header: { fontSize: 24, fontWeight: 'bold', marginBottom: 20, color: '#333' },
  inputGroup: { marginBottom: 15 },
  label: { fontSize: 14, marginBottom: 5, color: '#666', fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, fontSize: 16, backgroundColor: '#fff' },
  btnPrimary: { backgroundColor: '#0a7ea4', padding: 15, borderRadius: 8, alignItems: 'center' },
  btnSuccess: { backgroundColor: '#28a745', padding: 15, borderRadius: 8, alignItems: 'center', marginTop: 10 },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  resultsContainer: { marginTop: 30, padding: 20, backgroundColor: '#eef8fc', borderRadius: 12, borderWidth: 1, borderColor: '#d3eaf2' },
  resultsHeader: { fontSize: 18, fontWeight: 'bold', marginBottom: 15, color: '#0a7ea4' },
  macroRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginBottom: 10 },
  macroCol: { flex: 1 }
});
