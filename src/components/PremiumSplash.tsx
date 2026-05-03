import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

interface Props {
  /** Called once the splash sequence finishes its exit animation. */
  onFinish: () => void;
  /** Visible flag; when set to false, the splash plays its exit. */
  visible: boolean;
}

/**
 * Premium animated splash. Pure-motion brand reveal — no static logo phase.
 * The user sees the OS native splash for ~150ms while JS boots, then this
 * component takes over with a choreographed motion sequence:
 *
 *  0.00–0.50s — radial halo blooms outward from centre (gradient glow).
 *  0.20–1.20s — three concentric rings sweep + fade outward at staggered
 *               delays (blue → purple → teal). These ARE the brand mark.
 *  0.40–0.80s — central pulse: a small dot scales up + fades to seed the
 *               rings, like the start of a sonar ping.
 *  0.65–1.10s — "Nutrino" wordmark rises and fades in.
 *  0.95–1.40s — "TRACK · TRANSFORM · THRIVE" tagline fades in.
 *  exit       — 600ms fade + zoom-into when `visible` flips false.
 *
 * No PNG image is rendered — the rings + wordmark + halo carry the brand.
 * This makes the transition from native splash → animation feel like one
 * continuous motion (the static OS logo gives way to the moving brand)
 * instead of "logo flash, then animation".
 */
export const PremiumSplash: React.FC<Props> = ({ visible, onFinish }) => {
  const haloOpacity = useRef(new Animated.Value(0)).current;
  const haloScale = useRef(new Animated.Value(0.4)).current;

  // Central pulse — the "sonar ping" that seeds the rings
  const pulseScale = useRef(new Animated.Value(0)).current;
  const pulseOpacity = useRef(new Animated.Value(0)).current;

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
    Animated.parallel([
      // Halo bloom
      Animated.timing(haloOpacity, { toValue: 0.55, duration: 480, useNativeDriver: true }),
      Animated.timing(haloScale,   { toValue: 1.6,  duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: true }),

      // Central pulse (seeds the rings) — quick scale-up then fade
      Animated.sequence([
        Animated.delay(150),
        Animated.parallel([
          Animated.timing(pulseOpacity, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(pulseScale,   { toValue: 1, duration: 360, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        ]),
        Animated.timing(pulseOpacity, { toValue: 0, duration: 500, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      ]),

      // Three sweeping rings — brand mark in motion
      Animated.sequence([
        Animated.delay(220),
        Animated.timing(ring1, { toValue: 1, duration: 1000, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]),
      Animated.sequence([
        Animated.delay(380),
        Animated.timing(ring2, { toValue: 1, duration: 1000, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]),
      Animated.sequence([
        Animated.delay(540),
        Animated.timing(ring3, { toValue: 1, duration: 1000, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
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

  // Ring sweep helpers — each ring expands radius + fades out
  const ringStyle = (val: Animated.Value) => ({
    opacity: val.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.6, 0] }),
    transform: [{ scale: val.interpolate({ inputRange: [0, 1], outputRange: [0.5, 3.0] }) }],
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

      {/* Three sweeping rings — these are the brand mark in motion */}
      <Animated.View style={[styles.ring, { borderColor: '#3b82f6' }, ringStyle(ring1)]} />
      <Animated.View style={[styles.ring, { borderColor: '#a855f7' }, ringStyle(ring2)]} />
      <Animated.View style={[styles.ring, { borderColor: '#14b8a6' }, ringStyle(ring3)]} />

      {/* Central pulse — the spark that seeds the rings */}
      <Animated.View
        style={[
          styles.pulseDot,
          {
            opacity: pulseOpacity,
            transform: [{ scale: pulseScale }],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.pulseInner,
          {
            opacity: pulseOpacity,
            transform: [{ scale: pulseScale }],
          },
        ]}
      />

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

  // Central pulse — the seed that "births" the rings.
  pulseDot: {
    position: 'absolute',
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(59,130,246,0.3)',
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 30,
    elevation: 20,
  },
  pulseInner: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#3b82f6',
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 24,
    elevation: 24,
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
