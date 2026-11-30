import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import type { ErrorEntry } from '@/errors/errorLog';
import { useCopyLog } from '@/errors/useCopyLog';
import { colors, fontFamilies, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { IconButton } from '@/ui/IconButton';
import { TAB_BAR_HEIGHT } from '@/ui/layout';

import { ToastContext, type ToastApi, type ToastInput } from './useToast';

/** A confirmation toast goes away by itself after this long. */
const CONFIRMATION_MS = 4000;

const ACTION_HEIGHT = 34;
/** Grows the 34 pt action buttons to a 44 pt touch target without making them look taller. */
const ACTION_HIT_SLOP = { top: 5, bottom: 5 };

type ToastState =
  | ({ id: number; kind: 'confirmation' } & ToastInput)
  | { id: number; kind: 'error'; entry: ErrorEntry };

type Props = { children: ReactNode };

/** Shows one toast at a time, above the app content. A new toast replaces the current one. */
export function ToastProvider({ children }: Props) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const nextId = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const dismiss = useCallback(() => {
    clearTimer();
    setToast(null);
  }, [clearTimer]);

  const show = useCallback(
    (input: ToastInput) => {
      clearTimer();
      nextId.current += 1;
      const id = nextId.current;
      setToast({ id, kind: 'confirmation', ...input });
      timer.current = setTimeout(() => {
        timer.current = null;
        setToast((current) => (current?.id === id ? null : current));
      }, CONFIRMATION_MS);
    },
    [clearTimer],
  );

  const showError = useCallback(
    (entry: ErrorEntry) => {
      clearTimer();
      nextId.current += 1;
      setToast({ id: nextId.current, kind: 'error', entry });
    },
    [clearTimer],
  );

  const api = useMemo<ToastApi>(() => ({ show, showError }), [show, showError]);

  return (
    <ToastContext.Provider value={api}>
      <View style={styles.root}>
        {children}
        <ToastHost toast={toast} onDismiss={dismiss} />
      </View>
    </ToastContext.Provider>
  );
}

function ToastHost({ toast, onDismiss }: { toast: ToastState | null; onDismiss: () => void }) {
  // The app root provides the insets; without them (tests) the toast sits at the base offset.
  const bottomInset = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  if (toast === null) return null;
  return (
    <View
      pointerEvents="box-none"
      style={[styles.host, { bottom: bottomInset + TAB_BAR_HEIGHT + spacing.sm }]}
    >
      {toast.kind === 'error' ? (
        <ErrorToast key={toast.id} entry={toast.entry} onDismiss={onDismiss} />
      ) : (
        <ConfirmationToast key={toast.id} input={toast} onDismiss={onDismiss} />
      )}
    </View>
  );
}

function ConfirmationToast({ input, onDismiss }: { input: ToastInput; onDismiss: () => void }) {
  const { action } = input;
  return (
    <View
      testID="toast"
      accessibilityLiveRegion="polite"
      style={[styles.toast, styles.confirmation]}
    >
      <Icon name="check" size={17} color={colors.text} testID="toast-icon" />
      <View style={styles.message}>
        <AppText variant="body">{input.message}</AppText>
      </View>
      {action ? (
        <Pressable
          accessibilityRole="button"
          hitSlop={ACTION_HIT_SLOP}
          onPress={() => {
            // Dismiss first: the action may show a toast of its own.
            onDismiss();
            action.onPress();
          }}
          style={({ pressed }) => [
            styles.actionButton,
            styles.accentButton,
            pressed && styles.pressed,
          ]}
        >
          <AppText variant="label" color={colors.background} style={styles.buttonLabel}>
            {action.label}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

function ErrorToast({ entry, onDismiss }: { entry: ErrorEntry; onDismiss: () => void }) {
  const { copied, copy } = useCopyLog(entry);
  return (
    <View testID="toast" accessibilityLiveRegion="assertive" style={[styles.toast, styles.error]}>
      <Icon name="alert" size={17} color={colors.danger} />
      <View style={styles.message}>
        <AppText variant="body">Aconteceu um erro</AppText>
      </View>
      <Pressable
        accessibilityRole="button"
        hitSlop={ACTION_HIT_SLOP}
        onPress={copy}
        style={({ pressed }) => [
          styles.actionButton,
          styles.dangerButton,
          pressed && styles.pressed,
        ]}
      >
        <Icon name={copied ? 'check' : 'copy'} size={14} color={colors.background} />
        <AppText variant="label" color={colors.background} style={styles.buttonLabel}>
          {copied ? 'Copiado' : 'Copiar log'}
        </AppText>
      </Pressable>
      <IconButton icon="close" onPress={onDismiss} accessibilityLabel="Fechar" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  host: { position: 'absolute', left: spacing.md, right: spacing.md, elevation: 8, zIndex: 10 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.lg,
    shadowColor: colors.background,
    shadowOpacity: 0.5,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  confirmation: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md + 2,
    backgroundColor: colors.surface2,
  },
  error: {
    paddingVertical: spacing.xs,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    backgroundColor: colors.surface1,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  message: { flex: 1 },
  actionButton: {
    minHeight: ACTION_HEIGHT,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  accentButton: { backgroundColor: colors.accent },
  dangerButton: { backgroundColor: colors.danger },
  buttonLabel: { fontFamily: fontFamilies.semiBold },
  pressed: { opacity: 0.8 },
});
