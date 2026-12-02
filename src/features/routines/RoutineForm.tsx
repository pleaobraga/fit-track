import { StyleSheet, View } from 'react-native';

import {
  automaticVariationLabel,
  draftVariationLabels,
  VARIATION_NAME_MAX_LENGTH,
} from '@/domain/routines/recurrence';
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
  /** The message of a failed validation for the name of the selected variation. */
  variationNameError?: string;
  onChangeName: (name: string) => void;
};

/** The routine's fields and the variation tabs: everything above the list of exercises. */
export function RoutineForm({ nameError, variationNameError, onChangeName }: Props) {
  const editor = useRoutineEditorContext();
  const { draft, selectedVariation } = editor;
  const total = draft.variations.length;
  const typedName = draft.variations[selectedVariation]?.name;
  return (
    <View style={styles.form}>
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
      <RecurrenceSection
        value={draft.recurrence}
        onChange={editor.setRecurrence}
        onChangeType={editor.changeRecurrenceType}
      />
      {editor.used ? null : (
        <StartDateField value={draft.startDate} onChange={editor.setStartDate} />
      )}
      <View style={styles.variations}>
        <AppText variant="caption" color={colors.textMuted}>
          Variações e exercícios
        </AppText>
        <VariationTabs
          labels={draftVariationLabels(draft)}
          selected={selectedVariation}
          onSelect={editor.selectVariation}
          onDuplicate={editor.duplicateVariation}
          onRemove={editor.removeVariation}
        />
        <View style={styles.variationName}>
          <TextField
            label="Nome desta variação"
            maxLength={VARIATION_NAME_MAX_LENGTH}
            value={typedName ?? automaticVariationLabel(draft.name, selectedVariation, total)}
            error={variationNameError}
            onChangeText={(text) => editor.setVariationName(selectedVariation, text)}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.sm },
  pair: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  half: { flex: 1 },
  variations: { gap: 5 },
  variationName: { paddingTop: spacing.sm },
});
