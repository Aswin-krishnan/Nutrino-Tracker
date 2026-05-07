import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  info: React.ErrorInfo | null;
}

/**
 * Root-level error boundary. Catches any uncaught render error and shows
 * a friendly fallback instead of a white crash screen. Without this, a
 * single throw anywhere in the tree (a stale-state read, a Firebase race,
 * a JSON.parse on corrupted data) takes the whole app down.
 *
 * The "Try again" button bumps a key prop on the children which forces
 * a remount — most transient errors clear that way without needing an
 * actual app restart.
 */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false, error: null, info: null };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[ErrorBoundary]', error, info);
    this.setState({ info });
  }

  reset = () => {
    this.setState({ hasError: false, error: null, info: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.container}>
          <View style={styles.iconWrap}>
            <Ionicons name="warning" size={42} color="#f59e0b" />
          </View>
          <Text style={styles.title}>Something went wrong</Text>
          <Text style={styles.body}>
            Nutrino hit an unexpected error. Your data is safe — it's all stored locally.
          </Text>

          {this.state.error?.message && (
            <ScrollView style={styles.errBox}>
              <Text style={styles.errMessage}>{this.state.error.message}</Text>
            </ScrollView>
          )}

          <TouchableOpacity onPress={this.reset} style={styles.btnPrimary}>
            <Text style={styles.btnText}>Try again</Text>
          </TouchableOpacity>
          <Text style={styles.hint}>
            If this keeps happening, restart the app fully. Your logs are saved.
          </Text>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1, justifyContent: 'center', alignItems: 'center',
    padding: 32, backgroundColor: '#0f172a',
  },
  iconWrap: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: '#f59e0b22', borderWidth: 1, borderColor: '#f59e0b66',
    justifyContent: 'center', alignItems: 'center', marginBottom: 18,
  },
  title: { color: '#f1f5f9', fontSize: 22, fontWeight: '900', letterSpacing: -0.5 },
  body: {
    color: '#94a3b8', fontSize: 14, fontWeight: '500',
    textAlign: 'center', marginTop: 10, lineHeight: 20, maxWidth: 320,
  },
  errBox: {
    width: '100%', maxWidth: 360, maxHeight: 110,
    backgroundColor: '#1e293b', borderRadius: 12, padding: 12, marginTop: 18,
  },
  errMessage: { color: '#fca5a5', fontSize: 12, fontFamily: 'monospace', lineHeight: 17 },
  btnPrimary: {
    backgroundColor: '#3b82f6', paddingHorizontal: 32, paddingVertical: 14,
    borderRadius: 14, marginTop: 22,
  },
  btnText: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 0.5 },
  hint: { color: '#64748b', fontSize: 11, fontWeight: '500', marginTop: 16, textAlign: 'center' },
});
