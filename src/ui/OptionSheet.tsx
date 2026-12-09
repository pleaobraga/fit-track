import { useContext, type ReactElement } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { SwitchTrack } from './SwitchRow';
import { ToastLayer } from './toast/ToastProvider';

export type Option<T extends string | number = number> = {
  value: T;
  label: string;
  icon?: IconName;
  /** A line under the label, in small muted type. */
  description?: string;
  /** Makes the row a switch drawn at its right, in this state. Only in a sheet without `value`. */
  switchValue?: boolean;
  /** Draws the label and the icon in the accent colour, and the icon's tile in a tinted accent, to stand out from the rest. */
  accent?: boolean;
  /** Draws the label and the icon in the danger colour, and the icon's tile in a tinted danger surface. */
  danger?: boolean;
  /**
   * Draws only the icon in a colour on its tinted tile; the label stays as the others'. 'work': the
   * work-set yellow ("Técnica da série", mockup 239 · Tela 7); 'secondary': the aqua ("Ajustes do
   * aparelho", the user on 09/12/2026: "deixe o ajuste do aparelho com a cor verde").
   */
  iconTone?: 'work' | 'secondary';
};

type Props<T extends string | number> = {
  visible: boolean;
  /** The text of the title, or what stands for it: a routine name with its tag (`RoutineTitle`). */
  title: string | ReactElement;
  /** A line under the title, in small muted type. */
  subtitle?: string;
  options: Option<T>[];
  /** The chosen option, drawn checked. Left out, the sheet is a list of actions: none is checked. */
  value?: T;
  /** The button under the list: "Cancelar" when left out. */
  closeLabel?: string;
  /**
   * A row under the options, in the accent colour with its icon, that is not a choice (mockup 39,
   * "+ Novo local"). With `checked` it stands for a value off the list ("✎ Outro valor", mockup
   * 174): a chevron at its right, or the check while that value is the chosen one.
   */
  action?: { label: string; icon: IconName; onPress: () => void; checked?: boolean };
  onSelect: (value: T) => void;
  onClose: () => void;
};

