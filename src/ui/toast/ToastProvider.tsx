import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import type { ErrorEntry } from '@/errors/errorLog';
import { useCopyLog } from '@/errors/useCopyLog';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { TAB_BAR_HEIGHT } from '@/ui/layout';

import { SwipeToDismiss } from './SwipeToDismiss';
import { ToastContext, type ToastApi, type ToastInput, type WarningInput } from './useToast';

/** A confirmation toast goes away by itself after this long. */
const CONFIRMATION_MS = 4000;
/** An aviso stays a little longer: its message tends to be longer. */
const WARNING_MS = 6000;

const DISMISS_ACTIONS = [{ name: 'dismiss', label: 'Fechar' }];

const ACTION_HEIGHT = 34;
/** Grows the 34 pt action buttons to a 44 pt touch target without making them look taller. */
const ACTION_HIT_SLOP = { top: 5, bottom: 5 };

type ToastState =
  | ({ id: number; kind: 'confirmation' } & ToastInput)
  | ({ id: number; kind: 'warning' } & WarningInput)
  | { id: number; kind: 'error'; entry: ErrorEntry; message?: string };

/**
 * What a `ToastLayer` needs from the provider: the toast to draw, whether this layer is the topmost
 * open Modal, and a way to say that it is open (`register` gives back the way to say it closed).
 */
type LayerApi = {
  toast: ToastState | null;
  dismiss: (id: number) => void;
  topLayer: string | null;
  register: (layerId: string) => () => void;
};

/** Null outside a `ToastProvider`: a `ToastLayer` there draws nothing. */
const LayerContext = createContext<LayerApi | null>(null);

type Props = { children: ReactNode };

/**
 * Shows one toast at a time, above the app content. A new toast replaces the current one.
 *
 * A Modal is a window of its own above the app, so a toast in the app's root is hidden under an open
 * sheet. Each Modal puts a `ToastLayer` as its last child: while any is open, the topmost one draws the
 * toast (at the top of the screen, clear of the sheet) and the root draws none, so one copy exists.
 */
export function ToastProvider({ children }: Props) {
  const styles = useThemedStyles(createStyles);
  const [toast, setToast] = useState<ToastState | null>(null);
  // The open Modals' layers, oldest first: the last is the one on top.
  const [layers, setLayers] = useState<readonly string[]>([]);
  const nextId = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  /** Dismisses toast `id`; a toast that was replaced meanwhile (a slide-out finishing late) is left alone. */
  const dismiss = useCallback(
    (id: number) => {
      if (nextId.current !== id) return;
      clearTimer();
      setToast(null);
    },
    [clearTimer],
  );

  /** Shows a toast that goes away by itself after `ms`. */
  const showTimed = useCallback(
    (build: (id: number) => ToastState, ms: number) => {
      clearTimer();
      nextId.current += 1;
      const id = nextId.current;
      setToast(build(id));
      timer.current = setTimeout(() => {
        timer.current = null;
        setToast((current) => (current?.id === id ? null : current));
      }, ms);
    },
    [clearTimer],
  );

  const show = useCallback(
    (input: ToastInput) =>
      showTimed((id) => ({ id, kind: 'confirmation', ...input }), CONFIRMATION_MS),
    [showTimed],
  );

  const warn = useCallback(
    (input: WarningInput) =>
      showTimed((id) => ({ id, kind: 'warning', message: input.message }), WARNING_MS),
    [showTimed],
  );

  const showError = useCallback(
    (entry: ErrorEntry, message?: string) => {
      clearTimer();
      nextId.current += 1;
      setToast({ id: nextId.current, kind: 'error', entry, message });
    },
    [clearTimer],
  );

  const api = useMemo<ToastApi>(() => ({ show, warn, showError }), [show, warn, showError]);

  const register = useCallback((layerId: string) => {
    setLayers((current) => [...current, layerId]);
    return () => setLayers((current) => current.filter((id) => id !== layerId));
  }, []);

  const topLayer = layers[layers.length - 1] ?? null;
  const layerApi = useMemo<LayerApi>(
    () => ({ toast, dismiss, topLayer, register }),
    [toast, dismiss, topLayer, register],
  );

  return (
    <ToastContext.Provider value={api}>
      <LayerContext.Provider value={layerApi}>
        <View style={styles.root}>
          {children}
          {topLayer === null ? <ToastHost toast={toast} onDismiss={dismiss} /> : null}
        </View>
      </LayerContext.Provider>
    </ToastContext.Provider>
  );
}

/** The toast at the bottom of the screen, above the tab bar: where it shows with no Modal open. */
function ToastHost({
  toast,
  onDismiss,
}: {
  toast: ToastState | null;
  onDismiss: (id: number) => void;
}) {
  const styles = useThemedStyles(createStyles);
  // The app root provides the insets; without them (tests) the toast sits at the base offset.
  const bottomInset = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  if (toast === null) return null;
  return (
    <View
      testID="toast-host"
      pointerEvents="box-none"
      style={[styles.host, { bottom: bottomInset + TAB_BAR_HEIGHT + spacing.sm }]}
    >
      <ToastSwipe toast={toast} onDismiss={onDismiss} />
    </View>
  );
}

