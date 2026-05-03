import React, { useState, useRef } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, KeyboardAvoidingView, Platform, Image, ScrollView, Animated, ActivityIndicator } from 'react-native';
import { showNutrinoAlert } from '../src/components/NutrinoAlert';
import { useRouter } from 'expo-router';
import { saveAuthState, getAuthState, clearAllLocalData } from '../src/utils/storage';
import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { auth } from '../src/config/firebase';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, sendEmailVerification, signOut } from 'firebase/auth';
import { suggestEmailCorrection } from '../src/utils/emailHints';
import { APP_VERSION } from '../src/utils/version';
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
  // After a successful sign-up we keep the email here and show a "check
  // your inbox" banner above the form, with a Resend button.
  const [pendingVerification, setPendingVerification] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette } = usePalette();
  const emailSuggestion = suggestEmailCorrection(email);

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
      showNutrinoAlert({
        title: 'Reset link sent',
        message: 'Check your inbox (and spam folder) for the reset link.',
        tone: 'success',
      });
      setErrorMessage(null);
    } catch (e: any) {
      console.warn('Firebase Reset Error:', e.code, e.message);
      setErrorMessage(mapAuthError(e.code));
      triggerShake();
    } finally {
      setLoading(false);
    }
  };

  /**
   * Re-send the verification email. Works in two scenarios:
   *  - Right after sign-up while we have the email but no signed-in session
   *    (we briefly sign in to get a User object, send the email, sign out).
   *  - Mid-session if Firebase still has them logged in but unverified.
   */
  const handleResendVerification = async () => {
    const target = pendingVerification || email.trim();
    if (!target.includes('@') || !password) {
      setErrorMessage('Enter your email + password to resend the link.');
      triggerShake();
      return;
    }
    setIsResending(true);
    try {
      // Briefly sign in to obtain the user, send the email, sign back out
      const cred = await signInWithEmailAndPassword(auth, target, password);
      if (!cred.user.emailVerified) {
        await sendEmailVerification(cred.user);
      }
      await signOut(auth);
      showNutrinoAlert({
        title: 'Verification link sent',
        message: `Sent a fresh link to ${target}. Check your inbox (and spam folder).`,
        tone: 'success',
        icon: 'mail',
      });
    } catch (e: any) {
      console.warn('Resend error:', e?.code, e?.message);
      setErrorMessage(mapAuthError(e?.code));
      triggerShake();
    } finally {
      setIsResending(false);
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
        // Sign the just-created user out so they have to verify before
        // we'll let them in. Pre-fill the email + show the inline
        // verification banner instead of a blocking Alert.
        await signOut(auth).catch(() => {});
        setPendingVerification(email.trim());
        setIsSignUp(false);
        setPassword('');
        setLoading(false);
        return;
      } else {
        const userCredential = await signInWithEmailAndPassword(auth, email.trim(), password);
        if (!userCredential.user.emailVerified) {
          await sendEmailVerification(userCredential.user);
          await signOut(auth);
          showNutrinoAlert({
            title: 'Verify your email first',
            message: `We just sent a fresh link to ${email.trim()}. Tap it from your inbox, then come back here to sign in.`,
            tone: 'warning',
            icon: 'mail',
          });
          setLoading(false);
          return;
        }
      }
      // If a different account previously used this device, clear the
      // stale local cache so we don't leak the previous user's data.
      // Same-account re-login keeps the cache (fast + offline-capable).
      const previousEmail = await getAuthState();
      const cleanEmail = email.trim().toLowerCase();
      if (previousEmail && previousEmail.toLowerCase() !== cleanEmail) {
        await clearAllLocalData();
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
            <Text style={styles.brandName}>Nutrino</Text>
            <Text style={styles.tagline}>Track what you eat. Hit your goals.</Text>
          </EntranceView>

          <EntranceView delay={120} duration={520} offsetY={20}>
          <Animated.View style={[styles.card, { transform: [{ translateX: shakeAnim }] }]}>
            <Text style={styles.title}>{isSignUp ? 'Create account' : 'Welcome back'}</Text>
            <Text style={styles.subtitle}>{isSignUp ? 'Start tracking in under a minute' : 'Sign in to continue your streak'}</Text>

          {/* Verification banner — shown after sign-up to remind user to
              click the link in their inbox before logging in. */}
          {pendingVerification && (
            <View style={styles.verifyBanner}>
              <View style={styles.verifyHeaderRow}>
                <Ionicons name="mail-outline" size={20} color="#0d9488" style={{marginRight: 8}} />
                <Text style={styles.verifyTitle}>Check your inbox</Text>
              </View>
              <Text style={styles.verifyBody}>
                We sent a verification link to{'\n'}
                <Text style={{ fontWeight: '900' }}>{pendingVerification}</Text>
                {'\n'}Tap it, then sign in below.
              </Text>
              <View style={{ flexDirection: 'row', marginTop: 10, gap: 8 }}>
                <TouchableOpacity onPress={handleResendVerification} disabled={isResending} style={styles.verifyResendBtn}>
                  {isResending
                    ? <ActivityIndicator size="small" color="#0d9488" />
                    : <Text style={styles.verifyResendText}>Resend link</Text>}
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setPendingVerification(null)} style={styles.verifyDismissBtn}>
                  <Text style={styles.verifyDismissText}>Dismiss</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {errorMessage && (
            <Animated.View style={[styles.errorBanner, { transform: [{ translateX: shakeAnim }] }]}>
              <Ionicons name="alert-circle-sharp" size={18} color="#fff" style={{marginRight: 10}} />
              <View style={{ flex: 1 }}>
                <Text style={styles.errorText}>{errorMessage}</Text>
                {/* Contextual help — when the user clearly has the wrong
                    password, surface "Reset it" inline instead of making
                    them hunt for the small Forgot-password link. */}
                {!isSignUp && /password|credential|incorrect/i.test(errorMessage) && (
                  <TouchableOpacity onPress={handleForgotPassword} style={{ marginTop: 4 }}>
                    <Text style={styles.errorActionText}>→ Reset your password</Text>
                  </TouchableOpacity>
                )}
              </View>
            </Animated.View>
          )}

          <Text style={styles.label}>Email</Text>
          <TextInput
            style={[styles.input, emailSuggestion && { marginBottom: 6 }, errorMessage && { borderColor: '#feb2b2' }]}
            placeholder="you@example.com"
            placeholderTextColor="#a0aec0"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
          />
          {emailSuggestion && (
            <TouchableOpacity onPress={() => setEmail(emailSuggestion)} style={styles.emailSuggest}>
              <Ionicons name="bulb-outline" size={12} color="#3b82f6" style={{ marginRight: 4 }} />
              <Text style={styles.emailSuggestText}>
                Did you mean <Text style={{ fontWeight: '900' }}>{emailSuggestion}</Text>?
              </Text>
            </TouchableOpacity>
          )}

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
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              textContentType={isSignUp ? 'newPassword' : 'password'}
              returnKeyType="go"
              onSubmitEditing={handleAuthenticate}
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeIcon}>
              <FontAwesome5 name={showPassword ? "eye" : "eye-slash"} size={18} color="#718096" />
            </TouchableOpacity>
          </View>

          {/* Password hint shown only on sign-up */}
          {isSignUp && (
            <Text style={styles.passwordHint}>At least 6 characters.</Text>
          )}

          {!isSignUp && (
            <View style={styles.linkRow}>
              <TouchableOpacity onPress={handleForgotPassword} disabled={loading}>
                <Text style={styles.forgotPasswordText}>Forgot password?</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleResendVerification} disabled={isResending || loading}>
                <Text style={styles.forgotPasswordText}>{isResending ? 'Sending…' : 'Resend verification'}</Text>
              </TouchableOpacity>
            </View>
          )}

          <PressableScale onPress={handleAuthenticate} disabled={loading}>
            <LinearGradient colors={[palette.primaryDark, palette.primary]} start={{x:0, y:0}} end={{x:1, y:1}} style={styles.btnPrimary}>
              {loading
                ? <ActivityIndicator size="small" color="#fff" />
                : <Text style={styles.btnText}>{isSignUp ? 'Create account' : 'Log in'}</Text>}
            </LinearGradient>
          </PressableScale>

          {isSignUp && (
            <Text style={styles.tncText}>
              By creating an account you agree to our Terms of Service and Privacy Policy.
            </Text>
          )}

          <TouchableOpacity style={styles.btnGhost} onPress={() => { setIsSignUp(!isSignUp); setErrorMessage(null); }}>
            <Text style={styles.btnGhostText}>
              {isSignUp ? 'Already have an account? Log in' : "New here? Create an account"}
            </Text>
          </TouchableOpacity>
        </Animated.View>
        </EntranceView>

        {/* Trust footer + version — small but reassuring */}
        <EntranceView delay={300}>
          <View style={styles.footerBlock}>
            <View style={styles.footerRow}>
              <Ionicons name="lock-closed" size={11} color="rgba(255,255,255,0.6)" style={{marginRight: 5}} />
              <Text style={styles.footerSecure}>Secured by Firebase Auth</Text>
            </View>
            <Text style={styles.versionFooter}>Nutrino · v{APP_VERSION}</Text>
          </View>
        </EntranceView>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20 },
  logo: { width: 88, height: 88, borderRadius: 22, alignSelf: 'center', marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.25, shadowRadius: 12, elevation: 6 },
  brandName: { color: '#fff', fontSize: 28, fontWeight: '900', textAlign: 'center', letterSpacing: -0.8, marginBottom: 4 },
  tagline: { color: 'rgba(255,255,255,0.75)', fontSize: 13, fontWeight: '600', textAlign: 'center', marginBottom: 28, letterSpacing: 0.3 },
  card: { backgroundColor: '#fff', borderRadius: 24, padding: 28, width: '100%', maxWidth: 400, shadowColor: '#000', shadowOffset: { width: 0, height: 18 }, shadowOpacity: 0.22, shadowRadius: 32, elevation: 12 },
  title: { fontSize: 26, fontWeight: '900', color: '#1a202c', textAlign: 'center', marginBottom: 6, letterSpacing: -0.8 },
  subtitle: { fontSize: 13, color: '#718096', textAlign: 'center', marginBottom: 28, fontWeight: '600' },
  label: { fontSize: 13, fontWeight: '800', color: '#4a5568', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 },
  input: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, padding: 16, fontSize: 16, backgroundColor: '#f7fafc', marginBottom: 25, color: '#2d3748', fontWeight: '600' },
  passwordContainer: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, backgroundColor: '#f7fafc', marginBottom: 25 },
  passwordInput: { flex: 1, padding: 16, fontSize: 16, color: '#2d3748', fontWeight: '600' },
  eyeIcon: { padding: 16 },
  errorBanner: { padding: 16, borderRadius: 16, backgroundColor: 'rgba(239, 68, 68, 0.9)', marginBottom: 20, flexDirection: 'row', alignItems: 'center', shadowColor: '#ef4444', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 5 },
  errorText: { color: '#fff', fontSize: 13, fontWeight: '700', letterSpacing: 0.2 },
  errorActionText: { color: '#fef9c3', fontSize: 12, fontWeight: '800', textDecorationLine: 'underline' },
  btnPrimary: { flexDirection: 'row', padding: 18, borderRadius: 12, alignItems: 'center', justifyContent: 'center', shadowColor: '#3182ce', shadowOffset: {width:0,height:5}, shadowOpacity: 0.3, shadowRadius: 10, elevation: 5 },
  btnText: { color: '#fff', fontSize: 15, fontWeight: '800', letterSpacing: 1 },
  btnGhost: { marginTop: 20, alignItems: 'center' },
  btnGhostText: { color: '#718096', fontSize: 14, fontWeight: '700' },
  forgotPasswordBtn: { alignSelf: 'flex-end', marginBottom: 20, paddingVertical: 4 },
  forgotPasswordText: { color: '#2b6cb0', fontSize: 13, fontWeight: '700' },

  // Email typo suggestion
  emailSuggest: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, paddingHorizontal: 4 },
  emailSuggestText: { color: '#3b82f6', fontSize: 12, fontWeight: '600' },

  // Password hint shown only on sign-up
  passwordHint: { fontSize: 11, fontWeight: '600', color: '#94a3b8', marginTop: -16, marginBottom: 16, paddingLeft: 4 },

  // Both links on the login form (forgot + resend)
  linkRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 18, paddingHorizontal: 2 },

  // Terms-of-service line on sign-up
  tncText: { fontSize: 11, fontWeight: '500', color: '#94a3b8', textAlign: 'center', marginTop: 14, lineHeight: 16, paddingHorizontal: 8 },

  // "Check your inbox" verification banner
  verifyBanner: { backgroundColor: 'rgba(13,148,136,0.10)', borderColor: '#0d9488', borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 20 },
  verifyHeaderRow: { flexDirection: 'row', alignItems: 'center' },
  verifyTitle: { fontSize: 14, fontWeight: '900', color: '#0d9488' },
  verifyBody: { fontSize: 12, fontWeight: '600', color: '#0f766e', marginTop: 6, lineHeight: 18 },
  verifyResendBtn: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 10, backgroundColor: 'rgba(13,148,136,0.18)' },
  verifyResendText: { color: '#0d9488', fontSize: 12, fontWeight: '800' },
  verifyDismissBtn: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 10 },
  verifyDismissText: { color: '#94a3b8', fontSize: 12, fontWeight: '700' },

  versionFooter: { color: 'rgba(255,255,255,0.35)', fontSize: 10, fontWeight: '700', letterSpacing: 0.5, textAlign: 'center', marginTop: 6 },

  // Trust footer at bottom of login screen
  footerBlock: { alignItems: 'center', marginTop: 18 },
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  footerSecure: { color: 'rgba(255,255,255,0.6)', fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
});
