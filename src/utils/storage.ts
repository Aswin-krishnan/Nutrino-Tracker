import AsyncStorage from '@react-native-async-storage/async-storage';
import { UserProfile, DailyLog, FoodItem, CustomFoodTemplate, WeightEntry, MealTemplate } from '../types';
import { db, auth } from '../config/firebase';
import { doc, setDoc, getDoc, collection, getDocs, deleteDoc } from 'firebase/firestore';
import { getLocalDateString, getRecentDateStrings } from './date';

const PROFILE_KEY = '@nutrino_profile';
const LOGS_KEY = '@nutrino_logs_'; // appended with date string YYYY-MM-DD
const AUTH_KEY = '@nutrino_auth';
const CUSTOM_FOODS_KEY = '@nutrino_custom_foods';
const SETTINGS_KEY = '@nutrino_settings';
const SYNC_STATUS_KEY = '@nutrino_sync_status';
const RECENTS_KEY = '@nutrino_recents';   // last N template ids logged
const RECENTS_MAX = 10;
const WEIGHTS_KEY = '@nutrino_weights';   // sorted-by-date weight history
const MILESTONE_KEY = '@nutrino_streak_milestone'; // highest streak the user has been celebrated for
const MEAL_TEMPLATES_KEY = '@nutrino_meal_templates';
const WELCOME_DISMISSED_KEY = '@nutrino_welcome_dismissed';

/**
 * Pending-sync queue. Tracks writes that completed locally but haven't been
 * confirmed-synced to Firestore yet. Flushed on app launch + after sign-in
 * so a transient network blip / Firestore rules issue / app-killed-mid-write
 * never leaves data stranded only on the device.
 *
 * Format: a single AsyncStorage doc with sets of identifiers.
 *   { profile: boolean, logs: string[], weights: string[], customFoods: string[] }
 */
const PENDING_SYNC_KEY = '@nutrino_pending_sync';

interface PendingSync {
  profile?: boolean;
  logs?: string[];        // dates YYYY-MM-DD
  weights?: string[];     // dates YYYY-MM-DD
  customFoods?: string[]; // template ids
}

const readPending = async (): Promise<PendingSync> => {
  try {
    const v = await AsyncStorage.getItem(PENDING_SYNC_KEY);
    return v ? JSON.parse(v) : {};
  } catch { return {}; }
};

const writePending = async (p: PendingSync): Promise<void> => {
  try { await AsyncStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(p)); } catch {}
};

const markPending = async (kind: 'profile' | 'logs' | 'weights' | 'customFoods', id?: string) => {
  const p = await readPending();
  if (kind === 'profile') {
    p.profile = true;
  } else {
    if (!id) return;
    const arr = p[kind] || [];
    if (!arr.includes(id)) arr.push(id);
    p[kind] = arr;
  }
  await writePending(p);
};

const clearPending = async (kind: 'profile' | 'logs' | 'weights' | 'customFoods', id?: string) => {
  const p = await readPending();
  if (kind === 'profile') {
    delete p.profile;
  } else {
    if (!id) return;
    const arr = p[kind] || [];
    p[kind] = arr.filter(x => x !== id);
    if (p[kind]!.length === 0) delete p[kind];
  }
  await writePending(p);
};

/**
 * Retry every pending Firestore write. Safe to call repeatedly.
 * Returns the count of successful + failed re-pushes for diagnostics.
 *
 * Call this:
 *  - on app launch (after auth state resolves)
 *  - on sign-in
 *  - on the dashboard "force sync" action
 */
