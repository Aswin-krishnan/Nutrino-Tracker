import React, { useEffect, useRef } from 'react';
import { View, Text, Image, StyleSheet, Animated, Easing, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

interface Props {
  /** Called once the splash sequence finishes its exit animation. */
  onFinish: () => void;
  /** Visible flag; when set to false, the splash plays its exit. */
  visible: boolean;
}

/**
 * Premium animated splash. Designed to feel like a high-end app
 * (think Headspace, Calm, Apple Fitness+) rather than a static logo.
 *
 * Sequence (≈ 2.6s total before idle):
 *  0.00–0.40s — radial halo fades in behind the logo position.
 *  0.10–0.55s — logo scales in with spring, slight rotation flourish.
 *  0.30–0.80s — three concentric rings sweep outward and fade.
 *  0.65–1.00s — "Nutrino" wordmark types/scales in below the logo.
 *  0.95–1.30s — tagline fades in.
 *  → exit (when `visible` flips to false): 600ms fade + scale-up (zoom-into).
 */
export const PremiumSplash: React.FC<Props> = ({ visible, onFinish }) => {
  const haloOpacity = useRef(new Animated.Value(0)).current;
  const haloScale = useRef(new Animated.Value(0.4)).current;

  const logoScale = useRef(new Animated.Value(0)).current;
  const logoRotate = useRef(new Animated.Value(0)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;

  const ring1 = useRef(new Animated.Value(0)).current;
  const ring2 = useRef(new Animated.Value(0)).current;
  const ring3 = useRef(new Animated.Value(0)).current;

  const wordmarkY = useRef(new Animated.Value(20)).current;
  const wordmarkOpacity = useRef(new Animated.Value(0)).current;

  const taglineOpacity = useRef(new Animated.Value(0)).current;

  // Container exit
  const exitOpacity = useRef(new Animated.Value(1)).current;
  const exitScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Entrance sequence
    Animated.parallel([
      // Halo
      Animated.timing(haloOpacity, { toValue: 0.55, duration: 480, useNativeDriver: true }),
      Animated.timing(haloScale,   { toValue: 1.6,  duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: true }),

      // Logo
      Animated.sequence([
        Animated.delay(120),
        Animated.parallel([
          Animated.spring(logoScale,    { toValue: 1, useNativeDriver: true, speed: 9, bounciness: 7 }),
          Animated.timing(logoOpacity,  { toValue: 1, duration: 280, useNativeDriver: true }),
          Animated.timing(logoRotate,   { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        ]),
      ]),

      // Three sweeping rings
      Animated.sequence([
        Animated.delay(280),
        Animated.timing(ring1, { toValue: 1, duration: 950, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]),
      Animated.sequence([
        Animated.delay(420),
        Animated.timing(ring2, { toValue: 1, duration: 950, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]),
      Animated.sequence([
        Animated.delay(560),
        Animated.timing(ring3, { toValue: 1, duration: 950, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]),

      // Wordmark
      Animated.sequence([
        Animated.delay(650),
        Animated.parallel([
          Animated.spring(wordmarkY,         { toValue: 0, useNativeDriver: true, speed: 14, bounciness: 5 }),
          Animated.timing(wordmarkOpacity,   { toValue: 1, duration: 360, useNativeDriver: true }),
        ]),
      ]),

      // Tagline
      Animated.sequence([
        Animated.delay(950),
        Animated.timing(taglineOpacity, { toValue: 1, duration: 380, useNativeDriver: true }),
      ]),
    ]).start();
  }, []);

  // Exit animation
  useEffect(() => {
    if (!visible) {
      Animated.parallel([
        Animated.timing(exitOpacity, { toValue: 0, duration: 600, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
        Animated.timing(exitScale,   { toValue: 1.5, duration: 700, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      ]).start(({ finished }) => { if (finished) onFinish(); });
    }
  }, [visible]);

  const logoRotateInterp = logoRotate.interpolate({ inputRange: [0, 1], outputRange: ['-25deg', '0deg'] });

  // Ring sweep helpers — each ring expands radius + fades out
  const ringStyle = (val: Animated.Value) => ({
    opacity: val.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.55, 0] }),
    transform: [{ scale: val.interpolate({ inputRange: [0, 1], outputRange: [0.6, 2.6] }) }],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        styles.container,
        { opacity: exitOpacity, transform: [{ scale: exitScale }] },
      ]}
    >
      {/* Background gradient */}
      <LinearGradient
        colors={['#020617', '#0f172a', '#1e293b']}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Subtle radial halo behind logo */}
      <Animated.View
        style={[
          styles.halo,
          {
            opacity: haloOpacity,
            transform: [{ scale: haloScale }],
          },
        ]}
      >
        <LinearGradient
          colors={['rgba(59,130,246,0.5)', 'rgba(168,85,247,0.25)', 'rgba(59,130,246,0)']}
          start={{ x: 0.5, y: 0.5 }} end={{ x: 1, y: 1 }}
          style={styles.haloGradient}
        />
      </Animated.View>

      {/* Three sweeping rings */}
      <Animated.View style={[styles.ring, { borderColor: '#3b82f6' }, ringStyle(ring1)]} />
      <Animated.View style={[styles.ring, { borderColor: '#a855f7' }, ringStyle(ring2)]} />
      <Animated.View style={[styles.ring, { borderColor: '#14b8a6' }, ringStyle(ring3)]} />

      {/* Logo */}
      <Animated.View
        style={[
          styles.logoWrap,
          {
            opacity: logoOpacity,
            transform: [{ scale: logoScale }, { rotate: logoRotateInterp }],
          },
        ]}
      >
        <Image source={require('../../assets/icon.png')} style={styles.logo} />
      </Animated.View>

      {/* Wordmark */}
      <Animated.View
        style={[
          styles.wordmarkWrap,
          {
            opacity: wordmarkOpacity,
            transform: [{ translateY: wordmarkY }],
          },
        ]}
      >
        <Text style={styles.wordmark}>Nutrino</Text>
        <Animated.Text style={[styles.tagline, { opacity: taglineOpacity }]}>
          TRACK · TRANSFORM · THRIVE
        </Animated.Text>
      </Animated.View>
    </Animated.View>
  );
};

const RING_BASE_SIZE = 140;

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#020617',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 99999,
  },
  halo: {
    position: 'absolute',
    width: 360,
    height: 360,
    borderRadius: 180,
    overflow: 'hidden',
  },
  haloGradient: { ...StyleSheet.absoluteFillObject, borderRadius: 180 },

  ring: {
    position: 'absolute',
    width: RING_BASE_SIZE,
    height: RING_BASE_SIZE,
    borderRadius: RING_BASE_SIZE / 2,
    borderWidth: 1.5,
  },

  logoWrap: {
    width: 110,
    height: 110,
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 30,
    elevation: 18,
  },
  logo: {
    width: 110,
    height: 110,
    borderRadius: 26,
  },

  wordmarkWrap: {
    position: 'absolute',
    bottom: SCREEN_H * 0.28,
    alignItems: 'center',
  },
  wordmark: {
    color: '#fff',
    fontSize: 36,
    fontWeight: '900',
    letterSpacing: -1,
    textShadowColor: 'rgba(59,130,246,0.5)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 16,
  },
  tagline: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 3,
    marginTop: 8,
  },
});
