import React, { useState, useEffect, useContext, useMemo, useCallback } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, ScrollView, Alert, Keyboard, KeyboardAvoidingView, Platform } from 'react-native';
import { FoodItem, CustomFoodTemplate } from '../../src/types';
import { addFoodToLog, saveCustomFoodTemplate, getCustomFoodTemplates } from '../../src/utils/storage';
import { getLocalDateString } from '../../src/utils/date';
import { LOCAL_FOOD_DB } from '../../src/utils/foodDatabase';
import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ThemeContext } from '../../src/context/ThemeContext';
import { useDate } from '../../src/context/DateContext';
import { useFocusEffect } from 'expo-router';

export default function AddFoodScreen() {
  const { theme } = useContext(ThemeContext);
  const isDark = theme === 'dark';

  const [mode, setMode] = useState<'search' | 'create'>('search');
  
  // Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [multiplierVal, setMultiplierVal] = useState('1');
  const [logUnit, setLogUnit] = useState('grams'); // Current unit for logging

  const { selectedDate } = useDate();
  const logDate = useMemo(() => getLocalDateString(selectedDate), [selectedDate]);

  useFocusEffect(
    useCallback(() => {
      // Refresh custom foods on focus
      const load = async () => {
        const db = await getCustomFoodTemplates();
        setCustomFoods(db);
      };
      load();
    }, [])
  );
  
  const [customFoods, setCustomFoods] = useState<CustomFoodTemplate[]>([]);
  const allFoods = useMemo(() => [...LOCAL_FOOD_DB, ...customFoods], [customFoods]);
  const [selectedTemplate, setSelectedTemplate] = useState<CustomFoodTemplate | null>(null);

  // Create Form State
  const [cName, setCName] = useState('');
  const [cQty, setCQty] = useState('100');
  const [cUnit, setCUnit] = useState('grams');
  const [cKcal, setCKcal] = useState('0');
  const [cPro, setCPro] = useState('0');
  const [cCarb, setCCarb] = useState('0');
  const [cFat, setCFat] = useState('0');

  // Theme configuration
  const bgColors = (isDark ? ['#050811', '#0f172a', '#1e293b'] : ['#f8fafc', '#f1f5f9', '#e2e8f0']) as readonly [string, string, ...string[]];
  const cardBg = isDark ? 'rgba(30, 41, 59, 0.6)' : '#fff';
  const textPrimary = isDark ? '#f8fafc' : '#1e293b';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';
  const inputBg = isDark ? 'rgba(15, 23, 42, 0.8)' : '#f8fafc';
  const borderColor = isDark ? 'rgba(255,255,255,0.08)' : '#cbd5e1';

  // Computed Macros for Logging Multiplier
  const factor = useMemo(() => {
    if (!selectedTemplate) return 0;
    const isPieceBased = selectedTemplate.baseUnit !== 'grams';
    const currentVal = parseFloat(multiplierVal) || 0;
    
    if (isPieceBased && logUnit === 'grams' && selectedTemplate.gramsPerPiece) {
      // User entered grams for a piece-based food
      // factor = (logged_grams / grams_per_piece) / baseQuantity
      return (currentVal / selectedTemplate.gramsPerPiece) / (selectedTemplate.baseQuantity || 1);
    }
    
    // Normal scaling
    return currentVal / (selectedTemplate.baseQuantity || 1);
  }, [selectedTemplate, multiplierVal, logUnit]);

  const handleSelectTemplate = (template: CustomFoodTemplate) => {
    setSelectedTemplate(template);
    setMultiplierVal(template.baseQuantity.toString());
    setLogUnit(template.baseUnit); // Initialize with default unit
    Keyboard.dismiss();
    setSearchQuery('');
  };

  const handleLogFood = async () => {
    if (!selectedTemplate) return;
    Keyboard.dismiss();
    try {
      const date = getLocalDateString();
      const finalItem: FoodItem = {
        id: Date.now().toString(),
        name: selectedTemplate.name,
        calories: Math.round(selectedTemplate.baseCalories * factor),
        protein: Math.round(selectedTemplate.baseProtein * factor),
        carbs: Math.round(selectedTemplate.baseCarbs * factor),
        fats: Math.round(selectedTemplate.baseFats * factor),
        quantity: parseFloat(multiplierVal) || 0,
        quantityUnit: logUnit
      };
      await addFoodToLog(logDate, finalItem);
      // Removed annoying alert as requested
      setSelectedTemplate(null);
      setMultiplierVal('1');
    } catch (e: any) {
      console.error('Log Food Error:', e);
      Alert.alert('Log Error', 'Something went wrong while saving this meal. Please try again.');
    }
  };

  const handleSaveCustom = async () => {
    Keyboard.dismiss();
    if (!cName.trim() || !cQty || !cUnit) {
      Alert.alert("Missing Fields", "Please name your food and give it a base tracking quantity.");
      return;
    }
    const nft: CustomFoodTemplate = {
      id: `custom_${Date.now()}`,
      name: cName.trim(),
      baseQuantity: parseFloat(cQty) || 100,
      baseUnit: cUnit.trim(),
      baseCalories: parseFloat(cKcal) || 0,
      baseProtein: parseFloat(cPro) || 0,
      baseCarbs: parseFloat(cCarb) || 0,
      baseFats: parseFloat(cFat) || 0
    };
    await saveCustomFoodTemplate(nft);
    setCustomFoods(prev => [...prev, nft]);
    Alert.alert("Template Saved", "You can now search and reuse this food securely!");
    setMode('search');
  };

  // Render Search List
  const results = allFoods.filter(f => f.name.toLowerCase().includes(searchQuery.toLowerCase()));

  return (
    <LinearGradient colors={bgColors} style={styles.container}>
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        
        <View style={styles.headerBlock}>
          <Text style={[styles.header, {color: textPrimary}]}>Food Registry</Text>
          <Text style={[styles.subtext, {color: textSecondary}]}>Search the database or build distinct nutritional templates.</Text>
        </View>

        <View style={styles.tabRow}>
          <TouchableOpacity onPress={() => setMode('search')} style={[styles.tabBtn, mode === 'search' ? styles.tabBtnActive : {backgroundColor: 'transparent'}]}>
            <Text style={[styles.tabText, {color: mode === 'search' ? '#fff' : textSecondary}]}>DATABASE</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setMode('create')} style={[styles.tabBtn, mode === 'create' ? styles.tabBtnActive : {backgroundColor: 'transparent'}]}>
            <Text style={[styles.tabText, {color: mode === 'create' ? '#fff' : textSecondary}]}>CREATE CUSTOM</Text>
          </TouchableOpacity>
        </View>

        {mode === 'search' ? (
          <View>
            {!selectedTemplate ? (
              <View style={[styles.card, {backgroundColor: cardBg, borderColor}]}>
                <View style={[styles.searchContainer, {backgroundColor: inputBg, borderColor}]}>
                  <Ionicons name="search" size={20} color={textSecondary} style={{marginRight: 10}} />
                  <TextInput 
                    style={[styles.searchInput, {color: textPrimary}]}
                    placeholder="e.g. Cooked White Rice, Idli..."
                    placeholderTextColor={textSecondary}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                  />
                  {searchQuery.length > 0 && (
                    <TouchableOpacity onPress={() => setSearchQuery('')}>
                      <Ionicons name="close-circle" size={20} color={textSecondary}/>
                    </TouchableOpacity>
                  )}
                </View>

                {searchQuery.length === 0 && customFoods.length > 0 && (
                  <View style={{marginTop: 5}}>
                    <Text style={[styles.recentHeader, {color: textSecondary}]}>MY CREATED FOODS</Text>
                    {customFoods.slice(0, 5).map(f => (
                      <TouchableOpacity key={f.id} style={[styles.resultItem, {borderColor}]} onPress={() => handleSelectTemplate(f)}>
                        <Text style={[styles.resultName, {color: textPrimary}]}>{f.name}</Text>
                        <Text style={[styles.resultSub, {color: textSecondary}]}>{f.baseQuantity} {f.baseUnit} • {f.baseCalories} kcal</Text>
                      </TouchableOpacity>
                    ))}
                    <View style={[styles.divider, {backgroundColor: borderColor, marginVertical: 15}]} />
                  </View>
                )}

                {searchQuery.length > 0 && results.map(f => (
                  <TouchableOpacity key={f.id} style={[styles.resultItem, {borderColor}]} onPress={() => handleSelectTemplate(f)}>
                    <Text style={[styles.resultName, {color: textPrimary}]}>{f.name}</Text>
                    <Text style={[styles.resultSub, {color: textSecondary}]}>{f.baseQuantity} {f.baseUnit} • {f.baseCalories} kcal</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <LinearGradient colors={isDark ? ['rgba(30, 41, 59, 0.8)', 'rgba(30, 41, 59, 0.8)'] : ['#eff6ff', '#dbeafe']} start={{x:0, y:0}} end={{x:1, y:1}} style={[styles.macroCard, {borderColor: isDark?borderColor:'transparent'}]}>
                <View style={styles.macroHeaderRow}>
                   <TouchableOpacity onPress={() => setSelectedTemplate(null)} style={{marginRight: 15}}>
                     <Ionicons name="arrow-back" size={28} color="#3b82f6"/>
                   </TouchableOpacity>
                   <Text style={[styles.resultsHeader, {color: textPrimary, flexShrink: 1}]} numberOfLines={2}>{selectedTemplate.name}</Text>
                </View>

                <View style={[styles.formulaRow, {backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : '#bfdbfe'}]}>
                  <View style={{flex: 1}}>
                    <Text style={[styles.formulaLabel, {color: isDark ? '#fff' : '#1e3a8a'}]}>ENTER QUANTITY ({logUnit.toUpperCase()}):</Text>
                    {selectedTemplate.gramsPerPiece && selectedTemplate.baseUnit !== 'grams' && (
                      <View style={{flexDirection: 'row', gap: 5, marginTop: 8}}>
                        <TouchableOpacity 
                          onPress={() => setLogUnit(selectedTemplate.baseUnit)}
                          style={[styles.unitSmallBtn, logUnit === selectedTemplate.baseUnit && styles.unitSmallBtnActive]}
                        >
                          <Text style={[styles.unitSmallBtnText, logUnit === selectedTemplate.baseUnit && {color: '#fff'}]}>{selectedTemplate.baseUnit.toUpperCase()}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity 
                          onPress={() => setLogUnit('grams')}
                          style={[styles.unitSmallBtn, logUnit === 'grams' && styles.unitSmallBtnActive]}
                        >
                          <Text style={[styles.unitSmallBtnText, logUnit === 'grams' && {color: '#fff'}]}>GRAMS</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                  <TextInput 
                     style={styles.formulaInput} 
                     keyboardType="numeric" 
                     value={multiplierVal} 
                     onChangeText={setMultiplierVal} 
                     selectTextOnFocus
                  />
                </View>
                <Text style={[styles.mathNote, {color: textSecondary}]}>Base layout operates around a ratio of {selectedTemplate.baseQuantity} {selectedTemplate.baseUnit}. Scaling it up automatically multiplies identical ratio mappings across core macros safely.</Text>

                <View style={styles.macroRow}>
                  <View style={[styles.macroCol, {backgroundColor: inputBg, borderColor}]}>
                    <Text style={[styles.labelDark, {color: textSecondary}]}>KCAL</Text>
                    <Text style={[styles.lockedValue, {color: textPrimary}]}>{Math.round(selectedTemplate.baseCalories * factor)}</Text>
                  </View>
                  <View style={[styles.macroCol, {backgroundColor: inputBg, borderColor}]}>
                    <Text style={[styles.labelDark, {color: textSecondary}]}>PRO (g)</Text>
                    <Text style={[styles.lockedValue, {color: textPrimary}]}>{Math.round(selectedTemplate.baseProtein * factor)}</Text>
                  </View>
                </View>

                <View style={styles.macroRow}>
                  <View style={[styles.macroCol, {backgroundColor: inputBg, borderColor}]}>
                    <Text style={[styles.labelDark, {color: textSecondary}]}>CARB (g)</Text>
                    <Text style={[styles.lockedValue, {color: textPrimary}]}>{Math.round(selectedTemplate.baseCarbs * factor)}</Text>
                  </View>
                  <View style={[styles.macroCol, {backgroundColor: inputBg, borderColor}]}>
                    <Text style={[styles.labelDark, {color: textSecondary}]}>FAT (g)</Text>
                    <Text style={[styles.lockedValue, {color: textPrimary}]}>{Math.round(selectedTemplate.baseFats * factor)}</Text>
                  </View>
                </View>


                <TouchableOpacity onPress={handleLogFood} style={{marginTop: 10}}>
                  <LinearGradient colors={['#0d9488', '#14b8a6']} start={{x:0, y:0}} end={{x:1, y:1}} style={styles.btnSuccess}>
                    <Text style={styles.btnText}>COMMIT TO TIMELINE</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </LinearGradient>
            )}
          </View>
        ) : (
          <View style={[styles.card, {backgroundColor: cardBg, borderColor}]}>
             <View style={styles.inputGroup}>
                <Text style={[styles.labelDark, {color: textSecondary}]}>Template Label</Text>
                <TextInput style={[styles.inputLight, {backgroundColor: inputBg, color: textPrimary, borderColor}]} value={cName} onChangeText={setCName} placeholder="e.g. Optimum Nutrition Whey" placeholderTextColor={textSecondary}/>
             </View>
             
             <View style={styles.macroRow}>
               <View style={styles.inputGroupCol}>
                 <Text style={[styles.labelDark, {color: textSecondary}]}>Base Quantity</Text>
                 <TextInput style={[styles.inputLight, {backgroundColor: inputBg, color: textPrimary, borderColor}]} value={cQty} onChangeText={setCQty} keyboardType="numeric" placeholder="100"/>
               </View>
               <View style={styles.inputGroupCol}>
                 <Text style={[styles.labelDark, {color: textSecondary}]}>Unit Type</Text>
                 <TextInput style={[styles.inputLight, {backgroundColor: inputBg, color: textPrimary, borderColor}]} value={cUnit} onChangeText={setCUnit} placeholder="grams, scoop, piece"/>
               </View>
             </View>

             <View style={styles.macroRow}>
               <View style={styles.inputGroupCol}>
                 <Text style={[styles.labelDark, {color: textSecondary}]}>Kcal</Text>
                 <TextInput style={[styles.inputLight, {backgroundColor: inputBg, color: textPrimary, borderColor}]} value={cKcal} onChangeText={setCKcal} keyboardType="numeric" placeholder="0"/>
               </View>
               <View style={styles.inputGroupCol}>
                 <Text style={[styles.labelDark, {color: textSecondary}]}>Protein (g)</Text>
                 <TextInput style={[styles.inputLight, {backgroundColor: inputBg, color: textPrimary, borderColor}]} value={cPro} onChangeText={setCPro} keyboardType="numeric" placeholder="0"/>
               </View>
             </View>

             <View style={styles.macroRow}>
               <View style={styles.inputGroupCol}>
                 <Text style={[styles.labelDark, {color: textSecondary}]}>Carbs (g)</Text>
                 <TextInput style={[styles.inputLight, {backgroundColor: inputBg, color: textPrimary, borderColor}]} value={cCarb} onChangeText={setCCarb} keyboardType="numeric" placeholder="0"/>
               </View>
               <View style={styles.inputGroupCol}>
                 <Text style={[styles.labelDark, {color: textSecondary}]}>Fats (g)</Text>
                 <TextInput style={[styles.inputLight, {backgroundColor: inputBg, color: textPrimary, borderColor}]} value={cFat} onChangeText={setCFat} keyboardType="numeric" placeholder="0"/>
               </View>
             </View>

            <TouchableOpacity onPress={handleSaveCustom} style={{marginTop: 15}}>
              <LinearGradient colors={['#2563eb', '#3b82f6']} start={{x:0, y:0}} end={{x:1, y:1}} style={styles.btnPrimary}>
                <Text style={styles.btnText}>BIND TEMPLATE IN MEMORY</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}

        <View style={{ height: 60 }}/>
      </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 20 },
  headerBlock: { marginBottom: 20, marginTop: 15 },
  header: { fontSize: 36, fontWeight: '900', letterSpacing: -1 },
  subtext: { fontSize: 15, marginTop: 8, lineHeight: 22, fontWeight: '500' },
  
  tabRow: { flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.1)', borderRadius: 12, padding: 5, marginBottom: 20 },
  tabBtn: { flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: 8 },
  tabBtnActive: { backgroundColor: '#3b82f6', shadowColor: '#2563eb', shadowOffset: {width:0, height:2}, shadowOpacity: 0.3, shadowRadius: 3, elevation: 2 },
  tabText: { fontSize: 12, fontWeight: '800', letterSpacing: 1 },

  card: { borderRadius: 24, padding: 25, shadowColor: '#000', shadowOffset: { width:0, height: 8 }, shadowOpacity: 0.1, shadowRadius: 15, elevation: 4, borderWidth: 1 },
  
  searchContainer: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 16, paddingHorizontal: 15, marginBottom: 15 },
  searchInput: { flex: 1, paddingVertical: 18, fontSize: 16, fontWeight: '600' },
  
  resultItem: { borderBottomWidth: 1, paddingVertical: 15, paddingHorizontal: 5 },
  resultName: { fontSize: 17, fontWeight: '800', marginBottom: 4 },
  resultSub: { fontSize: 13, fontWeight: '600' },

  inputGroup: { marginBottom: 20 },
  inputGroupCol: { flex: 1, marginBottom: 20 },
  labelDark: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', marginBottom: 6, letterSpacing: 1 },
  inputLight: { borderWidth: 1, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 16, fontSize: 16, fontWeight: '700' },

  btnPrimary: { paddingVertical: 18, borderRadius: 16, alignItems: 'center', shadowColor: '#3b82f6', shadowOffset:{width:0, height:6}, shadowOpacity: 0.3, shadowRadius: 12, elevation: 5 },
  btnSuccess: { paddingVertical: 18, borderRadius: 16, alignItems: 'center', shadowColor: '#0d9488', shadowOffset:{width:0, height:6}, shadowOpacity: 0.3, shadowRadius: 12, elevation: 5 },
  btnText: { color: '#fff', fontWeight: '900', fontSize: 15, letterSpacing: 1.5 },
  
  macroCard: { borderRadius: 24, padding: 25, shadowColor: '#000', shadowOffset: { width:0, height: 10 }, shadowOpacity: 0.1, shadowRadius: 20, elevation: 6, borderWidth: 1 },
  macroHeaderRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 25 },
  resultsHeader: { fontSize: 24, fontWeight: '900', letterSpacing: -0.5 },
  
  formulaRow: { flexDirection: 'row', alignItems: 'center', padding: 15, borderRadius: 16, marginBottom: 5 },
  formulaLabel: { flex: 1, fontSize: 13, fontWeight: '900', letterSpacing: 0.5 },
  formulaInput: { backgroundColor: '#fff', borderRadius: 12, paddingVertical: 8, paddingHorizontal: 15, fontSize: 22, fontWeight: '900', color: '#1e293b', width: 100, textAlign: 'center' },
  mathNote: { fontSize: 12, fontStyle: 'italic', marginBottom: 25, paddingHorizontal: 5, marginTop: 2, lineHeight: 18 },
  recentHeader: { fontSize: 11, fontWeight: '900', letterSpacing: 1, marginBottom: 10, marginTop: 5 },
  divider: { height: 1, width: '100%' },
  unitSmallBtn: { paddingVertical: 4, paddingHorizontal: 8, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.2)', borderWidth: 1, borderColor: 'rgba(0,0,0,0.1)' },
  unitSmallBtnActive: { backgroundColor: '#3b82f6', borderColor: '#2563eb' },
  unitSmallBtnText: { fontSize: 9, fontWeight: '900', color: '#64748b' },
  macroRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 15, marginBottom: 15 },
  macroCol: { flex: 1, padding: 15, borderRadius: 16, borderWidth: 1, alignItems: 'center' },
  lockedValue: { fontSize: 24, fontWeight: '900' }
});
