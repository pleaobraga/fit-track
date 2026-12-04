import { StyleSheet, View } from 'react-native';

import { useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { SwitchRow } from '@/ui/SwitchRow';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/useToast';

import { RecurrenceSection } from './RecurrenceSection';
import { RestField } from './RestField';
import { StartDateField } from './StartDateField';
import { useRoutineEditorContext } from './RoutineEditorContext';

type Props = {
  /** The message of a failed validation for the name, shown on the name field. */
  nameError?: string;
  onChangeName: (name: string) => void;
};

/** The Detalhes tab of the routine editor (mockups 87-88 Option 2): 3 tactile surface1 cards. */
export function RoutineForm({ nameError, onChangeName }: Props) {
  const styles = useThemedStyles(createStyles);
  const editor = useRoutineEditorContext();
  const toast = useToast();
  const { draft } = editor;
  const toggleVariations = (on: boolean) => {
    if (on) {
      editor.turnVariationsOn();
    } else if (!editor.turnVariationsOff()) {
      toast.warn({ message: 'Apague as outras variações para desligar.' });
    }
  };
  return (
    <View style={styles.form}>
      <View style={styles.card}>
        <View style={styles.pair}>
          <View style={styles.half}>
            <TextField
              label="Nome"
              value={draft.name}
              placeholder="Nome da ficha"
              error={nameError}
              onChangeText={onChangeName}
            />
          </View>
          <View style={styles.half}>
            <RestField value={draft.restSeconds} onChange={editor.setRestSeconds} />
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <RecurrenceSection
          value={draft.recurrence}
          onChange={editor.setRecurrence}
          onChangeType={editor.changeRecurrenceType}
        />
        {editor.used ? null : (
          <StartDateField value={draft.startDate} onChange={editor.setStartDate} />
        )}
      </View>

      <SwitchRow
        label="Variação de ficha"
        caption="versões diferentes da mesma ficha"
        value={editor.variationsOn}
        onChange={toggleVariations}
      />
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    form: { gap: spacing.md, paddingTop: spacing.xs },
    card: {
      gap: spacing.md,
      padding: spacing.md,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    pair: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    half: { flex: 1 },
  });
