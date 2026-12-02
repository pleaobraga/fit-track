import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { HistoryFilter } from '@/db/repositories/workoutQueries';
import { spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Screen } from '@/ui/Screen';
import { Segmented } from '@/ui/Segmented';

import { ExercisesSection } from './ExercisesSection';
import { HistorySection } from './HistorySection';
import { SimulatorSection } from './SimulatorSection';
import { WeekSection } from './WeekSection';

export type AnalysisSection = 'workouts' | 'exercises' | 'week' | 'simulator';

const SECTION_OPTIONS: { value: AnalysisSection; label: string }[] = [
  { value: 'workouts', label: 'Treinos' },
  { value: 'exercises', label: 'Exercícios' },
  { value: 'week', label: 'Semana' },
  { value: 'simulator', label: 'Simulador' },
];

/** The analyses tab: the Treinos / Exercícios / Semana / Simulador selector and the section chosen. */
export default function AnalysisScreen() {
  const [section, setSection] = useState<AnalysisSection>('workouts');
  // Kept here, not in the section, which is unmounted when another one is chosen.
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');
  // Likewise the Monday of the week shown; null follows the week of today.
  const [week, setWeek] = useState<string | null>(null);

  return (
    <Screen inTab>
      <AppText variant="title" numberOfLines={1} style={styles.title}>
        Análises
      </AppText>
      <Segmented options={SECTION_OPTIONS} value={section} onChange={setSection} dense />
      <View style={styles.section}>
        {section === 'workouts' ? (
          <HistorySection filter={historyFilter} onFilterChange={setHistoryFilter} />
        ) : null}
        {section === 'exercises' ? <ExercisesSection /> : null}
        {section === 'week' ? <WeekSection week={week} onWeekChange={setWeek} /> : null}
        {section === 'simulator' ? <SimulatorSection /> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { paddingTop: spacing.lg, marginBottom: spacing.md },
  section: { flex: 1 },
});
