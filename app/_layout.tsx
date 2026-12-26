import React, { useEffect, useState, useRef } from 'react';
import { View, Animated, Easing, StyleSheet, Platform } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { getAuthState, getProfile, flushPendingSync } from '../src/utils/storage';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../src/config/firebase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemeProvider, usePalette } from '../src/context/ThemeContext';
import { DateProvider } from '../src/context/DateContext';
import * as SplashScreen from 'expo-splash-screen';
import * as Updates from 'expo-updates';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NutrinoAlertHost } from '../src/components/NutrinoAlert';
import { PremiumSplash } from '../src/components/PremiumSplash';
import { ErrorBoundary } from '../src/components/ErrorBoundary';

// Prevent native splash from hiding abruptly
SplashScreen.preventAutoHideAsync().catch(() => {});

/**
 * Smart notification handler — suppresses reminders the user has already
 * earned the right to ignore.
 *
 * The schedule pre-queues notifications hours in advance, so the only way
 * to "not show" a reminder once it's due is to filter it here. We check:
 *
 *  - `water_h{N}` notifications: skip if today's logged water already ≥
 *    the user's daily goal. (The original bug: hourly reminders kept
 *    firing all afternoon even after the user had hit their target.)
 *  - `meal_{breakfast|lunch|dinner}` notifications: skip if the user
 *    already logged a food entry for that meal type today.
 *  - `protein_pace` (daily 7 PM): skip if protein target hit.
 *  - `streak_at_risk` (daily 8 PM): skip if user already logged today.
 *
 * Falls through to "show everything" on any read error so a Firebase
 * issue or corrupted log never kills the user's reminders entirely.
 */
const SHOW_ALL = {
  shouldShowAlert: true,
  shouldShowBanner: true,
  shouldShowList: true,
  shouldPlaySound: true,
  shouldSetBadge: true,
} as any;
const SUPPRESS = {
  shouldShowAlert: false,
  shouldShowBanner: false,
  shouldShowList: false,
  shouldPlaySound: false,
  shouldSetBadge: false,
} as any;

Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    try {
      const id = notification.request.identifier;
      // Lazy-import storage keys via AsyncStorage directly to avoid bundling
      // the whole storage module into the notification handler closure.
      const { default: AsyncStorageMod } = await import('@react-native-async-storage/async-storage');

      // Today's date in local time (YYYY-MM-DD)
      const now = new Date();
      const yyyy = now.getFullYear();
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const dd = String(now.getDate()).padStart(2, '0');
      const today = `${yyyy}-${mm}-${dd}`;

      // ── Water suppression ─────────────────────────────────────────
      if (id.startsWith('water_h')) {
        const [[, logV], [, profileV]] = await AsyncStorageMod.multiGet([
          `@nutrino_logs_${today}`,
          '@nutrino_profile',
        ]);
        if (logV && profileV) {
          const log = JSON.parse(logV);
          const profile = JSON.parse(profileV);
          const consumed = log?.waterIntake ?? 0;
          const target = profile?.waterGoal ?? 8;
          if (consumed >= target) return SUPPRESS; // goal hit — quiet
        }
      }

      // ── Meal suppression ──────────────────────────────────────────
      if (id.startsWith('meal_')) {
        const mealType = id.replace('meal_', ''); // breakfast | lunch | dinner
        const [[, logV]] = await AsyncStorageMod.multiGet([`@nutrino_logs_${today}`]);
        if (logV) {
          const log = JSON.parse(logV);
          const alreadyLogged = (log?.foods || []).some(
            (f: any) => f?.mealType === mealType
          );
          if (alreadyLogged) return SUPPRESS;
        }
      }

      // ── Protein-pace suppression ──────────────────────────────────
      if (id === 'protein_pace') {
        const [[, logV], [, profileV]] = await AsyncStorageMod.multiGet([
          `@nutrino_logs_${today}`,
          '@nutrino_profile',
        ]);
        if (logV && profileV) {
          const log = JSON.parse(logV);
          const profile = JSON.parse(profileV);
          const consumedP = log?.totalProtein ?? 0;
          const targetP = profile?.macroSplit?.protein ?? 0;
          if (targetP > 0 && consumedP >= targetP) return SUPPRESS;
        }
      }

      // ── Streak-at-risk suppression ────────────────────────────────
      if (id === 'streak_at_risk') {
        const [[, logV]] = await AsyncStorageMod.multiGet([`@nutrino_logs_${today}`]);
        if (logV) {
          const log = JSON.parse(logV);
          // If user logged ≥1 food today, the streak isn't at risk — quiet.
          if ((log?.foods || []).length > 0) return SUPPRESS;
        }
      }
    } catch (e) {
      // Read failed — fall through to "show". Better to over-notify than
      // accidentally suppress everything.
      console.warn('[notif handler] suppression check failed', e);
    }
    return SHOW_ALL;
  },
});

