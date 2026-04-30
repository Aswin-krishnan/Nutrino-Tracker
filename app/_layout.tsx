import React, { useEffect, useState, useRef } from 'react';
import { View, ActivityIndicator, Animated, Easing, StyleSheet } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { getAuthState } from '../src/utils/storage';
import { ThemeProvider } from '../src/context/ThemeContext';
import { DateProvider } from '../src/context/DateContext';
import * as SplashScreen from 'expo-splash-screen';
import * as Updates from 'expo-updates';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { Platform, Alert } from 'react-native';
import { onAuthStateChanged } from 'firebase/auth';
import { auth as firebaseAuth } from '../src/config/firebase';

// Prevent native splash from hiding abruptly
SplashScreen.preventAutoHideAsync().catch(() => {});

// Global Notification Configuration
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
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

        // DEBUG ALERT TO CONFIRM NEW CODE IS RUNNING
        if (__DEV__) {
          Alert.alert("Debug", "Nutrino v1.3.0 is checking for OTA updates...");
        }

        // Explicit OTA Update Check
        try {
          const update = await Updates.checkForUpdateAsync();
          if (update.isAvailable) {
            console.log('Update found! Fetching...');
            await Updates.fetchUpdateAsync();
            Alert.alert("Update Found", "Restarting to apply latest fixes...", [
              { text: "OK", onPress: () => Updates.reloadAsync() }
            ]);
            return;
          }
        } catch (e: any) {
          console.log('OTA Check failed:', e.message);
        }

        // We must set isReady = true first so that the navigator renders.
        // Otherwise, router.replace will throw an error "Attempted to navigate before mounting the Root Layout component."
        setIsReady(true);
        
        // Wait a tiny bit for the Stack to mount before navigating
        setTimeout(async () => {
          const email = await getAuthState();
          
          // Use segments directly for the initial run
          const atLoginScreen = segments[0] === 'login';

          if (!email && !atLoginScreen) {
            router.replace('/login');
          } else if (email && atLoginScreen) {
            router.replace('/(tabs)');
          }

          await SplashScreen.hideAsync();
          
          Animated.parallel([
            Animated.timing(fadeAnim, {
              toValue: 0,
              duration: 800,
              useNativeDriver: true,
              delay: 300,
            }),
            Animated.timing(scaleAnim, {
              toValue: 2.5,
              duration: 1000,
              useNativeDriver: true,
              easing: Easing.out(Easing.exp),
              delay: 300,
            })
          ]).start(() => {
            setShowAnimatedSplash(false);
          });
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
  }, []); // Run only once!

  if (!isReady) {
    return null; 
  }

  return (
    <ThemeProvider>
      <DateProvider>
        <View style={{ flex: 1 }}>
          <StatusBar style="light" backgroundColor="transparent" translucent={true} />
          <Stack screenOptions={{ headerShown: false }} />
          
          {showAnimatedSplash && (
            <Animated.View style={[styles.splashContainer, { opacity: fadeAnim }]} pointerEvents="none">
              <Animated.Image 
                source={require('../assets/splash-icon.png')} 
                style={[styles.splashImage, { transform: [{ scale: scaleAnim }] }]} 
              />
            </Animated.View>
          )}
        </View>
      </DateProvider>
    </ThemeProvider>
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
