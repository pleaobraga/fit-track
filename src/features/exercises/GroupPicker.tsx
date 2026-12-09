import type { Ref } from 'react';
import { StyleSheet, View, type HostInstance } from 'react-native';

import type { MuscleGroup } from '@/db/repositories/muscleGroups';
import { GROUP_NAME_MAX, fieldMaxLength } from '@/domain/names';
import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Chip } from '@/ui/Chip';
import { TextField } from '@/ui/TextField';

/** What is chosen: an existing group, "Outro" (a new group) or nothing yet. */
export type GroupChoice = { type: 'group'; id: string } | { type: 'other' } | null;

type Props = {
  groups: MuscleGroup[];
  choice: GroupChoice;
  onChoose: (choice: GroupChoice) => void;
  newGroupName: string;
  onChangeNewGroupName: (name: string) => void;
  /** The message for the group, shown under the options or, for "Outro", on its own field. */
  error?: string;
  /** The box of the "Outro" field and its caption, for the form to bring it into view. */
  newGroupRef?: Ref<HostInstance>;
};

/** The muscle group options of the exercise form, ending with "Outro" for a new group. */
export function GroupPicker({
  groups,
  choice,
  onChoose,
  newGroupName,
  onChangeNewGroupName,
  error,
  newGroupRef,
}: Props) {
  const colors = useColors();
  const isOther = choice?.type === 'other';
  return (
    <View style={styles.picker}>
      <AppText variant="caption" color={colors.textMuted}>
        Grupo muscular
      </AppText>
      <View testID="group-picker" style={styles.options}>
        {groups.map((group) => (
          <Chip
            key={group.id}
            label={group.name}
            selected={choice?.type === 'group' && choice.id === group.id}
            onPress={() => onChoose({ type: 'group', id: group.id })}
          />
        ))}
        {/* "+ Outro" is the add button of the list (mockup 156 · Option 2); groups you created
            look like the others. */}
        <Chip
          label="Outro"
          icon="plus"
          dashed
          selected={isOther}
          onPress={() => onChoose({ type: 'other' })}
        />
      </View>
      {isOther ? (
        <View ref={newGroupRef} style={styles.newGroup}>
          <TextField
            autoFocus
            label="Nome do grupo"
            value={newGroupName}
            maxLength={fieldMaxLength(GROUP_NAME_MAX, newGroupName)}
            onChangeText={onChangeNewGroupName}
            error={error}
          />
          <AppText variant="caption" color={colors.textMuted}>
            Digite o nome do grupo. Ele será criado ao salvar o exercício.
          </AppText>
        </View>
      ) : error ? (
        <AppText variant="caption" color={colors.danger}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  picker: { gap: 5 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  newGroup: { gap: 6, marginTop: spacing.xs },
});
