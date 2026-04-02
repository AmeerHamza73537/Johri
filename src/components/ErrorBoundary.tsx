import { Component, type ErrorInfo, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import { tokens } from '@/theme/tokens';

type Props = { children: ReactNode };

type State = { err: Error | null };

/** Catches render errors so a bad screen does not white-screen the whole app. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { err: null };

  static getDerivedStateFromError(err: Error): State {
    return { err };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.warn('[ErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (this.state.err) {
      return (
        <View style={styles.box}>
          <Text style={styles.title}>Something went wrong</Text>
          <Text style={styles.body}>{this.state.err.message}</Text>
          <AppButton
            title="Try again"
            onPress={() => this.setState({ err: null })}
          />
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  box: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
    backgroundColor: tokens.dark.bg,
  },
  title: {
    color: tokens.dark.text,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
  },
  body: { color: tokens.dark.textMuted, marginBottom: 16 },
});
