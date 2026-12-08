import { useContext, useEffect, useRef, useState, type ReactElement } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import {
  SETTING_NAME_MAX,
  SETTING_VALUE_MAX,
  draftsFor,
  draftsToSettings,
  newDraft,
  usesNumericKeyboard,
  type MachineSetting,
  type SettingDraft,
  type ShownSettings,
} from '@/domain/machineSettings';
import { useFootGuard } from '@/features/workout/useFootGuard';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, typography, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { ToastLayer } from '@/ui/toast/ToastProvider';
import { useKeyboardHeight } from '@/ui/useKeyboardHeight';

type Props = {
  visible: boolean;
  exerciseName: string;
  /** Null: without place (the default itself, never "Do padrão"). */
  placeName: string | null;
  shown: ShownSettings;
  /** Says whether it was saved: the sheet goes back to reading only then. */
  onSave: (settings: MachineSetting[]) => boolean;
  onClose: () => void;
  /** Opens on the fields even with settings to show (the box of the routine's exercise screen); "Cancelar" and a save close it. Default false. */
  opensOnFields?: boolean;
};

/** `saved` is reading, right after a save that went through. */
type Mode = 'read' | 'edit' | 'saved';

/** Something to read: a list, or a place left empty on purpose (which says so). */
function hasSomethingToRead(shown: ShownSettings): boolean {
  return shown.settings.length > 0 || shown.leftEmpty;
}

type FieldProps = {
  value: string;
  onChangeText: (text: string) => void;
  accessibilityLabel: string;
  placeholder: string;
  maxLength: number;
  /** Absent: the text keyboard. */
  keyboardType?: 'decimal-pad';
  centered?: boolean;
};

/** A field with the border and the background of the app's text fields, accent with the cursor. */
function Field({ centered = false, ...rest }: FieldProps) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      {...rest}
      placeholderTextColor={colors.textFaint}
      selectionColor={colors.accent}
      cursorColor={colors.accent}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        styles.field,
        centered ? styles.valueField : styles.nameField,
        focused && styles.focused,
      ]}
    />
  );
}

type RowProps = {
  draft: SettingDraft;
  onName: (text: string) => void;
  onValue: (text: string) => void;
  onRemove: () => void;
};