export const flushPendingSync = async (): Promise<{ ok: number; failed: number; skipped: 'no-auth' | null }> => {
  if (!auth.currentUser) return { ok: 0, failed: 0, skipped: 'no-auth' };
  const uid = auth.currentUser.uid;
  const pending = await readPending();
  let ok = 0;
  let failed = 0;

  // Profile
  if (pending.profile) {
    try {
      const v = await AsyncStorage.getItem(PROFILE_KEY);
      if (v) {
        await setDoc(doc(db, 'users', uid, 'data', 'profile'), JSON.parse(v), { merge: true });
        await clearPending('profile');
        ok++;
      } else {
        await clearPending('profile'); // nothing to push
      }
    } catch (e) { console.warn('flushPendingSync profile failed', e); failed++; }
  }

  // Daily logs
  for (const date of [...(pending.logs || [])]) {
    try {
      const v = await AsyncStorage.getItem(`${LOGS_KEY}${date}`);
      if (v) {
        await setDoc(doc(db, 'users', uid, 'logs', date), JSON.parse(v), { merge: true });
      }
      await clearPending('logs', date);
      ok++;
    } catch (e) { console.warn('flushPendingSync log failed', date, e); failed++; }
  }

  // Weights
  for (const date of [...(pending.weights || [])]) {
    try {
      const v = await AsyncStorage.getItem(WEIGHTS_KEY);
      if (v) {
        const list = JSON.parse(v) as WeightEntry[];
        const entry = list.find(e => e.date === date);
        if (entry) {
          await setDoc(doc(db, 'users', uid, 'weights', date), entry, { merge: true });
        }
      }
      await clearPending('weights', date);
      ok++;
    } catch (e) { console.warn('flushPendingSync weight failed', date, e); failed++; }
  }

  // Custom foods
  for (const id of [...(pending.customFoods || [])]) {
    try {
      const v = await AsyncStorage.getItem(CUSTOM_FOODS_KEY);
      if (v) {
        const list = JSON.parse(v) as CustomFoodTemplate[];
        const tpl = list.find(t => t.id === id);
        if (tpl) {
          await setDoc(doc(db, 'users', uid, 'custom_foods', id), tpl, { merge: true });
        }
      }
      await clearPending('customFoods', id);
      ok++;
    } catch (e) { console.warn('flushPendingSync custom food failed', id, e); failed++; }
  }

  if (failed === 0 && ok > 0) await recordSyncSuccess();
  return { ok, failed, skipped: null };
};

/** How many local writes are waiting to be re-pushed to the cloud. */
export const getPendingSyncCount = async (): Promise<number> => {
  const p = await readPending();
  return (p.profile ? 1 : 0) + (p.logs?.length || 0) + (p.weights?.length || 0) + (p.customFoods?.length || 0);
};

// ───────────────── Bundled multiGet loaders ─────────────────
// AsyncStorage's `multiGet` batches all reads into a single bridge call.
// For initial-mount paths that need 5+ values (dashboard, add-food), this
// shaves real time vs Promise.all of getItem (each of which is its own
// bridge crossing). The bundles read LOCAL only — Firestore fallback for
// missing data is handled by the individual helpers when needed.

const safeParseJSON = <T>(v: string | null | undefined, fallback: T): T => {
  if (!v) return fallback;
  try { return JSON.parse(v) as T; } catch { return fallback; }
};

export interface DashboardBundle {
  profile: UserProfile | null;
  authEmail: string | null;
  syncStatus: SyncStatus;
  todayLog: DailyLog | null;
}

/** Fetch dashboard's initial-mount data in one native bridge call. */
export const loadDashboardLocalBundle = async (todayDate: string): Promise<DashboardBundle> => {
  try {
    const todayLogKey = `${LOGS_KEY}${todayDate}`;
    const result = await AsyncStorage.multiGet([
      PROFILE_KEY, AUTH_KEY, SYNC_STATUS_KEY, todayLogKey,
    ]);
    const map = new Map(result);
    return {
      profile:    safeParseJSON<UserProfile | null>(map.get(PROFILE_KEY)     ?? null, null),
      authEmail:  map.get(AUTH_KEY) ?? null,
      syncStatus: safeParseJSON<SyncStatus>(map.get(SYNC_STATUS_KEY)         ?? null, { ok: true }),
      todayLog:   safeParseJSON<DailyLog | null>(map.get(todayLogKey)        ?? null, null),
    };
  } catch (e) {
    console.warn('loadDashboardLocalBundle failed', e);
    return { profile: null, authEmail: null, syncStatus: { ok: true }, todayLog: null };
  }
};

export interface AddFoodBundle {
  customFoods: CustomFoodTemplate[];
  recentIds: string[];
  mealTemplates: MealTemplate[];
  favorites: string[];
  quantityMemory: Record<string, number>;
}