/** A bottom sheet with a short list of choices or actions. Picking one reports it right away. */
export function OptionSheet<T extends string | number>({
  visible,
  title,
  subtitle,
  options,
  value,
  closeLabel,
  action,
  onSelect,
  onClose,
}: Props<T>) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const choosing = value !== undefined;
  // The app root provides the insets; without them (tests) the sheet has no extra room below.
  const bottomInset = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  // A long list (many places) scrolls inside this height, so the title never leaves the screen.
  const listMaxHeight = useWindowDimensions().height * LIST_MAX_SHARE;
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        accessibilityLabel="Fechar"
        accessibilityRole="button"
        onPress={onClose}
        style={styles.backdrop}
      />
      <View style={[styles.sheet, { paddingBottom: spacing.xl + bottomInset }]}>
        {typeof title === 'string' ? (
          <AppText variant="heading" style={subtitle ? styles.titleWithSubtitle : styles.title}>
            {title}
          </AppText>
        ) : (
          <View style={subtitle ? styles.titleWithSubtitle : styles.title}>{title}</View>
        )}
        {subtitle ? (
          <AppText variant="caption" color={colors.textMuted} style={styles.subtitle}>
            {subtitle}
          </AppText>
        ) : null}
        <ScrollView
          testID="option-list"
          showsVerticalScrollIndicator={false}
          style={{ maxHeight: listMaxHeight }}
        >
          <View accessibilityRole={choosing ? 'radiogroup' : undefined}>
            {options.map((option) => {
              const selected = choosing && option.value === value;
              const isSwitch = !choosing && option.switchValue !== undefined;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole={choosing ? 'radio' : isSwitch ? 'switch' : 'button'}
                  // The line under the label is a hint, so the name of the row stays its label.
                  accessibilityLabel={option.description ? option.label : undefined}
                  accessibilityHint={option.description}
                  accessibilityState={
                    choosing
                      ? { checked: selected }
                      : isSwitch
                        ? { checked: option.switchValue }
                        : undefined
                  }
                  onPress={() => onSelect(option.value)}
                  style={({ pressed }) => [
                    styles.option,
                    option.description !== undefined && styles.optionWithLine,
                    pressed && styles.pressed,
                  ]}
                >
                  {option.icon ? (
                    <View
                      style={[
                        styles.tile,
                        option.accent && styles.tileAccent,
                        option.danger && styles.tileDanger,
                        option.iconTone === 'work' && styles.tileWork,
                        option.iconTone === 'secondary' && styles.tileSecondary,
                      ]}
                    >
                      <Icon
                        name={option.icon}
                        size={20}
                        color={
                          option.danger
                            ? colors.danger
                            : option.accent
                              ? colors.accent
                              : option.iconTone === 'work'
                                ? colors.workSet
                                : option.iconTone === 'secondary'
                                  ? colors.warmup
                                  : colors.textSecondary
                        }
                        testID={`option-icon-${option.icon}`}
                      />
                    </View>
                  ) : null}
                  <View style={styles.text}>
                    <AppText
                      variant="body"
                      style={selected && styles.selectedText}
                      color={
                        option.danger
                          ? colors.danger
                          : selected || option.accent
                            ? colors.accent
                            : colors.text
                      }
                    >
                      {option.label}
                    </AppText>
                    {option.description ? (
                      <AppText variant="caption" color={colors.textMuted}>
                        {option.description}
                      </AppText>
                    ) : null}
                  </View>
                  {selected ? <Icon name="check" size={20} color={colors.accent} /> : null}
                  {isSwitch ? <SwitchTrack value={option.switchValue === true} /> : null}
                </Pressable>
              );
            })}
          </View>
          {action ? (
            <Pressable
              accessibilityRole="button"
              accessibilityState={
                action.checked === undefined ? undefined : { checked: action.checked }
              }
              onPress={action.onPress}
              style={({ pressed }) => [styles.option, pressed && styles.pressed]}
            >
              <Icon
                name={action.icon}
                size={20}
                color={colors.accent}
                testID={`option-icon-${action.icon}`}
              />
              <AppText
                variant="body"
                color={colors.accent}
                style={[styles.text, action.checked === true && styles.selectedText]}
              >
                {action.label}
              </AppText>
              {action.checked === true ? (
                <Icon name="check" size={20} color={colors.accent} testID="option-action-check" />
              ) : action.checked === false ? (
                <Icon
                  name="chevron-right"
                  size={18}
                  color={colors.accent}
                  testID="option-action-chevron"
                />
              ) : null}
            </Pressable>
          ) : null}
        </ScrollView>
        <View style={styles.cancel}>
          <Button label={closeLabel ?? 'Cancelar'} variant="tonal" onPress={onClose} />
        </View>
      </View>
      <ToastLayer />
    </Modal>
  );
}

/** The share of the window height that the options may take before they scroll. */
const LIST_MAX_SHARE = 0.6;

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.background, opacity: 0.6 },
    sheet: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.xl,
      borderTopLeftRadius: radius.sheet,
      borderTopRightRadius: radius.sheet,
      backgroundColor: colors.surface1,
    },
    title: { marginBottom: spacing.sm },
    titleWithSubtitle: { marginBottom: spacing.xs },
    subtitle: { marginBottom: spacing.sm },
    option: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
    },
    // The icon of an action sits in a rounded square to the left of its label.
    tile: {
      width: 40,
      height: 40,
      borderRadius: radius.md,
      backgroundColor: colors.surface2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tileAccent: { backgroundColor: colors.accentTile },
    tileDanger: { backgroundColor: colors.dangerSurface },
    tileWork: { backgroundColor: colors.workSetTile },
    tileSecondary: { backgroundColor: colors.warmupTile },
    optionWithLine: { paddingVertical: spacing.md },
    // The label and the line under it, in one column that takes the room left of the row.
    text: { flex: 1 },
    pressed: { backgroundColor: colors.surface2 },
    selectedText: { fontFamily: fontFamilies.semiBold },
    cancel: { marginTop: spacing.lg },
  });
