import React, { useEffect, useRef, useMemo } from 'react';
import { View, Text, StyleSheet, Animated, Dimensions, Easing, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePalette } from '../context/ThemeContext';
import { PressableScale } from './PressableScale';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

const CONFETTI_COUNT = 40;
const CONFETTI_COLORS = ['#3b82f6', '#14b8a6', '#f59e0b', '#ec4899', '#a855f7', '#10b981'];

interface ConfettiPiece {
  startX: number;
  endX: number;
  endY: number;
  rotation: number;
  size: number;
  color: string;
  delay: number;
  duration: number;
  shape: 'rect' | 'circle';
}

interface Props {
  visible: boolean;
  /** e.g. 7, 30, 100, 365 for streak milestones. */
  milestone: number;
  /** What kind of milestone — controls the title copy. */
  kind?: 'streak' | 'goal' | 'weight';
  onClose: () => void;
}

/**
 * Full-screen confetti celebration with a centered trophy card.
 * Mounts only when `visible` is true, animates in, plays the confetti shower
 * for ~2.5s, and waits for the user to tap "Awesome" to dismiss.
 *
 * Designed to be lightweight: pure RN Animated API, no native deps. Each
 * confetti piece is a single Animated.View driven by a timing animation.
 */
export const MilestoneCelebration: React.FC<Props> = ({ visible, milestone, kind = 'streak', onClose }) => {
  const { palette, theme } = usePalette();
  const c = palette[theme];

  const cardScale = useRef(new Animated.Value(0.8)).current;
  const cardOpacity = useRef(new Animated.Value(0)).current;

  // Generate confetti pieces ONCE per visible-cycle so the animation values
  // are stable across re-renders during the show.
  const pieces = useMemo<ConfettiPiece[]>(() => {
    if (!visible) return [];
    return Array.from({ length: CONFETTI_COUNT }, () => ({
      startX: SCREEN_W / 2 + (Math.random() - 0.5) * 80,
      endX: Math.random() * SCREEN_W,
      endY: SCREEN_H + 40,
      rotation: Math.random() * 720 - 360,
      size: 6 + Math.random() * 8,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      delay: Math.random() * 250,
      duration: 1800 + Math.random() * 1400,
      shape: Math.random() > 0.5 ? 'rect' : 'circle',
    }));
  }, [visible]);

  // One Animated.Value per piece, driving t from 0 → 1 over its lifespan.
  const animVals = useRef<Animated.Value[]>([]).current;
  if (animVals.length !== pieces.length) {
    animVals.length = 0;
    pieces.forEach(() => animVals.push(new Animated.Value(0)));
  }

  useEffect(() => {
    if (visible) {
      // Card pop-in
      Animated.parallel([
        Animated.timing(cardOpacity, { toValue: 1, duration: 220, useNativeDriver: true }),
        Animated.spring(cardScale, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 8 }),
      ]).start();
      // Confetti
      pieces.forEach((p, i) => {
        animVals[i].setValue(0);
        Animated.timing(animVals[i], {
          toValue: 1,
          duration: p.duration,
          delay: p.delay,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }).start();
      });
    } else {
      cardOpacity.setValue(0);
      cardScale.setValue(0.8);
    }
  }, [visible]);

  if (!visible) return null;

  const titleByKind: Record<string, string> = {
    streak: `${milestone}-day streak!`,
    goal: 'Goal hit!',
    weight: 'Weight milestone!',
  };
  const subByKind: Record<string, string> = {
    streak: `You logged ${milestone} days in a row. That's elite consistency.`,
    goal: `You landed within your kcal target. Keep it going.`,
    weight: `You're closer than ever to your target weight.`,
  };
  const iconByKind: Record<string, keyof typeof Ionicons.glyphMap> = {
    streak: 'flame',
    goal: 'trophy',
    weight: 'fitness',
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="auto">
      {/* Backdrop */}
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.55)' }]} />
      </Pressable>

      {/* Confetti shower */}
      {pieces.map((p, i) => {
        const t = animVals[i];
        const tx = t.interpolate({ inputRange: [0, 1], outputRange: [p.startX, p.endX] });
        const ty = t.interpolate({ inputRange: [0, 1], outputRange: [-30, p.endY] });
        const rotate = t.interpolate({
          inputRange: [0, 1],
          outputRange: ['0deg', `${p.rotation}deg`],
        });
        const opacity = t.interpolate({
          inputRange: [0, 0.05, 0.85, 1],
          outputRange: [0, 1, 1, 0],
        });
        return (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0, top: 0,
              width: p.size, height: p.size,
              transform: [{ translateX: tx }, { translateY: ty }, { rotate }],
              opacity,
            }}
          >
            <View
              style={{
                width: p.size,
                height: p.shape === 'rect' ? p.size * 0.55 : p.size,
                borderRadius: p.shape === 'circle' ? p.size / 2 : 1.5,
                backgroundColor: p.color,
              }}
            />
          </Animated.View>
        );
      })}

      {/* Trophy card */}
      <View style={styles.center} pointerEvents="box-none">
        <Animated.View
          style={[
            styles.card,
            {
              backgroundColor: c.surface,
              borderColor: '#f59e0b',
              opacity: cardOpacity,
              transform: [{ scale: cardScale }],
            },
          ]}
        >
          <View style={[styles.trophyCircle, { backgroundColor: '#f59e0b22', borderColor: '#f59e0b66' }]}>
            <View style={[styles.trophyInner, { backgroundColor: '#f59e0b' }]}>
              <Ionicons name={iconByKind[kind]} size={32} color="#fff" />
            </View>
          </View>

          <Text style={styles.unlockedLabel}>MILESTONE UNLOCKED</Text>
          <Text style={[styles.title, { color: c.textPrimary }]}>{titleByKind[kind]}</Text>
          <Text style={[styles.subtitle, { color: c.textSecondary }]}>{subByKind[kind]}</Text>

          <PressableScale onPress={onClose} style={[styles.btn, { backgroundColor: '#f59e0b' }]}>
            <Text style={styles.btnText}>Awesome</Text>
          </PressableScale>
        </Animated.View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  card: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 24,
    padding: 28,
    borderWidth: 2,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.4,
    shadowRadius: 24,
    elevation: 18,
  },
  trophyCircle: {
    width: 88, height: 88, borderRadius: 44,
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, marginBottom: 18,
  },
  trophyInner: {
    width: 64, height: 64, borderRadius: 32,
    justifyContent: 'center', alignItems: 'center',
  },
  unlockedLabel: {
    fontSize: 11, fontWeight: '900', letterSpacing: 1.5,
    color: '#f59e0b', marginBottom: 8,
  },
  title: { fontSize: 26, fontWeight: '900', letterSpacing: -0.6, textAlign: 'center' },
  subtitle: {
    fontSize: 13, fontWeight: '500', textAlign: 'center',
    marginTop: 8, lineHeight: 19, paddingHorizontal: 6,
  },
  btn: {
    marginTop: 22, alignSelf: 'stretch',
    paddingVertical: 14, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
  },
  btnText: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 0.5 },
});
