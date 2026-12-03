import { Component, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useThemedStyles } from '@/theme/ThemeProvider';
import { spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';

import { reportError } from './reportError';

type Props = { screen: string; children: ReactNode };
type State = { failed: boolean };

/** Catches render errors below it, reports them and offers to try again. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    reportError(error, { screen: this.props.screen, action: 'render' });
  }

  private reset = () => {
    this.setState({ failed: false });
  };

  render() {
    if (!this.state.failed) return this.props.children;
    return <ErrorFallback onRetry={this.reset} />;
  }
}

function ErrorFallback({ onRetry }: { onRetry: () => void }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.fallback}>
      <AppText variant="heading">Aconteceu um erro</AppText>
      <Button label="Tentar de novo" variant="tonal" onPress={onRetry} />
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    fallback: {
      flex: 1,
      backgroundColor: colors.background,
      padding: spacing.xl,
      gap: spacing.lg,
      justifyContent: 'center',
    },
  });
