import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PressableScale } from './PressableScale';

export type EditOption = { value: string; label: string };

interface BaseProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  onCancel: () => void;
  colors: {
    primary: string;
    surface: string;
    surfaceMuted: string;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    border: string;
  };
}

interface NumericProps extends BaseProps {
  mode: 'numeric';
  initial: string;
  placeholder?: string;
  suffix?: string;
  /** Override the keyboard. `'default'` is correct for text fields like
   *  name; `'numeric'` (default) is correct for weights, kcal, etc. */
  keyboardType?: 'numeric' | 'default' | 'email-address';
  /** Auto-capitalize behaviour. Defaults to 'none'. Set to 'words' for names. */
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  onSave: (value: string) => void;
}

interface PickerProps extends BaseProps {
  mode: 'picker';
  options: EditOption[];
  selected: string;
  onSelect: (value: string) => void;
}

type Props = NumericProps | PickerProps;

/**
 * Edit-stat overlay rendered as a sibling Animated.View instead of a native
 * `<Modal>`. Native Modal on Android creates a new OS window and runs its
 * own animation alongside `KeyboardAvoidingView` and `autoFocus`, which was
 * the source of the stutter. A pure-JS Animated overlay sidesteps the
 * window creation and stays smooth.
 */
export const EditStatModal: React.FC<Props> = (props) => {
  const { visible, title, subtitle, onCancel, colors } = props;
  const [draft, setDraft] = useState('');
  const inputRef = useRef<TextInput>(null);

  // Fade overlay in/out
  const opacity = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(visible);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.timing(opacity, {
        toValue: 1, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true,
      }).start();
    } else if (mounted) {
      Animated.timing(opacity, {
        toValue: 0, duration: 160, easing: Easing.in(Easing.quad), useNativeDriver: true,
      }).start(({ finished }) => { if (finished) setMounted(false); });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // Seed draft when becoming visible
  useEffect(() => {
    if (visible && props.mode === 'numeric') setDraft(props.initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // Delay focus until the fade-in is done — focusing during the animation
  // is what produced the visible stutter.
  useEffect(() => {
    if (visible && props.mode === 'numeric') {
      const t = setTimeout(() => inputRef.current?.focus(), 220);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, props.mode]);

  if (!mounted && !visible) return null;

  return (
    <Animated.View
      pointerEvents={visible ? 'auto' : 'none'}
      style={[StyleSheet.absoluteFill, styles.layer, { opacity }]}
    >
      {/* Backdrop — tap dismisses */}
      <Pressable style={StyleSheet.absoluteFill} onPress={onCancel}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.55)' }]} />
      </Pressable>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.center}
        pointerEvents="box-none"
      >
        <View
          style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.border }]}
          // Stop tap-through to the backdrop
          onStartShouldSetResponder={() => true}
        >
          <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text>
          ) : null}

          {props.mode === 'numeric' ? (
            <View style={[styles.inputRow, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
              <TextInput
                ref={inputRef}
                style={[styles.input, { color: colors.textPrimary }]}
                value={draft}
                onChangeText={setDraft}
                placeholder={props.placeholder}
                placeholderTextColor={colors.textMuted}
                keyboardType={props.keyboardType ?? 'numeric'}
                autoCapitalize={props.autoCapitalize ?? 'none'}
                selectTextOnFocus
              />
              {props.suffix && <Text style={[styles.suffix, { color: colors.textSecondary }]}>{props.suffix}</Text>}
            </View>
          ) : (
            <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
              <View style={styles.pickerWrap}>
                {props.options.map(o => {
                  const active = props.selected === o.value;
                  return (
                    <PressableScale
                      key={o.value}
                      onPress={() => props.onSelect(o.value)}
                      style={[
                        styles.option,
                        {
                          borderColor: active ? colors.primary : colors.border,
                          backgroundColor: active ? colors.primary + '1f' : 'transparent',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.optionText,
                          {
                            color: active ? colors.primary : colors.textPrimary,
                            fontWeight: active ? '900' : '700',
                          },
                        ]}
                      >
                        {o.label}
                      </Text>
                    </PressableScale>
                  );
                })}
              </View>
            </ScrollView>
          )}

          {props.mode === 'numeric' ? (
            <View style={styles.actions}>
              <PressableScale onPress={onCancel} style={[styles.btn, styles.btnGhost, { borderColor: colors.border }]}>
                <Text style={[styles.btnText, { color: colors.textSecondary }]}>Cancel</Text>
              </PressableScale>
              <PressableScale
                onPress={() => props.onSave(draft)}
                style={[styles.btn, { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.btnText, { color: '#fff' }]}>Save</Text>
              </PressableScale>
            </View>
          ) : (
            <PressableScale onPress={onCancel} style={[styles.btn, styles.btnGhost, { borderColor: colors.border, marginTop: 12 }]}>
              <Text style={[styles.btnText, { color: colors.textSecondary }]}>Cancel</Text>
            </PressableScale>
          )}
        </View>
      </KeyboardAvoidingView>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  layer: { zIndex: 9999, elevation: 50 },
  center: { flex: 1, justifyContent: 'center', padding: 28 },
  box: {
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 12,
  },
  title: { fontSize: 18, fontWeight: '900', marginBottom: 4 },
  subtitle: { fontSize: 13, fontWeight: '500', marginBottom: 14, lineHeight: 18 },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 14, paddingHorizontal: 16, marginTop: 8 },
  input: { flex: 1, paddingVertical: 14, fontSize: 18, fontWeight: '800' },
  suffix: { fontSize: 14, fontWeight: '700', marginLeft: 8 },
  pickerWrap: { gap: 8, marginTop: 8 },
  option: { paddingVertical: 14, paddingHorizontal: 16, borderWidth: 1.5, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  optionText: { fontSize: 15 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 18 },
  btn: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: 'center', flexDirection: 'row', justifyContent: 'center' },
  btnGhost: { borderWidth: 1, backgroundColor: 'transparent' },
  btnText: { fontSize: 14, fontWeight: '800' },
});
