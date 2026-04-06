import AsyncStorage from '@react-native-async-storage/async-storage';
import { UserProfile, DailyLog, FoodItem } from '../types';

const PROFILE_KEY = '@nutrino_profile';
const LOGS_KEY = '@nutrino_logs_'; // appended with date string YYYY-MM-DD

// Profile Data
export const saveProfile = async (profile: UserProfile): Promise<void> => {
  try {
    const jsonValue = JSON.stringify(profile);
    await AsyncStorage.setItem(PROFILE_KEY, jsonValue);
  } catch (e) {
    console.error('Failed to save profile', e);
  }
};

export const getProfile = async (): Promise<UserProfile | null> => {
  try {
    const jsonValue = await AsyncStorage.getItem(PROFILE_KEY);
    return jsonValue != null ? JSON.parse(jsonValue) : null;
  } catch (e) {
    console.error('Failed to fetch profile', e);
    return null;
  }
};

// Daily Logs
export const saveDailyLog = async (date: string, log: DailyLog): Promise<void> => {
  try {
    const jsonValue = JSON.stringify(log);
    await AsyncStorage.setItem(`${LOGS_KEY}${date}`, jsonValue);
  } catch (e) {
    console.error('Failed to save daily log', e);
  }
};

export const getDailyLog = async (date: string): Promise<DailyLog | null> => {
  try {
    const jsonValue = await AsyncStorage.getItem(`${LOGS_KEY}${date}`);
    return jsonValue != null ? JSON.parse(jsonValue) : null;
  } catch (e) {
    console.error('Failed to fetch daily log', e);
    return null;
  }
};

export const addFoodToLog = async (date: string, food: FoodItem): Promise<void> => {
  let log = await getDailyLog(date);
  if (!log) {
    log = {
      date,
      foods: [],
      totalCalories: 0,
      totalProtein: 0,
      totalCarbs: 0,
      totalFats: 0,
    };
  }

  log.foods.push(food);
  log.totalCalories += food.calories;
  log.totalProtein += food.protein;
  log.totalCarbs += food.carbs;
  log.totalFats += food.fats;

  await saveDailyLog(date, log);
};
