export type GoalType = 'bulking' | 'cutting' | 'maintenance';
export type Gender = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';

export interface UserProfile {
  name: string;
  weight: number; // in kg
  height: number; // in cm
  age: number;
  gender: Gender;
  activityLevel: ActivityLevel;
  goal: GoalType;
  targetCalories: number;
  macroSplit: {
    protein: number; // in grams
    carbs: number; // in grams
    fats: number; // in grams
  };
  waterGoal?: number; // target glasses
  /** Optional weight goal (kg) used by the Profile weight chart's target line. */
  targetWeight?: number;
  /** Optional ISO date string (YYYY-MM-DD) — when paired with `targetWeight`,
   *  drives the "smart" daily-calorie calculation on Profile. */
  targetDate?: string;
  /** True only when the user explicitly typed a calorie target into the
   *  override field on Profile. Cleared whenever target weight or target
   *  date changes so the smart auto-calc takes priority again. */
  manualKcalOverride?: boolean;
}

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface FoodItem {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  quantity: number; // in grams or servings
  quantityUnit: string;
  mealType?: MealType; // Optional — older logs may not have it.
  loggedAt?: string;   // ISO timestamp; older logs may not have it.
}

export interface DailyLog {
  date: string; // YYYY-MM-DD format
  foods: FoodItem[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFats: number;
  waterIntake?: number; // in glasses (e.g. 250ml)
}

export interface CustomFoodTemplate {
  id: string;
  name: string;
  baseQuantity: number; // The reference quantity
  baseUnit: string; // "grams", "piece", "ml", "nos"
  baseCalories: number;
  baseProtein: number;
  baseCarbs: number;
  baseFats: number;
  gramsPerPiece?: number; // Optional weight in grams for 1 "piece"
}

/**
 * One body-weight measurement. Stored locally and mirrored to Firestore at
 * /users/{uid}/weights/{YYYY-MM-DD}. One entry per day; logging again
 * overwrites today's value.
 */
export interface WeightEntry {
  date: string;     // YYYY-MM-DD
  weight: number;   // kg
  loggedAt: string; // ISO timestamp
}
