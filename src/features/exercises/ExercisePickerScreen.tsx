import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { SearchField } from '@/ui/SearchField';
import { TopBar } from '@/ui/TopBar';
import { slopTo48 } from '@/ui/touch';

import { GroupFilterStrip } from './GroupFilterStrip';
import { PickerRow } from './PickerRow';
import {
  deliverPickedIds,
  parseExclude,
  subscribeExerciseCreated,
  type PickerMode,
} from './pickerResult';
import { useExerciseFilter, INITIAL_ROWS } from './useExerciseFilter';
import { useExercises } from './useExercises';
import { useMuscleGroups } from './useMuscleGroups';

/** The typed text, trimmed, with its first letter in upper case: the name offered for a new exercise. */
function proposedName(query: string): string {
  const name = query.trim();
  return name.charAt(0).toLocaleUpperCase('pt-BR') + name.slice(1);
}

function addLabel(count: number): string {
  if (count === 0) return 'Adicionar exercícios';
  return count === 1 ? 'Adicionar 1 exercício' : `Adicionar ${count} exercícios`;
}

/**
 * `/pick-exercise`: search the exercises and choose one (`mode=single`) or several
 * (`mode=multiple`) for the screen that opened it, which gets the ids from `pickerResult`.
 * Exercises in `exclude` (comma-separated ids) are shown but cannot be chosen; `excludedNote` says
 * why, instead of "já está nesta ficha".
 */
export default function ExercisePickerScreen() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const params = useLocalSearchParams<{
    mode?: string;
    exclude?: string;
    title?: string;
    excludedNote?: string;
  }>();
  const mode: PickerMode = params.mode === 'single' ? 'single' : 'multiple';
  // A caller may name the screen; without a title it is titled by the mode, as it always was.
  const title =
    typeof params.title === 'string' && params.title !== ''
      ? params.title
      : mode === 'single'
        ? 'Trocar exercício'
        : 'Adicionar exercício';
  const excludedNote =
    typeof params.excludedNote === 'string' && params.excludedNote !== ''
      ? params.excludedNote
      : undefined;
  const excluded = useMemo(() => new Set(parseExclude(params.exclude)), [params.exclude]);
  const { items, reload } = useExercises();
  const groups = useMuscleGroups();
  const [query, setQuery] = useState('');
  const [checked, setChecked] = useState<string[]>([]);
  const { groupId, setGroupId, visible } = useExerciseFilter(items, groups, query);

  // The form opened by "Criar" reports the exercise it saved: it comes back checked, or, in
  // single mode, is delivered at once (the form closes itself, this call closes the picker).
  useEffect(
    () =>
      subscribeExerciseCreated((id) => {
        if (mode === 'single') {
          deliverPickedIds([id]);
          router.back();
          return;
        }
        reload();
        setChecked((current) => (current.includes(id) ? current : [...current, id]));
      }),
    [mode, reload, router],
  );

  const choose = (id: string) => {
    if (mode === 'single') {
      deliverPickedIds([id]);
      router.back();
      return;
    }
    setChecked((current) =>
      current.includes(id) ? current.filter((other) => other !== id) : [...current, id],
    );
  };

  const add = () => {
    deliverPickedIds(checked);
    router.back();
  };

  const name = proposedName(query);

  return (
    <Screen>
      <TopBar
        title={title}
        onBack={() => router.back()}
        right={
          mode === 'multiple' && checked.length > 0 ? (
            <View testID="picker-count" style={styles.countBadge}>
              <AppText variant="caption" color={colors.accent} style={styles.countText}>
                {`${checked.length} selec.`}
              </AppText>
            </View>
          ) : undefined
        }
      />
      <SearchField value={query} onChangeText={setQuery} placeholder="Buscar exercício" autoFocus />
      <GroupFilterStrip groups={groups} selectedId={groupId} onSelect={setGroupId} />
      <FlatList
        showsVerticalScrollIndicator={false}
        testID="picker-list"
        style={styles.list}
        data={visible}
        extraData={checked}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <PickerRow
            item={item}
            query={query}
            mode={mode}
            checked={checked.includes(item.id)}
            disabled={excluded.has(item.id)}
            disabledNote={excludedNote}
            onPress={() => choose(item.id)}
          />
        )}
        initialNumToRender={INITIAL_ROWS}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListEmptyComponent={
          <View style={styles.empty}>
            <AppText variant="heading">Nenhum exercício encontrado</AppText>
            {name !== '' ? (
              <>
                <AppText variant="body" color={colors.textMuted} style={styles.emptyText}>
                  {`Não há exercício com "${query.trim()}" no seu cadastro.`}
                </AppText>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/exercises/new', params: { name } })}
                  hitSlop={slopTo48(44)}
                  style={({ pressed }) => [styles.create, pressed && styles.createPressed]}
                >
                  <Icon name="plus" size={17} color={colors.accent} />
                  <AppText variant="label" color={colors.accent}>
                    {`Criar "${name}"`}
                  </AppText>
                </Pressable>
              </>
            ) : null}
          </View>
        }
      />
      {mode === 'multiple' ? (
        <View style={styles.footer}>
          <Button
            variant="primary"
            icon="plus"
            label={addLabel(checked.length)}
            disabled={checked.length === 0}
            onPress={add}
          />
        </View>
      ) : null}
    </Screen>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    list: { flex: 1 },
    countBadge: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: radius.full,
      backgroundColor: colors.accentTile,
      borderWidth: 0,
    },
    countText: { fontWeight: '600' },
    empty: { alignItems: 'center', marginTop: 70 },
    emptyText: { marginTop: spacing.xs, textAlign: 'center' },
    create: {
      alignSelf: 'stretch',
      minHeight: 44,
      marginTop: 18,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      borderWidth: 1,
      borderColor: colors.accent,
      borderRadius: radius.md,
    },
    createPressed: { opacity: 0.8 },
    // Full width line above the fixed button: cancels the screen's side padding.
    footer: {
      marginHorizontal: -spacing.xl,
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.line1,
    },
  });
