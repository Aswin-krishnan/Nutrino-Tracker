import React, { useEffect, useState, useRef } from 'react';
import { View, Animated, Easing, StyleSheet, Platform } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { getAuthState, getProfile, flushPendingSync } from '../src/utils/storage';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../src/config/firebase';
import { ThemeProvider, usePalette } from '../src/context/ThemeContext';
import { DateProvider } from '../src/context/DateContext';
import * as SplashScreen from 'expo-splash-screen';
import * as Updates from 'expo-updates';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NutrinoAlertHost } from '../src/components/NutrinoAlert';
import { PremiumSplash } from '../src/components/PremiumSplash';

// Prevent native splash from hiding abruptly
SplashScreen.preventAutoHideAsync().catch(() => {});

// Global notification configuration. The cast keeps backwards-compat with
// older expo-notifications types (which used `shouldShowAlert`) while
// satisfying newer ones that require `shouldShowBanner` / `shouldShowList`.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  } as any),
});

export default function RootLayout() {
  const [isReady, setIsReady] = useState(false);
  const [showAnimatedSplash, setShowAnimatedSplash] = useState(true);
  const segments = useSegments();
  const router = useRouter();

  const fadeAnim = useRef(new Animated.Value(1)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const initApp = async () => {
      try {
        // Setup Android Notification Channel
        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('default', {
            name: 'default',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#3b82f6',
            sound: 'default',
          });
        }

        // OTA update check — silent. We download the new bundle in the
        // background; it'll be picked up the next time the user opens the
        // app, so we never interrupt their current session with a restart.
        Updates.checkForUpdateAsync()
          .then(update => {
            if (update.isAvailable) {
              return Updates.fetchUpdateAsync();
            }
          })
          .catch(e => console.log('OTA check failed (non-fatal):', e?.message));

        // We must set isReady = true first so that the navigator renders.
        // Otherwise, router.replace will throw an error "Attempted to navigate before mounting the Root Layout component."
        setIsReady(true);
        
        // Wait a tiny bit for the Stack to mount before navigating
        setTimeout(async () => {
          const email = await getAuthState();

          // Use segments directly for the initial run
          const atLoginScreen = segments[0] === 'login';
          const atOnboarding = segments[0] === 'onboarding';

          if (!email && !atLoginScreen) {
            router.replace('/login');
          } else if (email && atLoginScreen) {
            // Logged in but no profile yet → onboard them; otherwise go to tabs.
            const profile = await getProfile();
            router.replace(profile ? '/(tabs)' : '/onboarding');
          } else if (email && !atOnboarding) {
            // Already in the app — make sure first-time users get onboarding.
            const profile = await getProfile();
            if (!profile && segments[0] === '(tabs)') {
              router.replace('/onboarding');
            }
          }

          await SplashScreen.hideAsync();

          // Premium splash plays for ~2.4s of cinematic intro before fading
          // out. The exit animation runs when we flip showAnimatedSplash to
          // false; the splash component calls back when it's fully gone.
          setTimeout(() => {
            setShowAnimatedSplash(false);
          }, 2400);
        }, 100);

      } catch (e) {
        console.warn('initApp error:', e);
        setIsReady(true);
        await SplashScreen.hideAsync().catch(() => {});
        setShowAnimatedSplash(false);
      }
    };

    setTimeout(() => {
      initApp();
    }, 150);

    // Whenever Firebase Auth resolves (sign-in, app launch with cached token,
    // or token refresh), flush any locally-cached writes that never made it
    // to Firestore. This is the safety net that makes "uninstall + reinstall"
    // truly safe — every write is retried until the cloud confirms it.
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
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
    return () => unsubscribe();
  }, []); // Run only once!

  if (!isReady) {
    return null; 
  }

  return (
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
