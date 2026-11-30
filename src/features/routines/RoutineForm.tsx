import { StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { TextField } from '@/ui/TextField';

import { RecurrenceSection } from './RecurrenceSection';
import { RestField } from './RestField';
import { StartDateField } from './StartDateField';
import { useRoutineEditorContext } from './RoutineEditorContext';
import { VariationTabs } from './VariationTabs';

type Props = {
  /** The message of a failed validation for the name, shown on the name field. */
  nameError?: string;
  /** Any other validation message, shown as a line above the fields. */
  formError?: string;
  onChangeName: (name: string) => void;
};

/** The routine's fields and the variation tabs: everything above the list of exercises. */
export function RoutineForm({ nameError, formError, onChangeName }: Props) {
  const editor = useRoutineEditorContext();
  const { draft } = editor;
  return (
    <View style={styles.form}>
      {formError ? (
        <View accessible accessibilityRole="alert">
          <AppText variant="label" color={colors.danger}>
            {formError}
          </AppText>
        </View>
      ) : null}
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
      <RecurrenceSection value={draft.recurrence} onChange={editor.setRecurrence} />
      {editor.used ? null : (
        <StartDateField value={draft.startDate} onChange={editor.setStartDate} />
      )}
      <View style={styles.variations}>
        <AppText variant="caption" color={colors.textMuted}>
          Variações e exercícios
        </AppText>
        <VariationTabs
          routineName={draft.name}
          count={draft.variations.length}
          selected={editor.selectedVariation}
          onSelect={editor.selectVariation}
          onDuplicate={editor.duplicateVariation}
          onRemove={editor.removeVariation}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.sm },
  pair: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  half: { flex: 1 },
  variations: { gap: 5 },
});
