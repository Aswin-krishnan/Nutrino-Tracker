import React, { useEffect, useRef, useState } from 'react';
import { Modal, View, Text, TextInput, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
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
  onSave: (value: string) => void;
}

interface PickerProps extends BaseProps {
  mode: 'picker';
  options: EditOption[];
  selected: string;
  /** When the user taps a chip, we commit + close immediately (no Save button). */
  onSelect: (value: string) => void;
}

type Props = NumericProps | PickerProps;

/**
 * Reusable edit sheet for Profile stat rows.
 *
 *  - `mode: 'numeric'` shows a labeled input with an optional unit suffix and
 *    Cancel/Save buttons.
 *  - `mode: 'picker'` shows chip options that auto-commit on tap (iOS-Settings
 *    style).
 */
export const EditStatModal: React.FC<Props> = (props) => {
  const { visible, title, subtitle, onCancel, colors } = props;
  const [draft, setDraft] = useState('');
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (props.mode === 'numeric' && visible) setDraft(props.initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // Delay focus until the modal's fade-in is finished. Auto-focusing on
  // mount used to compete with the Modal's animation and the keyboard
  // pop-up at the same time, causing a noticeable stutter on every open.
  useEffect(() => {
    if (visible && props.mode === 'numeric') {
      const t = setTimeout(() => inputRef.current?.focus(), 240);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, props.mode]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.backdrop}>
        <View style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
          {subtitle && <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text>}

          {props.mode === 'numeric' ? (
            <View style={[styles.inputRow, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
              <TextInput
                ref={inputRef}
                style={[styles.input, { color: colors.textPrimary }]}
                value={draft}
                onChangeText={setDraft}
                placeholder={props.placeholder}
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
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

          {props.mode === 'numeric' && (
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
          )}
          {props.mode === 'picker' && (
            <PressableScale onPress={onCancel} style={[styles.btn, styles.btnGhost, { borderColor: colors.border, marginTop: 12 }]}>
              <Text style={[styles.btnText, { color: colors.textSecondary }]}>Cancel</Text>
            </PressableScale>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 28 },
  box: {
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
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