export default function RootLayout() {
  const [isReady, setIsReady] = useState(false);
  const [showAnimatedSplash, setShowAnimatedSplash] = useState(true);
  const segments = useSegments();
  const router = useRouter();

  const fadeAnim = useRef(new Animated.Value(1)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Hide the OS native splash AS FAST AS POSSIBLE so the boring static
    // logo gets replaced by our cinematic PremiumSplash immediately.
    setIsReady(true);
    SplashScreen.hideAsync().catch(() => {});

    // CRITICAL: defer ALL heavy work for ~700ms so the splash animation
    // has the main thread to itself for its entrance frames. The previous
    // setup ran AsyncStorage reads, Firebase auth subscription, notification
    // channel setup and `router.replace` (which mounts the entire tab tree)
    // in parallel with the animation — that's what was causing the stutter.
    //
    // The animation's first ~600ms is the "expensive" part (halo bloom +
    // logo spring + ring sweeps starting). After that the JS thread is
    // mostly idle and can pick up routing without the user noticing.
    const HEAVY_WORK_DELAY_MS = 700;

    const initApp = async () => {
      try {
        if (Platform.OS === 'android') {
          // Fire-and-forget — don't await; the channel doesn't need to exist
          // before the user sees the dashboard, and awaiting blocked the JS
          // thread during the splash entrance.
          Notifications.setNotificationChannelAsync('default', {
            name: 'default',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#3b82f6',
            sound: 'default',
          }).catch(() => {});
        }

        // OTA update check — silent, non-blocking.
        Updates.checkForUpdateAsync()
          .then(update => { if (update.isAvailable) return Updates.fetchUpdateAsync(); })
          .catch(e => console.log('OTA check failed (non-fatal):', e?.message));

        // Routing — runs AFTER the animation's heavy entrance frames.
        setTimeout(async () => {
          const email = await getAuthState();
          const atLoginScreen = segments[0] === 'login';
          const atOnboarding = segments[0] === 'onboarding';

          if (!email && !atLoginScreen) {
            router.replace('/login');
          } else if (email && atLoginScreen) {
            const profile = await getProfile();
            router.replace(profile ? '/(tabs)' : '/onboarding');
          } else if (email && !atOnboarding) {
            const profile = await getProfile();
            if (!profile && segments[0] === '(tabs)') {
              router.replace('/onboarding');
            }
          }
        }, HEAVY_WORK_DELAY_MS);

        // Cinematic splash duration. First-ever launch: full 2.4s for the
        // cinematic intro (sets the tone). Subsequent launches: shorter
        // 1.2s — the user has seen the brand reveal already and just
        // wants to get to the app. Persisted via AsyncStorage flag.
        const SPLASH_SEEN_KEY = '@nutrino_splash_seen';
        const splashSeen = await AsyncStorage.getItem(SPLASH_SEEN_KEY);
        const splashDuration = splashSeen ? 1200 : 2400;
        if (!splashSeen) {
          // Fire-and-forget — set the flag so next launch is short.
          AsyncStorage.setItem(SPLASH_SEEN_KEY, '1').catch(() => {});
        }
        setTimeout(() => setShowAnimatedSplash(false), splashDuration);
      } catch (e) {
        console.warn('initApp error:', e);
        setShowAnimatedSplash(false);
      }
    };

    initApp();

    // Pending-sync auto-flush — also deferred until the animation has
    // settled. onAuthStateChanged itself synchronously subscribes (cheap),
    // but when it fires, Firestore ops would compete with the animation
    // for the JS thread. Wrap the subscription itself in a delayed mount.
    let unsubscribe: (() => void) | undefined;
    const authSubTimer = setTimeout(() => {
      unsubscribe = onAuthStateChanged(auth, async (user) => {
        if (user) {
          try {
            const r = await flushPendingSync();
            if (r.ok > 0 || r.failed > 0) {
              console.log(`[pending-sync] flushed ok=${r.ok} failed=${r.failed}`);
            }
          } catch (e) {
            console.warn('flushPendingSync on auth change failed', e);
          }
        }
      });
    }, HEAVY_WORK_DELAY_MS);

    return () => {
      clearTimeout(authSubTimer);
      unsubscribe?.();
    };
  }, []); // Run only once!

  if (!isReady) {
    return null; 
  }

  return (
    <ErrorBoundary>
    <SafeAreaProvider>
      <ThemeProvider>
        <DateProvider>
          <NavigationShell
            showAnimatedSplash={showAnimatedSplash}
            fadeAnim={fadeAnim}
            scaleAnim={scaleAnim}
          />
        </DateProvider>
      </ThemeProvider>
    </SafeAreaProvider>
    </ErrorBoundary>
  );
}

/**
 * The Stack lives inside the providers so we can pull the active palette and
 * use it for the screen-content background. Without this, light-mode users
 * would see a momentary white flash between screens (because the navigator's
 * default contentStyle is white) and dark-mode users would see a hardcoded
 * navy that didn't match palettes like Mango Sunset or Indigo Pulse.
 */
function NavigationShell({
  showAnimatedSplash,
}: {
  showAnimatedSplash: boolean;
  fadeAnim: Animated.Value;
  scaleAnim: Animated.Value;
}) {
  const { palette, theme } = usePalette();
  const navBg = palette[theme].background[0];
  const [splashMounted, setSplashMounted] = React.useState(true);
  return (
    <View style={{ flex: 1, backgroundColor: navBg }}>
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} backgroundColor="transparent" translucent={true} />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          animationDuration: 180,
          contentStyle: { backgroundColor: navBg },
        }}
      />

      {/* Cinematic premium splash — multi-layer Animated sequence. Plays its
          intro on mount, then plays an exit when `visible` flips false. The
          component invokes onFinish once the exit animation is fully done so
          we can unmount the layer cleanly (no stale view eating taps). */}
      {splashMounted && (
        <PremiumSplash
          visible={showAnimatedSplash}
          onFinish={() => setSplashMounted(false)}
        />
      )}

      {/* Branded alert overlay — replaces native Alert.alert. Mounted at the
          root so any screen can call `showNutrinoAlert(...)` and have it
          render above everything. */}
      <NutrinoAlertHost />
    </View>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#050811',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 99999,
  },
  splashImage: {
    width: 200,
    height: 200,
    resizeMode: 'contain',
  }
});
