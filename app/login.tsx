import React, { useState, useRef } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, Alert, KeyboardAvoidingView, Platform, Image, ScrollView, Animated, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { saveAuthState } from '../src/utils/storage';
import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { auth } from '../src/config/firebase';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, sendEmailVerification, signOut } from 'firebase/auth';
import { EntranceView } from '../src/components/EntranceView';
import { PressableScale } from '../src/components/PressableScale';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePalette } from '../src/context/ThemeContext';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette } = usePalette();

  const mapAuthError = (code: string) => {
    switch (code) {
      case 'auth/invalid-email': return 'That email doesn\'t look right.';
      case 'auth/user-disabled': return 'This account has been disabled.';
      case 'auth/user-not-found': return 'No account found for this email.';
      case 'auth/wrong-password': return 'Wrong password. Try again.';
      case 'auth/invalid-credential': return 'Email or password is incorrect.';
      case 'auth/email-already-in-use': return 'An account already exists for this email.';
      case 'auth/weak-password': return 'Pick a password that\'s at least 6 characters.';
      case 'auth/network-request-failed': return 'No internet — check your connection.';
      case 'auth/too-many-requests': return 'Too many tries. Wait a minute and try again.';
      default: return 'Something went wrong. Please try again.';
    }
  };

  const triggerShake = () => {
    shakeAnim.setValue(0);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start();
  };

  const handleForgotPassword = async () => {
    if (!email.includes('@')) {
      setErrorMessage('Enter your email above first.');
      triggerShake();
      return;
    }

    try {
      setLoading(true);
      await sendPasswordResetEmail(auth, email.trim());
      Alert.alert(
        'Reset link sent',
        'Check your inbox (and spam folder) for the reset link.',
        [{ text: 'OK' }]
      );
      setErrorMessage(null);
    } catch (e: any) {
      console.warn('Firebase Reset Error:', e.code, e.message);
      setErrorMessage(mapAuthError(e.code));
      triggerShake();
    } finally {
      setLoading(false);
    }
  };

  const handleAuthenticate = async () => {
    setErrorMessage(null);
    if (!email.includes('@') || password.length < 6) {
      setErrorMessage('Enter a valid email and a password of 6+ characters.');
      triggerShake();
      return;
    }

    setLoading(true);
    try {
      if (isSignUp) {
        const userCredential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await sendEmailVerification(userCredential.user);
        Alert.alert(
          'Check your email',
          'We sent a verification link to ' + email.trim() + '. Tap it, then log in here.',
          [{ text: 'OK' }]
        );
        setIsSignUp(false);     // Switch to login mode...
        setPassword('');        // ...clear password but KEEP email so the user doesn't retype it.
      } else {
        const userCredential = await signInWithEmailAndPassword(auth, email.trim(), password);
        if (!userCredential.user.emailVerified) {
          await sendEmailVerification(userCredential.user);
          await signOut(auth);
          Alert.alert(
            'Verify your email first',
            'We just sent a fresh verification link to ' + email.trim() + '. Tap it, then come back.',
            [{ text: 'OK' }]
          );
          setLoading(false);
          return;
        }
      }
      await saveAuthState(email.trim());
      router.replace('/(tabs)');
    } catch (e: any) {
      console.warn('Firebase Auth Error:', e.code, e.message);
      setErrorMessage(mapAuthError(e.code));
      triggerShake();
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient
      colors={palette.dark.background}
      style={styles.container}
    >
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1, width: '100%' }}
      >
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }} showsVerticalScrollIndicator={false}>
          <EntranceView duration={500} offsetY={24}>
            <Image source={require('../assets/icon.png')} style={styles.logo} />
          </EntranceView>

          <EntranceView delay={120} duration={520} offsetY={20}>
          <Animated.View style={[styles.card, { transform: [{ translateX: shakeAnim }] }]}>
            <Text style={styles.title}>Nutrino</Text>
            <Text style={styles.subtitle}>{isSignUp ? 'Create your account' : 'Welcome back'}</Text>

          {errorMessage && (
            <Animated.View style={[styles.errorBanner, { transform: [{ translateX: shakeAnim }] }]}>
              <Ionicons name="alert-circle-sharp" size={18} color="#fff" style={{marginRight: 10}} />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </Animated.View>
          )}

          <Text style={styles.label}>Email</Text>
          <TextInput
            style={[styles.input, errorMessage && { borderColor: '#feb2b2' }]}
            placeholder="you@example.com"
            placeholderTextColor="#a0aec0"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          
          <Text style={styles.label}>Password</Text>
          <View style={[styles.passwordContainer, errorMessage && { borderColor: '#feb2b2' }]}>
            <TextInput
              style={styles.passwordInput}
              placeholder="••••••••"
              placeholderTextColor="#a0aec0"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeIcon}>
              <FontAwesome5 name={showPassword ? "eye" : "eye-slash"} size={18} color="#718096" />
            </TouchableOpacity>
          </View>

          {!isSignUp && (
            <TouchableOpacity
              onPress={handleForgotPassword}
              style={styles.forgotPasswordBtn}
              disabled={loading}
            >
              <Text style={styles.forgotPasswordText}>Forgot password?</Text>
            </TouchableOpacity>
          )}

          <PressableScale onPress={handleAuthenticate} disabled={loading}>
            <LinearGradient colors={[palette.primaryDark, palette.primary]} start={{x:0, y:0}} end={{x:1, y:1}} style={styles.btnPrimary}>
              {loading
                ? <ActivityIndicator size="small" color="#fff" />
                : <Text style={styles.btnText}>{isSignUp ? 'Create account' : 'Log in'}</Text>}
            </LinearGradient>
          </PressableScale>

          <TouchableOpacity style={styles.btnGhost} onPress={() => { setIsSignUp(!isSignUp); setErrorMessage(null); }}>
            <Text style={styles.btnGhostText}>
              {isSignUp ? 'Already have an account? Log in' : "New here? Create an account"}
            </Text>
          </TouchableOpacity>
        </Animated.View>
        </EntranceView>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20 },
  logo: { width: 100, height: 100, borderRadius: 24, marginBottom: 40 },
  card: { backgroundColor: '#fff', borderRadius: 24, padding: 30, width: '100%', maxWidth: 400, shadowColor: '#000', shadowOffset: { width: 0, height: 15 }, shadowOpacity: 0.2, shadowRadius: 30, elevation: 10 },
  title: { fontSize: 32, fontWeight: '900', color: '#1a202c', textAlign: 'center', marginBottom: 5, letterSpacing: -1 },
  subtitle: { fontSize: 14, color: '#718096', textAlign: 'center', marginBottom: 35, fontWeight: '500' },
  label: { fontSize: 13, fontWeight: '800', color: '#4a5568', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 },
  input: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, padding: 16, fontSize: 16, backgroundColor: '#f7fafc', marginBottom: 25, color: '#2d3748', fontWeight: '600' },
  passwordContainer: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, backgroundColor: '#f7fafc', marginBottom: 25 },
  passwordInput: { flex: 1, padding: 16, fontSize: 16, color: '#2d3748', fontWeight: '600' },
  eyeIcon: { padding: 16 },
  errorBanner: { padding: 16, borderRadius: 16, backgroundColor: 'rgba(239, 68, 68, 0.9)', marginBottom: 20, flexDirection: 'row', alignItems: 'center', shadowColor: '#ef4444', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 5 },
  errorText: { color: '#fff', fontSize: 13, fontWeight: '700', flex: 1, letterSpacing: 0.2 },
  btnPrimary: { flexDirection: 'row', padding: 18, borderRadius: 12, alignItems: 'center', justifyContent: 'center', shadowColor: '#3182ce', shadowOffset: {width:0,height:5}, shadowOpacity: 0.3, shadowRadius: 10, elevation: 5 },
  btnText: { color: '#fff', fontSize: 15, fontWeight: '800', letterSpacing: 1 },
  btnGhost: { marginTop: 20, alignItems: 'center' },
  btnGhostText: { color: '#718096', fontSize: 14, fontWeight: '700' },
  forgotPasswordBtn: { alignSelf: 'flex-end', marginBottom: 20, paddingVertical: 4 },
  forgotPasswordText: { color: '#2b6cb0', fontSize: 13, fontWeight: '700' }
});
