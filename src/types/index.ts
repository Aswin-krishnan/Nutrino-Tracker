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
  /** Volume of one water glass in ml (default 250). */
  glassSizeMl?: number;
  /** Active macro split preset. `auto` keeps the per-kg formula. */
  macroPreset?: 'auto' | 'balanced' | 'keto' | 'highProtein' | 'mediterranean' | 'custom';
  /** When `macroPreset === 'custom'`, the user-entered split percentages.
   *  Must sum to ~100. */
  customMacroSplitPct?: { protein: number; carbs: number; fats: number };
  /** Anchor weight at the start of the current goal phase (kg). Used by
   *  Profile's goal-progress card to show "X% of the way from start to
   *  target." Captured the first time the user sets a target weight, and
   *  re-anchored when they explicitly start a new goal phase. */
  startWeight?: number;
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
  /** When true, this day still counts as a streak day even if calories
   *  fall outside ±15% of target. Lets users take a planned cheat day
   *  without losing their hard-earned streak. */
  cheatDay?: boolean;
  /** The user's calorie target AT THE TIME OF LOGGING. Snapshotted on
   *  every save so the streak math judges each day against the goal that
   *  was active that day, not whatever the current target is. Without
   *  this, raising your target retroactively breaks past streak days
   *  (because old totals fall outside the new ±15% band). */
  targetCalories?: number;
}

/**
 * A saved combination of foods the user can re-log with one tap.
 * Examples: "My usual breakfast", "Post-workout shake", "Restaurant lunch".
 */
export interface MealTemplate {
  id: string;
  name: string;
  /** The food entries that get cloned into the day's log when this
   *  template is re-logged. Each carries its own macros + quantity. */
  items: Omit<FoodItem, 'id' | 'mealType' | 'loggedAt'>[];
  /** ISO timestamp of last creation/edit. */
  updatedAt: string;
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