/** Fetch Add Food's initial data in one native bridge call. */
export const loadAddFoodLocalBundle = async (): Promise<AddFoodBundle> => {
  try {
    const result = await AsyncStorage.multiGet([
      CUSTOM_FOODS_KEY, RECENTS_KEY, MEAL_TEMPLATES_KEY, FAVORITES_KEY, QUANTITY_MEMORY_KEY,
    ]);
    const map = new Map(result);
    return {
      customFoods:    safeParseJSON<CustomFoodTemplate[]>(map.get(CUSTOM_FOODS_KEY)   ?? null, []),
      recentIds:      safeParseJSON<string[]>(map.get(RECENTS_KEY)                   ?? null, []),
      mealTemplates:  safeParseJSON<MealTemplate[]>(map.get(MEAL_TEMPLATES_KEY)      ?? null, []),
      favorites:      safeParseJSON<string[]>(map.get(FAVORITES_KEY)                 ?? null, []),
      quantityMemory: safeParseJSON<Record<string, number>>(map.get(QUANTITY_MEMORY_KEY) ?? null, {}),
    };
  } catch (e) {
    console.warn('loadAddFoodLocalBundle failed', e);
    return { customFoods: [], recentIds: [], mealTemplates: [], favorites: [], quantityMemory: {} };
  }
};

// ───────────────── Pacing alert dismissal ─────────────────
// The dashboard's pacing alert ("you're behind/ahead of pace") fires at
// most once per day. We persist the dismissal date so re-opening the app
// doesn't keep re-showing the same nudge.

const PACING_DISMISSED_KEY = '@nutrino_pacing_dismissed_date';

export const isPacingAlertDismissedToday = async (today: string): Promise<boolean> => {
  try { return (await AsyncStorage.getItem(PACING_DISMISSED_KEY)) === today; }
  catch { return false; }
};

export const dismissPacingAlertToday = async (today: string): Promise<void> => {
  try { await AsyncStorage.setItem(PACING_DISMISSED_KEY, today); } catch {}
};

// ───────────────── Quantity memory ─────────────────
// Per-food "last logged quantity" so the Add Food detail view defaults to
// what the user actually eats. Stored as { foodId: lastQuantity }.

const QUANTITY_MEMORY_KEY = '@nutrino_quantity_memory';

export const getQuantityMemory = async (): Promise<Record<string, number>> => {
  try {
    const v = await AsyncStorage.getItem(QUANTITY_MEMORY_KEY);
    return v ? JSON.parse(v) : {};
  } catch { return {}; }
};

export const rememberQuantity = async (foodId: string, quantity: number): Promise<void> => {
  try {
    const mem = await getQuantityMemory();
    mem[foodId] = quantity;
    await AsyncStorage.setItem(QUANTITY_MEMORY_KEY, JSON.stringify(mem));
  } catch (e) { console.warn('rememberQuantity failed', e); }
};

// ───────────────── Favorites ─────────────────
// User-curated list of go-to food template IDs. Distinct from recents
// (time-decaying) and meal templates (multi-item). Star a food to keep it
// permanently surfaced at the top of Add Food.

const FAVORITES_KEY = '@nutrino_favorites';

export const getFavorites = async (): Promise<string[]> => {
  try {
    const v = await AsyncStorage.getItem(FAVORITES_KEY);
    return v ? JSON.parse(v) : [];
  } catch { return []; }
};

export const toggleFavorite = async (foodId: string): Promise<boolean> => {
  try {
    const list = await getFavorites();
    const exists = list.includes(foodId);
    const next = exists ? list.filter(id => id !== foodId) : [foodId, ...list];
    await AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
    return !exists; // returns the new state (true = is favorite)
  } catch { return false; }
};

export const isFavorite = async (foodId: string): Promise<boolean> => {
  const list = await getFavorites();
  return list.includes(foodId);
};

/**
 * Sync status surfaced on the dashboard so cloud failures aren't silent.
 * `lastErrorAt` is an ISO timestamp; `lastErrorMessage` is human-readable.
 */
export interface SyncStatus {
  ok: boolean;
  lastErrorAt?: string;
  lastErrorMessage?: string;
}

const recordSyncSuccess = async () => {
  try {
    await AsyncStorage.setItem(SYNC_STATUS_KEY, JSON.stringify({ ok: true } as SyncStatus));
  } catch {}
};

const recordSyncFailure = async (err: any) => {
  try {
    const status: SyncStatus = {
      ok: false,
      lastErrorAt: new Date().toISOString(),
      lastErrorMessage: (err?.message as string) || 'Unknown sync error',
    };
    await AsyncStorage.setItem(SYNC_STATUS_KEY, JSON.stringify(status));
  } catch {}
};

