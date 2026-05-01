import React, { useEffect, useRef, useState, useImperativeHandle, forwardRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export type ToastTone = 'success' | 'error' | 'info';

export interface ToastHandle {
  show: (message: string, tone?: ToastTone, duration?: number) => void;
  hide: () => void;
}

const COLORS: Record<ToastTone, string> = {
  success: '#0d9488',
  error:   '#dc2626',
  info:    '#3b82f6',
};

const ICON: Record<ToastTone, keyof typeof Ionicons.glyphMap> = {
  success: 'checkmark-circle',
  error:   'alert-circle',
  info:    'information-circle',
};

/**
 * Reusable auto-dismissing snackbar. Mount once near the bottom of a screen
 * and call its `show()` method via ref — non-modal, doesn't steal focus,
 * lighter-weight than Alert() for confirmations and recoverable errors.
 *
 *   const toastRef = useRef<ToastHandle>(null);
 *   ...
 *   <Toast ref={toastRef} />
 *   ...
 *   toastRef.current?.show('Saved', 'success');
 */
export const Toast = forwardRef<ToastHandle, {}>((_, ref) => {
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState('');
  const [tone, setTone] = useState<ToastTone>('success');
  const opacity = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => setVisible(false));
  };

  useImperativeHandle(ref, () => ({
    show: (msg, t = 'success', duration = 1800) => {
      if (timer.current) clearTimeout(timer.current);
      setMessage(msg);
      setTone(t);
      setVisible(true);
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
      timer.current = setTimeout(hide, duration);
    },
    hide,
  }));

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  if (!visible) return null;

  return (
    <Animated.View pointerEvents="none" style={[styles.toast, { opacity, backgroundColor: COLORS[tone] }]}>
      <Ionicons name={ICON[tone]} size={18} color="#fff" style={{ marginRight: 8 }} />
      <Text style={styles.text}>{message}</Text>
    </Animated.View>
  );
});

Toast.displayName = 'Toast';

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    bottom: 100,
    left: 30,
    right: 30,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  text: { color: '#fff', fontSize: 14, fontWeight: '700' },
});
