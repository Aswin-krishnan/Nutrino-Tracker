import { Gender, ActivityLevel, GoalType, UserProfile } from '../types';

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