export const getSyncStatus = async (): Promise<SyncStatus> => {
  try {
    const v = await AsyncStorage.getItem(SYNC_STATUS_KEY);
    return v ? (JSON.parse(v) as SyncStatus) : { ok: true };
  } catch {
    return { ok: true };
  }
};

// Auth State
export const saveAuthState = async (email: string): Promise<void> => {
  try {
    await AsyncStorage.setItem(AUTH_KEY, email);
  } catch (e) {
    console.error('Failed to save auth state', e);
  }
};

export const getAuthState = async (): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem(AUTH_KEY);
  } catch (e) {
    console.error('Failed to fetch auth state', e);
    return null;
  }
};

export const clearAuthState = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem(AUTH_KEY);
  } catch (e) {
    console.error('Failed to clear auth state', e);
  }
};

/**
 * Wipe all locally cached Nutrino data. Used when the user explicitly asks
 * for "wipe local data" or when a different account logs in on this device.
 *
 * NOTE: this is destructive. If cloud sync was failing silently, the data
 * here is the only copy. Always call `forceCloudSync` first when you're not
 * sure, and ask the user to confirm.
 */
export const clearAllLocalData = async (): Promise<void> => {
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const nutrinoKeys = allKeys.filter(k => k.startsWith('@nutrino_'));
    if (nutrinoKeys.length > 0) {
      await AsyncStorage.multiRemove(nutrinoKeys);
    }
  } catch (e) {
    console.error('Failed to clear local data', e);
  }
};

/**
 * Push every locally-cached document to Firestore. Surfaces the actual
 * outcome (counts of synced items, any errors) so the user can verify their
 * data is backed up before doing anything risky like signing out.
 *
 * Reads only AsyncStorage — does not pull anything from Firestore.
 */
export const forceCloudSync = async (): Promise<{
  synced: number;
  failed: number;
  signedIn: boolean;
}> => {
  if (!auth.currentUser) {
    return { synced: 0, failed: 0, signedIn: false };
  }
  const uid = auth.currentUser.uid;
  let synced = 0;
  let failed = 0;
  const tryWrite = async (path: { col?: string; doc: string[] }, data: any) => {
    try {
      const ref = doc(db, 'users', uid, ...(path.col ? [path.col, ...path.doc] : path.doc));
      await setDoc(ref, data, { merge: true });
      synced++;
    } catch (e) {
      console.error('forceCloudSync write failed', path, e);
      failed++;
    }
  };
  try {
    // Profile
    const profileV = await AsyncStorage.getItem(PROFILE_KEY);
    if (profileV) {
      await tryWrite({ doc: ['data', 'profile'] }, JSON.parse(profileV));
    }
    // Daily logs (every @nutrino_logs_YYYY-MM-DD)
    const allKeys = await AsyncStorage.getAllKeys();
    const logKeys = allKeys.filter(k => k.startsWith(LOGS_KEY));
    for (const k of logKeys) {
      const v = await AsyncStorage.getItem(k);
      if (!v) continue;
      const date = k.substring(LOGS_KEY.length);
      await tryWrite({ doc: ['logs', date] }, JSON.parse(v));
    }
    // Custom foods
    const customV = await AsyncStorage.getItem(CUSTOM_FOODS_KEY);
    if (customV) {
      const list = JSON.parse(customV) as CustomFoodTemplate[];
      for (const t of list) {
        await tryWrite({ doc: ['custom_foods', t.id] }, t);
      }
    }
    // Weight history (one doc per date)
    const weightsV = await AsyncStorage.getItem(WEIGHTS_KEY);
    if (weightsV) {
      const entries = JSON.parse(weightsV) as WeightEntry[];
      for (const e of entries) {
        await tryWrite({ doc: ['weights', e.date] }, e);
      }
    }
    if (failed === 0) {
      await recordSyncSuccess();
    }
  } catch (e) {
    console.error('forceCloudSync top-level error', e);
  }
  return { synced, failed, signedIn: true };
};