function ToastSwipe({ toast, onDismiss }: { toast: ToastState; onDismiss: (id: number) => void }) {
  return (
    <SwipeToDismiss key={toast.id} onDismiss={() => onDismiss(toast.id)}>
      <ToastBody toast={toast} onDismiss={() => onDismiss(toast.id)} />
    </SwipeToDismiss>
  );
}

/**
 * Goes as the last child of a Modal (a sheet, a menu, a dialog). While the Modal is open the toast is
 * drawn here, at the top of the screen below the status bar, over the backdrop and the sheet, instead
 * of at the bottom of the app where the Modal would hide it. With several Modals open only the topmost
 * draws it. Outside a `ToastProvider` it draws nothing.
 */
export function ToastLayer() {
  const styles = useThemedStyles(createStyles);
  const layers = useContext(LayerContext);
  const layerId = useId();
  const topInset = useContext(SafeAreaInsetsContext)?.top ?? 0;
  const register = layers?.register;
  // Before the first paint, so the toast never shows in the root and in the Modal at once.
  useLayoutEffect(() => register?.(layerId), [register, layerId]);
  if (layers === null || layers.toast === null || layers.topLayer !== layerId) return null;
  // A Modal is outside the root's gesture handler view, so the swipe needs one of its own.
  return (
    <GestureHandlerRootView
      testID="toast-host"
      style={[styles.host, { top: topInset + spacing.sm }]}
    >
      <ToastSwipe toast={layers.toast} onDismiss={layers.dismiss} />
    </GestureHandlerRootView>
  );
}

function ToastBody({ toast, onDismiss }: { toast: ToastState; onDismiss: () => void }) {
  switch (toast.kind) {
    case 'confirmation':
      return <ConfirmationToast input={toast} onDismiss={onDismiss} />;
    case 'warning':
      return <WarningToast message={toast.message} onDismiss={onDismiss} />;
    case 'error':
      return <ErrorToast entry={toast.entry} message={toast.message} onDismiss={onDismiss} />;
  }
}

type FrameProps = {
  kind: 'confirmation' | 'warning' | 'error';
  style: StyleProp<ViewStyle>;
  liveRegion: 'polite' | 'assertive';
  onDismiss: () => void;
  children: ReactNode;
};

/**
 * The box every toast shares; screen readers get a "Fechar" action in place of a close button.
 * `data-kind` names the kind of toast for tests; it changes nothing on the screen.
 */
function ToastFrame({ kind, style, liveRegion, onDismiss, children }: FrameProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <View
      testID="toast"
      data-kind={kind}
      accessibilityLiveRegion={liveRegion}
      accessibilityActions={DISMISS_ACTIONS}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'dismiss') onDismiss();
      }}
      style={[styles.toast, style]}
    >
      {children}
    </View>
  );
}

function ConfirmationToast({ input, onDismiss }: { input: ToastInput; onDismiss: () => void }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { action } = input;
  return (
    <ToastFrame
      kind="confirmation"
      style={styles.confirmation}
      liveRegion="polite"
      onDismiss={onDismiss}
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
          <AppText variant="label" color={colors.onAccent} style={styles.buttonLabel}>
            {action.label}
          </AppText>
        </Pressable>
      ) : null}
    </ToastFrame>
  );
}

function WarningToast({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <ToastFrame kind="warning" style={styles.warning} liveRegion="polite" onDismiss={onDismiss}>
      <Icon name="info" size={17} color={colors.info} testID="toast-icon" />
      <View style={styles.message}>
        <AppText variant="body">{message}</AppText>
      </View>
    </ToastFrame>
  );
}

function ErrorToast({
  entry,
  message = 'Aconteceu um erro',
  onDismiss,
}: {
  entry: ErrorEntry;
  message?: string;
  onDismiss: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { copied, copy } = useCopyLog(entry);
  return (
    <ToastFrame kind="error" style={styles.error} liveRegion="assertive" onDismiss={onDismiss}>
      <Icon name="alert" size={17} color={colors.danger} />
      <View style={styles.message}>
        <AppText variant="body">{message}</AppText>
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
        <Icon name={copied ? 'check' : 'copy'} size={14} color={colors.onAccent} />
        <AppText variant="label" color={colors.onAccent} style={styles.buttonLabel}>
          {copied ? 'Copiado' : 'Copiar log'}
        </AppText>
      </Pressable>
    </ToastFrame>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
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
    warning: {
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.md + 2,
      backgroundColor: colors.infoSurface,
      borderWidth: 1,
      borderColor: colors.infoLine,
    },
    error: {
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md + 2,
      backgroundColor: colors.dangerSurface,
      borderWidth: 1,
      borderColor: colors.dangerLine,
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
    accentButton: { backgroundColor: colors.accentFill },
    dangerButton: { backgroundColor: colors.danger },
    buttonLabel: { fontFamily: fontFamilies.semiBold },
    pressed: { opacity: 0.8 },
  });
