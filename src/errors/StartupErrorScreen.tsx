import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useThemedStyles } from '@/theme/ThemeProvider';
import { spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';

import { createErrorEntry } from './errorLog';
import { useCopyLog } from './useCopyLog';

type Props = { error: Error };

/**
 * Full-screen fallback for when the app cannot start: the database cannot be opened or prepared,
 * or the bundled fonts cannot be loaded. There is no error log to record the error in yet, so the
 * log copied is built in memory from this one error.
 */
export function StartupErrorScreen({ error }: Props) {
  const styles = useThemedStyles(createStyles);
  const entry = useMemo(
    () => createErrorEntry(error, { screen: 'app', action: 'abrir o banco de dados' }),
    [error],
  );
  const { copied, copy } = useCopyLog(entry);

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <View style={styles.screen}>
      <AppText variant="heading">Aconteceu um erro</AppText>
      <Button
        label={copied ? 'Copiado' : 'Copiar log'}
        icon={copied ? 'check' : 'copy'}
        variant="tonal"
        onPress={copy}
      />
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
      padding: spacing.xl,
      gap: spacing.lg,
      justifyContent: 'center',
    },
  });