// Profile Data
export const saveProfile = async (profile: UserProfile): Promise<void> => {
  try {
    const jsonValue = JSON.stringify(profile);
    await AsyncStorage.setItem(PROFILE_KEY, jsonValue);

    // Mark as pending sync BEFORE firing the cloud write — that way if the
    // app dies mid-write, we'll retry on next launch. Clear it on success.
    await markPending('profile');

    // Cloud Sync (Non-blocking)
    if (auth.currentUser) {
      setDoc(doc(db, 'users', auth.currentUser.uid, 'data', 'profile'), profile, { merge: true })
        .then(async () => { await clearPending('profile'); await recordSyncSuccess(); })
        .catch(err => { console.error('Cloud Profile Sync failed', err); recordSyncFailure(err); });
    }
  } catch (e) {
    console.error('Failed to save profile', e);
  }
};

export const getProfile = async (): Promise<UserProfile | null> => {
  try {
    // Attempt local load for zero-latency performance
    const jsonValue = await AsyncStorage.getItem(PROFILE_KEY);
    if (jsonValue) return JSON.parse(jsonValue);

    // Fallback to Cloud fetch for cross-device synchronization
    if (auth.currentUser) {
      const snap = await getDoc(doc(db, 'users', auth.currentUser.uid, 'data', 'profile'));
      if (snap.exists()) {
        const cloudProfile = snap.data() as UserProfile;
        await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(cloudProfile));
        return cloudProfile;
      }
    }
    return null;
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

    // Track this date as pending sync so a dropped cloud write doesn't
    // silently leave today's data only on the device.
    await markPending('logs', date);

    // Cloud Sync (Non-blocking)
    if (auth.currentUser) {
      setDoc(doc(db, 'users', auth.currentUser.uid, 'logs', date), log, { merge: true })
        .then(async () => { await clearPending('logs', date); await recordSyncSuccess(); })
        .catch(err => { console.error('Cloud Log Sync failed', err); recordSyncFailure(err); });
    }
  } catch (e) {
    console.error('Failed to save daily log', e);
  }
};

export const getDailyLog = async (date: string): Promise<DailyLog | null> => {
  try {
    const jsonValue = await AsyncStorage.getItem(`${LOGS_KEY}${date}`);
    if (jsonValue) return JSON.parse(jsonValue);

    if (auth.currentUser) {
      const snap = await getDoc(doc(db, 'users', auth.currentUser.uid, 'logs', date));
      if (snap.exists()) {
        const cloudLog = snap.data() as DailyLog;
        await AsyncStorage.setItem(`${LOGS_KEY}${date}`, JSON.stringify(cloudLog));
        return cloudLog;
      }
    }
    return null;
  } catch (e) {
    console.error('Failed to fetch daily log', e);
    return null;
  }
};

/**
 * Snapshot the user's CURRENT calorie target onto this log if it doesn't
 * already have one. This is the key piece that makes streaks robust against
 * future target changes — once a day is logged, the target it was judged
 * against is locked in, so raising your goal next month doesn't retroactively
 * break old streak days. Pure-local — doesn't hit the cloud, doesn't fail.
 */
const stampTargetOnLog = async (log: DailyLog): Promise<DailyLog> => {
  if (log.targetCalories && log.targetCalories > 0) return log;
  try {
    const v = await AsyncStorage.getItem(PROFILE_KEY);
    if (!v) return log;
    const profile = JSON.parse(v) as UserProfile;
    if (profile.targetCalories && profile.targetCalories > 0) {
      log.targetCalories = profile.targetCalories;
    }
  } catch {}
  return log;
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

  log = await stampTargetOnLog(log);
  await saveDailyLog(date, log);
};

export const addWaterToLog = async (date: string, amount: number = 1): Promise<void> => {
  let log = await getDailyLog(date);
  if (!log) {
    log = {
      date,
      foods: [],
      totalCalories: 0,
      totalProtein: 0,
      totalCarbs: 0,
      totalFats: 0,
      waterIntake: 0,
    };
  }

  try {
    log.waterIntake = Math.max(0, (log.waterIntake || 0) + amount);
    log = await stampTargetOnLog(log);
    await saveDailyLog(date, log);
  } catch (e: any) {
    console.error('CRITICAL: addWaterToLog failed', e);
    throw e;
  }
};

export const updateFoodInLog = async (date: string, updatedFood: FoodItem): Promise<void> => {
  let log = await getDailyLog(date);
  if (!log) return;
  const index = log.foods.findIndex(f => f.id === updatedFood.id);
  if (index !== -1) {
    log.foods[index] = updatedFood;
    log.totalCalories = log.foods.reduce((acc, f) => acc + f.calories, 0);
    log.totalProtein = log.foods.reduce((acc, f) => acc + f.protein, 0);
    log.totalCarbs = log.foods.reduce((acc, f) => acc + f.carbs, 0);
    log.totalFats = log.foods.reduce((acc, f) => acc + f.fats, 0);
    log = await stampTargetOnLog(log);
    await saveDailyLog(date, log);
  }
};

