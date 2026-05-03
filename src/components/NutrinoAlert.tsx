import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePalette } from '../context/ThemeContext';
import { PressableScale } from './PressableScale';

/**
 * Nutrino-branded replacement for React Native's native `Alert.alert`.
 *
 * Why custom: the OS dialog (`Alert.alert`) is platform-styled (different on
 * iOS vs Android) and ignores the app's palette/theme entirely. The native
 * dialog says "your app shows a system pop-up". A custom modal that uses the
 * active palette and the same surface tokens as the rest of the app says
 * "this is part of Nutrino".
 *
 * Usage (mirrors `Alert.alert`):
 *   showNutrinoAlert({
 *     title: 'Sign out?',
 *     message: 'You can sign back in anytime.',
 *     buttons: [
 *       { text: 'Cancel', style: 'cancel' },
 *       { text: 'Sign out', style: 'destructive', onPress: () => doSignOut() },
 *     ],
 *     tone: 'warning',
 *   });
 */

export type AlertTone = 'success' | 'error' | 'warning' | 'info';

export interface AlertButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void | Promise<void>;
}

export interface AlertOpts {
  title: string;
  message?: string;
  buttons?: AlertButton[];
  tone?: AlertTone;
  /** Override the auto-picked tone icon. */
  icon?: keyof typeof Ionicons.glyphMap;
}

// Module-level updater set by the host component
let hostUpdater: ((alert: AlertOpts | null) => void) | null = null;

/**
 * Imperative API. Safe to call from anywhere — if no host is mounted yet,
 * it's a no-op (so we never crash during early app boot).
 */
export function showNutrinoAlert(opts: AlertOpts) {
  hostUpdater?.(opts);
}

export function hideNutrinoAlert() {
  hostUpdater?.(null);
}

const TONE_DEFAULTS: Record<AlertTone, { icon: keyof typeof Ionicons.glyphMap; color: string }> = {
  success: { icon: 'checkmark-circle',     color: '#10b981' },
  error:   { icon: 'alert-circle',         color: '#ef4444' },
  warning: { icon: 'warning',              color: '#f59e0b' },
  info:    { icon: 'information-circle',   color: '' /* falls back to palette.primary */ },
};

export const NutrinoAlertHost: React.FC = () => {
  const { palette, theme } = usePalette();
  const c = palette[theme];
  const [alert, setAlert] = useState<AlertOpts | null>(null);
  const [mounted, setMounted] = useState(false);

  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.92)).current;

  useEffect(() => {
    hostUpdater = setAlert;
    return () => { hostUpdater = null; };
  }, []);

  useEffect(() => {
    if (alert) {
      setMounted(true);
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.spring(scale,   { toValue: 1, useNativeDriver: true, speed: 18, bounciness: 4 }),
      ]).start();
    } else if (mounted) {
      Animated.parallel([
        Animated.timing(opacity, { toValue: 0, duration: 140, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.timing(scale,   { toValue: 0.92, duration: 140, useNativeDriver: true }),
      ]).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alert]);

  if (!mounted && !alert) return null;

  const tone = alert?.tone ?? 'info';
  const toneColor = (TONE_DEFAULTS[tone].color || palette.primary) as string;
  const toneIcon = alert?.icon ?? TONE_DEFAULTS[tone].icon;

  // Default to a single OK button if none provided
  const buttons: AlertButton[] = alert?.buttons && alert.buttons.length > 0
    ? alert.buttons
    : [{ text: 'OK' }];

  const handlePress = async (b: AlertButton) => {
    setAlert(null);
    // Slight delay so the close animation feels natural before any
    // follow-up screen change happens
    setTimeout(async () => {
      try { await b.onPress?.(); } catch (e) { console.warn('Alert action error:', e); }
    }, 60);
  };

  const handleBackdrop = () => {
    if (!alert) return;
    const cancelBtn = alert.buttons?.find(b => b.style === 'cancel');
    if (cancelBtn) handlePress(cancelBtn);
    // No cancel → backdrop dismiss is a no-op (treat as modal)
  };

  return (
    <Animated.View
      pointerEvents={alert ? 'auto' : 'none'}
      style={[StyleSheet.absoluteFill, styles.layer, { opacity }]}
    >
      <Pressable style={StyleSheet.absoluteFill} onPress={handleBackdrop}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.55)' }]} />
      </Pressable>

      <View style={styles.center} pointerEvents="box-none">
        <Animated.View
          style={[
            styles.box,
            {
              backgroundColor: c.surface,
              borderColor: c.border,
              transform: [{ scale }],
            },
          ]}
        >
          {alert && (
            <>
              <View style={[styles.iconCircle, { backgroundColor: toneColor + '22' }]}>
                <Ionicons name={toneIcon} size={26} color={toneColor} />
              </View>
              <Text style={[styles.title, { color: c.textPrimary }]}>{alert.title}</Text>
              {alert.message ? (
                <Text style={[styles.message, { color: c.textSecondary }]}>{alert.message}</Text>
              ) : null}

              <View style={[styles.actionsRow, buttons.length > 2 && styles.actionsCol]}>
                {buttons.map((b, i) => {
                  const isCancel = b.style === 'cancel';
                  const isDestructive = b.style === 'destructive';
                  const buttonColor = isDestructive ? '#ef4444' : isCancel ? c.textSecondary : palette.primary;
                  const filled = !isCancel;
                  return (
                    <PressableScale
                      key={i}
                      onPress={() => handlePress(b)}
                      style={[
                        styles.btn,
                        buttons.length > 2 && { flex: 0, alignSelf: 'stretch' },
                        filled
                          ? { backgroundColor: buttonColor }
                          : { borderWidth: 1, borderColor: c.border, backgroundColor: 'transparent' },
                      ]}
                    >
                      <Text style={[styles.btnText, { color: filled ? '#fff' : buttonColor }]}>
                        {b.text}
                      </Text>
                    </PressableScale>
                  );
                })}
              </View>
            </>
          )}
        </Animated.View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  layer: { zIndex: 99999, elevation: 100 },
  center: { flex: 1, justifyContent: 'center', padding: 28 },
  box: {
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
    elevation: 18,
  },
  iconCircle: {
    width: 56, height: 56, borderRadius: 28,
    justifyContent: 'center', alignItems: 'center',
    marginBottom: 14,
  },
  title: { fontSize: 18, fontWeight: '900', textAlign: 'center', letterSpacing: -0.2 },
  message: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 8,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 22,
    alignSelf: 'stretch',
  },
  actionsCol: { flexDirection: 'column', gap: 8 },
  btn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  btnText: { fontSize: 14, fontWeight: '800' },
});