/** One setting while editing: the name, the value and the X (or a space where the X would be). */
function EditRow({ draft, onName, onValue, onRemove }: RowProps) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.editRow}>
      {draft.fixedName ? (
        <AppText variant="body" color={colors.textSecondary} style={styles.fixedName}>
          {draft.name}
        </AppText>
      ) : (
        <Field
          value={draft.name}
          onChangeText={onName}
          accessibilityLabel="Nome do ajuste"
          placeholder="Nome do ajuste"
          maxLength={SETTING_NAME_MAX}
        />
      )}
      <Field
        centered
        value={draft.value}
        onChangeText={onValue}
        accessibilityLabel={draft.name === '' ? 'Valor do ajuste' : `Valor de ${draft.name}`}
        placeholder="–"
        maxLength={SETTING_VALUE_MAX}
        // Follows the name as it is typed. The name is typed in its own field, so the value field is not
        // focused then: it opens with the keyboard of the new name the next time it is focused.
        keyboardType={usesNumericKeyboard(draft.name) ? 'decimal-pad' : undefined}
      />
      {draft.removable ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Tirar ${draft.name === '' ? 'ajuste' : draft.name}`}
          onPress={onRemove}
          style={styles.remove}
        >
          <Icon name="close" size={16} color={colors.textMuted} />
        </Pressable>
      ) : (
        <View style={styles.remove} />
      )}
    </View>
  );
}

type BodyProps = Pick<
  Props,
  'exerciseName' | 'placeName' | 'shown' | 'onSave' | 'onClose' | 'opensOnFields'
>;

/** Mounted each time the sheet opens: it starts from the list shown then. */
function SheetBody({
  exerciseName,
  placeName,
  shown,
  onSave,
  onClose,
  opensOnFields = false,
}: BodyProps) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  // Whether "Cancelar" leaves the sheet: only while it is still on the fields it opened on. A save that
  // went through ends that.
  const [startedOnFields, setStartedOnFields] = useState(
    () => opensOnFields || !hasSomethingToRead(shown),
  );
  const [mode, setMode] = useState<Mode>(startedOnFields ? 'edit' : 'read');
  const [drafts, setDrafts] = useState<SettingDraft[]>(() => draftsFor(shown));
  // What the last save that went through wrote, until the next edit.
  const [savedList, setSavedList] = useState<readonly MachineSetting[]>([]);

  // A save that went through: a list was written, so there is something to read, whenever the caller's
  // `shown` catches up with it; an empty list decides by what `shown` says is left (a place left empty on
  // purpose is read, otherwise there is nothing and the sheet closes).
  // Closing is asked once per save, whatever else changes while the sheet goes away.
  const closeAsked = useRef(false);
  useEffect(() => {
    if (mode !== 'saved' || closeAsked.current || savedList.length > 0) return;
    if (hasSomethingToRead(shown)) return;
    closeAsked.current = true;
    onClose();
  }, [mode, savedList, shown, onClose]);

  // "Editar" and "Salvar", "Cancelar" and "Fechar" are drawn in the same place: for a moment after the
  // mode changes the buttons ignore a press, so the second tap of a double tap does not land on the one
  // that replaced the first (a "Salvar" of the list that was only shown, a "Fechar" nobody asked for).
  const guarded = useFootGuard(mode, false, { atMount: false });

  const edit = () => {
    if (guarded()) return;
    setDrafts(draftsFor(shown));
    setSavedList([]);
    setMode('edit');
  };
  const change = (key: string, patch: Partial<Pick<SettingDraft, 'name' | 'value'>>) =>
    setDrafts((current) =>
      current.map((draft) => (draft.key === key ? { ...draft, ...patch } : draft)),
    );
  const save = () => {
    if (guarded()) return;
    const settings = draftsToSettings(drafts);
    if (!onSave(settings)) return;
    // Opened on the fields from a box that already shows the list: a save is the end of it.
    if (opensOnFields) {
      onClose();
      return;
    }
    closeAsked.current = false;
    setSavedList(settings);
    setStartedOnFields(false);
    setMode('saved');
  };
  const cancel = () => {
    if (guarded()) return;
    if (startedOnFields) onClose();
    else setMode('read');
  };

  const close = () => {
    if (guarded()) return;
    onClose();
  };

  const editing = mode === 'edit';
  // Reading right after a save, before the caller's `shown` has the new list: what was saved stands in, so
  // the sheet never says the place has nothing noted.
  const reading: ShownSettings =
    mode === 'saved' && savedList.length > 0 && !hasSomethingToRead(shown)
      ? { settings: [...savedList], fromDefault: false, leftEmpty: false }
      : shown;
  return (
    <>
      <AppText variant="heading">Ajustes do aparelho</AppText>
      <AppText variant="caption" color={colors.textMuted} style={styles.subtitle}>
        {placeName === null ? exerciseName : `${exerciseName} · ${placeName}`}
      </AppText>
      <ScrollView
        style={styles.list}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {editing ? (
          <>
            <View testID="settings-rows" style={styles.rows}>
              {drafts.map((draft) => (
                <EditRow
                  key={draft.key}
                  draft={draft}
                  onName={(name) => change(draft.key, { name })}
                  onValue={(value) => change(draft.key, { value })}
                  onRemove={() =>
                    setDrafts((current) => current.filter((row) => row.key !== draft.key))
                  }
                />
              ))}
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => setDrafts((current) => [...current, newDraft(current)])}
              style={styles.add}
            >
              <Icon name="plus" size={18} color={colors.accent} />
              <AppText variant="heading" color={colors.accent}>
                Adicionar ajuste
              </AppText>
            </Pressable>
          </>
        ) : reading.settings.length === 0 ? (
          <AppText variant="body" color={colors.textMuted} style={styles.empty}>
            Nenhum ajuste anotado neste local.
          </AppText>
        ) : (
          <>
            {reading.settings.map((setting, index) => (
              <View key={index} style={styles.readRow}>
                <AppText variant="body" color={colors.textSecondary} style={styles.readName}>
                  {setting.name}
                </AppText>
                <AppText variant="body" style={styles.readValue}>
                  {setting.value}
                </AppText>
              </View>
            ))}
            {reading.fromDefault && placeName !== null ? (
              <AppText variant="caption" color={colors.textMuted} style={styles.fromDefault}>
                <AppText variant="caption" style={styles.fromDefaultLead}>
                  Do padrão.
                </AppText>
                {` Você ainda não mudou os ajustes deste aparelho neste local. O que mudar aqui vale só para ${placeName}.`}
              </AppText>
            ) : null}
          </>
        )}
      </ScrollView>
      {editing ? (
        <View testID="settings-buttons" style={[styles.buttons, styles.buttonsAfterRows]}>
          <View testID="settings-button-cell" style={styles.cell}>
            <Button label="Cancelar" variant="tonal" onPress={cancel} />
          </View>
          <View testID="settings-button-cell" style={styles.cell}>
            <Button label="Salvar" variant="primary" onPress={save} />
          </View>
        </View>
      ) : (
        <View testID="settings-buttons" style={[styles.buttons, styles.buttonsAfterList]}>
          <View testID="settings-button-cell" style={styles.cell}>
            <Button label="Fechar" variant="tonal" onPress={close} />
          </View>
          <View testID="settings-button-cell" style={styles.cell}>
            <Button label="Editar" variant="outline" icon="edit" onPress={edit} />
          </View>
        </View>
      )}
    </>
  );
}

/**
 * "Ajustes do aparelho" of an exercise at a place: opens to read (name on one side, value on the other),
 * "Editar" shows the fields. With nothing to show (and the place not left empty on purpose) it opens
 * straight on the fields. It knows nothing of workouts: the screen that opens it reads and saves.
 * After a save that went through it reads the list it saved (whenever the caller's `shown` catches up) or,
 * when the list saved is empty, closes unless `shown` says the place was left empty on purpose.
 */
export function MachineSettingsSheet({ visible, onClose, ...body }: Props): ReactElement {
  const styles = useThemedStyles(createStyles);
  // The app root provides the insets; without them (tests) the sheet has no extra room below.
  const bottomInset = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  const keyboardHeight = useKeyboardHeight();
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
      <View
        testID="machine-settings-sheet"
        style={[styles.sheet, { paddingBottom: spacing.xl + bottomInset + keyboardHeight }]}
      >
        <SheetBody {...body} onClose={onClose} />
      </View>
      <ToastLayer />
    </Modal>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.background, opacity: 0.6 },
    sheet: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      maxHeight: '90%',
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.xl,
      borderTopLeftRadius: radius.sheet,
      borderTopRightRadius: radius.sheet,
      backgroundColor: colors.surface1,
    },
    subtitle: { marginTop: spacing.xs, marginBottom: spacing.sm },
    // Takes the room the buttons leave and scrolls inside it.
    list: { flexGrow: 0, flexShrink: 1 },
    readRow: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
    },
    readName: { flex: 1 },
    readValue: {
      fontFamily: fontFamilies.semiBold,
      flexShrink: 0,
      maxWidth: '50%',
      textAlign: 'right',
    },
    fromDefault: { marginTop: spacing.md },
    fromDefaultLead: { fontFamily: fontFamilies.semiBold },
    empty: { paddingVertical: spacing.md },
    rows: { gap: spacing.sm },
    editRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    fixedName: { flex: 1 },
    field: {
      ...typography.body,
      height: 48,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      // Recessed like the app's text fields (mockup 176, G1).
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      color: colors.text,
    },
    nameField: { flex: 1 },
    valueField: { width: 86, textAlign: 'center' },
    focused: { borderColor: colors.accent },
    // 40 wide inside the row (a touch outside the list's content is not delivered), the icon where it was: at
    // the right, 4 in from the edge.
    remove: {
      width: 40,
      height: 48,
      paddingRight: spacing.xs,
      alignItems: 'flex-end',
      justifyContent: 'center',
    },
    add: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    buttons: { flexDirection: 'row', gap: spacing.md },
    // Reading: the list ends and the buttons follow. Editing: more room, after "Adicionar ajuste".
    buttonsAfterList: { marginTop: spacing.lg },
    buttonsAfterRows: { marginTop: spacing.xl },
    cell: { flex: 1 },
  });