export const removeFoodFromLog = async (date: string, foodId: string): Promise<void> => {
  let log = await getDailyLog(date);
  if (!log) return;
  log.foods = log.foods.filter(f => f.id !== foodId);
  log.totalCalories = log.foods.reduce((acc, f) => acc + f.calories, 0);
  log.totalProtein = log.foods.reduce((acc, f) => acc + f.protein, 0);
  log.totalCarbs = log.foods.reduce((acc, f) => acc + f.carbs, 0);
  log.totalFats = log.foods.reduce((acc, f) => acc + f.fats, 0);
  log = await stampTargetOnLog(log);
  await saveDailyLog(date, log);
};

export const removeMultipleFoodsFromLog = async (date: string, foodIds: string[]): Promise<void> => {
  let log = await getDailyLog(date);
  if (!log) return;

  log.foods = log.foods.filter(f => !foodIds.includes(f.id));
  log.totalCalories = log.foods.reduce((acc, f) => acc + f.calories, 0);
  log.totalProtein = log.foods.reduce((acc, f) => acc + f.protein, 0);
  log.totalCarbs = log.foods.reduce((acc, f) => acc + f.carbs, 0);
  log.totalFats = log.foods.reduce((acc, f) => acc + f.fats, 0);

  log = await stampTargetOnLog(log);
  await saveDailyLog(date, log);
};

// Settings
export const saveSettings = async (settings: any): Promise<void> => {
  try {
    const jsonValue = JSON.stringify(settings);
    await AsyncStorage.setItem(SETTINGS_KEY, jsonValue);
  } catch (e) {
    console.error('Failed to save settings', e);
  }
};

export const getSettings = async (): Promise<any> => {
  try {
    const jsonValue = await AsyncStorage.getItem(SETTINGS_KEY);
    return jsonValue ? JSON.parse(jsonValue) : {};
  } catch (e) {
    console.error('Failed to fetch settings', e);
    return {};
  }
};

// Custom Foods
export const getCustomFoodTemplates = async (): Promise<CustomFoodTemplate[]> => {
  try {
    const jsonValue = await AsyncStorage.getItem(CUSTOM_FOODS_KEY);
    if (jsonValue) return JSON.parse(jsonValue);

    if (auth.currentUser) {
      const snap = await getDocs(collection(db, 'users', auth.currentUser.uid, 'custom_foods'));
      if (!snap.empty) {
        const cloudFoods = snap.docs.map(doc => doc.data() as CustomFoodTemplate);
        await AsyncStorage.setItem(CUSTOM_FOODS_KEY, JSON.stringify(cloudFoods));
        return cloudFoods;
      }
    }
    return [];
  } catch (e) {
    console.error('Failed to fetch custom foods', e);
    return [];
  }
};

export const saveCustomFoodTemplate = async (template: CustomFoodTemplate): Promise<void> => {
  try {
    const currentList = await getCustomFoodTemplates();
    const existingIndex = currentList.findIndex(f => f.id === template.id);
    
    if (existingIndex >= 0) {
      currentList[existingIndex] = template;
    } else {
      currentList.push(template);
    }
    
    await AsyncStorage.setItem(CUSTOM_FOODS_KEY, JSON.stringify(currentList));

    await markPending('customFoods', template.id);

    if (auth.currentUser) {
      setDoc(doc(db, 'users', auth.currentUser.uid, 'custom_foods', template.id), template, { merge: true })
        .then(async () => { await clearPending('customFoods', template.id); await recordSyncSuccess(); })
        .catch(err => { console.error('Cloud Template Sync failed', err); recordSyncFailure(err); });
    }
  } catch (e) {
    console.error('Failed to save custom food template', e);
  }
};

// Recents: track the last N CustomFoodTemplate IDs the user logged so the
// Add Food screen can offer one-tap re-logging without searching.
export const getRecentTemplateIds = async (): Promise<string[]> => {
  try {
    const v = await AsyncStorage.getItem(RECENTS_KEY);
    return v ? (JSON.parse(v) as string[]) : [];
  } catch {
    return [];
  }
};

