import { Gender, ActivityLevel, GoalType, UserProfile } from '../types';

/** Macro split presets (kcal-percentage targets). `auto` uses the
 *  per-kg formula in `calculateProfileTargets`. */
export const MACRO_PRESETS: Record<'balanced' | 'keto' | 'highProtein' | 'mediterranean', { protein: number; carbs: number; fats: number }> = {
  balanced:      { protein: 30, carbs: 40, fats: 30 },
  keto:          { protein: 25, carbs: 5,  fats: 70 },
  highProtein:   { protein: 40, carbs: 40, fats: 20 },
  mediterranean: { protein: 20, carbs: 50, fats: 30 },
};

/** Convert macro percentages + kcal target into grams (4/4/9 kcal/g). */
export function macrosFromPercents(targetKcal: number, pct: { protein: number; carbs: number; fats: number }) {
  return {
    protein: Math.round((targetKcal * (pct.protein / 100)) / 4),
    carbs:   Math.round((targetKcal * (pct.carbs   / 100)) / 4),
    fats:    Math.round((targetKcal * (pct.fats    / 100)) / 9),
  };
}

const ActivityMultipliers: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

const GoalOffsets: Record<GoalType, number> = {
  cutting: -500, // deficit
  maintenance: 0,
  bulking: 500, // surplus
};

export const calculateProfileTargets = (
  weight: number,
  height: number,
  age: number,
  gender: Gender,
  activityLevel: ActivityLevel,
  goal: GoalType
): Partial<UserProfile> => {
  // Mifflin-St Jeor Equation
  let bmr = 10 * weight + 6.25 * height - 5 * age;
  if (gender === 'male') {
    bmr += 5;
  } else {
    bmr -= 161;
  }

  const tdee = Math.round(bmr * ActivityMultipliers[activityLevel]);
  const targetCalories = tdee + GoalOffsets[goal];

  // Standard Macros calculation based on body weight
  // Protein: ~2.2g per kg 
  const protein = Math.round(weight * 2.2);
  const proteinCalories = protein * 4;

  // Fats: ~0.8g per kg
  const fats = Math.round(weight * 0.8);
  const fatsCalories = fats * 9;

  // Remaining for Carbs
  const carbsCalories = Math.max(0, targetCalories - (proteinCalories + fatsCalories));
  const carbs = Math.round(carbsCalories / 4);

  return {
    targetCalories,
    macroSplit: {
      protein,
      carbs,
      fats,
    },
  };
};