export const pushRecentTemplateId = async (templateId: string): Promise<void> => {
  try {
    const current = await getRecentTemplateIds();
    const next = [templateId, ...current.filter(id => id !== templateId)].slice(0, RECENTS_MAX);
    await AsyncStorage.setItem(RECENTS_KEY, JSON.stringify(next));
  } catch (e) {
    console.error('Failed to push recent template id', e);
  }
};

export const clearRecentTemplateIds = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem(RECENTS_KEY);
  } catch (e) {
    console.error('Failed to clear recent template ids', e);
  }
};

export const deleteCustomFoodTemplate = async (templateId: string): Promise<void> => {
  try {
    const currentList = await getCustomFoodTemplates();
    const updatedist = currentList.filter(f => f.id !== templateId);
    await AsyncStorage.setItem(CUSTOM_FOODS_KEY, JSON.stringify(updatedist));

    if (auth.currentUser) {
      await deleteDoc(doc(db, 'users', auth.currentUser.uid, 'custom_foods', templateId));
    }
  } catch (e) {
    console.error('Failed to delete custom food template', e);
  }
};

// ────────────────────────── Weight history ──────────────────────────
// Stored as a sorted-by-date array. One entry per day; logging again
// overwrites the same date's value. Mirrored to Firestore at
// /users/{uid}/weights/{YYYY-MM-DD} so it follows the same per-user rules.

/**
 * Read weight history.
 *
 * @param opts.localOnly  Skip the Firestore fallback. Used on pull-to-refresh
 *                        so a cold cache + slow network don't stall the
 *                        refresh spinner. Cold start (no `localOnly`) still
 *                        falls back to Firestore once and caches the result.
 */
export const getWeightHistory = async (opts?: { localOnly?: boolean }): Promise<WeightEntry[]> => {
  try {
    const v = await AsyncStorage.getItem(WEIGHTS_KEY);
    if (v) return JSON.parse(v) as WeightEntry[];

    if (!opts?.localOnly && auth.currentUser) {
      const snap = await getDocs(collection(db, 'users', auth.currentUser.uid, 'weights'));
      if (!snap.empty) {
        const entries = snap.docs
          .map(d => d.data() as WeightEntry)
          .sort((a, b) => a.date.localeCompare(b.date));
        await AsyncStorage.setItem(WEIGHTS_KEY, JSON.stringify(entries));
        return entries;
      }
    }
    return [];
  } catch (e) {
    console.error('Failed to fetch weight history', e);
    return [];
  }
};

export const saveWeightEntry = async (weight: number, date: string = getLocalDateString()): Promise<void> => {
  try {
    const entry: WeightEntry = { date, weight, loggedAt: new Date().toISOString() };
    const current = await getWeightHistory();
    const idx = current.findIndex(e => e.date === date);
    if (idx >= 0) current[idx] = entry; else current.push(entry);
    current.sort((a, b) => a.date.localeCompare(b.date));
    await AsyncStorage.setItem(WEIGHTS_KEY, JSON.stringify(current));

    await markPending('weights', date);

    if (auth.currentUser) {
      setDoc(doc(db, 'users', auth.currentUser.uid, 'weights', date), entry, { merge: true })
        .then(async () => { await clearPending('weights', date); await recordSyncSuccess(); })
        .catch(err => { console.error('Cloud Weight Sync failed', err); recordSyncFailure(err); });
    }
  } catch (e) {
    console.error('Failed to save weight entry', e);
  }
};

// ────────────────────────── Streaks ──────────────────────────
// A "streak day" = the user logged something AND landed within ±15% of
// their kcal target. We compute by walking backward from today, stopping
// at the first day that breaks the rule.
//
// IMPORTANT: this is read on every pull-to-refresh, so it MUST stay fast.
// Earlier versions called `getDailyLog` (which falls back to Firestore on
// cache miss), turning the streak walk into N round-trips and blocking the
// pull-to-refresh spinner for several seconds. The fast path below reads
// AsyncStorage directly and limits the window to 60 days.

// ────────────────────────── Streak milestones ──────────────────────────
// Track the highest streak the user has been celebrated for, so we only
// show the 7d / 30d / 100d milestone card once each.

export const getLastSeenStreakMilestone = async (): Promise<number> => {
  try {
    const v = await AsyncStorage.getItem(MILESTONE_KEY);
    return v ? parseInt(v) : 0;
  } catch { return 0; }
};

export const setLastSeenStreakMilestone = async (n: number): Promise<void> => {
  try {
    await AsyncStorage.setItem(MILESTONE_KEY, n.toString());
  } catch {}
};

/**
 * Walk backwards from today and count consecutive days the user landed
 * within ±15% of their kcal goal.
 *
 * Each day is judged against the goal that was ACTIVE THAT DAY
 * (`log.targetCalories` snapshotted at log time) — NOT the user's current
 * goal. This is critical: if a user bulks from 2200 → 2800 kcal mid-month,
 * their previous on-target days (2200 ± 15%) shouldn't suddenly fall out
 * of band against the new 2800 target. The streak is a record of past
 * adherence; changing today's goal can't rewrite history.
 *
 * Legacy logs (saved before this snapshot landed) fall back to the current
 * target — same behaviour as before, no false invalidations.
 */
export const computeKcalStreak = async (currentTargetCalories: number): Promise<number> => {
  if (!currentTargetCalories || currentTargetCalories <= 0) return 0;
  const dates = getRecentDateStrings(60).reverse(); // newest -> oldest
  let streak = 0;
  for (const d of dates) {
    try {
      const v = await AsyncStorage.getItem(`${LOGS_KEY}${d}`);
      if (!v) break;
      const log = JSON.parse(v) as DailyLog;

      // Cheat days preserve the streak even if calories are out of range,
      // as long as the user logged something.
      if (log?.cheatDay && log.foods.length > 0) { streak++; continue; }

      // Use the day's snapshotted target if available, else fall back to
      // the current target (handles legacy logs from before snapshotting
      // was added).
      const targetForThisDay = log?.targetCalories && log.targetCalories > 0
        ? log.targetCalories
        : currentTargetCalories;
      const lo = targetForThisDay * 0.85;
      const hi = targetForThisDay * 1.15;

      const kcal = log?.totalCalories ?? 0;
      if (kcal >= lo && kcal <= hi) streak++;
      else break;
    } catch {
      break;
    }
  }
  return streak;
};

/**
 * Toggle (or set) the cheat-day flag on a daily log.
 * Cheat days don't break the kcal streak.
 */
export const setCheatDay = async (date: string, value: boolean): Promise<void> => {
  let log = await getDailyLog(date);
  if (!log) {
    log = {
      date, foods: [], totalCalories: 0, totalProtein: 0, totalCarbs: 0, totalFats: 0, waterIntake: 0,
    };
  }
  log.cheatDay = value;
  log = await stampTargetOnLog(log);
  await saveDailyLog(date, log);
};

// ────────────────────────── Welcome card ──────────────────────────
// First-time-user welcome card on the dashboard. Shown until the user
// either dismisses it or logs their first meal.

export const isWelcomeCardDismissed = async (): Promise<boolean> => {
  try { return (await AsyncStorage.getItem(WELCOME_DISMISSED_KEY)) === '1'; }
  catch { return false; }
};

export const dismissWelcomeCard = async (): Promise<void> => {
  try { await AsyncStorage.setItem(WELCOME_DISMISSED_KEY, '1'); } catch {}
};

// ────────────────────────── Meal templates ──────────────────────────

export const getMealTemplates = async (): Promise<MealTemplate[]> => {
  try {
    const v = await AsyncStorage.getItem(MEAL_TEMPLATES_KEY);
    return v ? JSON.parse(v) : [];
  } catch {
    return [];
  }
};

export const saveMealTemplate = async (tpl: MealTemplate): Promise<void> => {
  try {
    const list = await getMealTemplates();
    const idx = list.findIndex(t => t.id === tpl.id);
    if (idx >= 0) list[idx] = tpl; else list.unshift(tpl);
    await AsyncStorage.setItem(MEAL_TEMPLATES_KEY, JSON.stringify(list));
  } catch (e) {
    console.error('Failed to save meal template', e);
  }
};

export const deleteMealTemplate = async (id: string): Promise<void> => {
  try {
    const list = await getMealTemplates();
    await AsyncStorage.setItem(MEAL_TEMPLATES_KEY, JSON.stringify(list.filter(t => t.id !== id)));
  } catch (e) {
    console.error('Failed to delete meal template', e);
  }
};
