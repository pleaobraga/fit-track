import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Screen } from '@/ui/Screen';
import { Segmented } from '@/ui/Segmented';

import { HistorySection } from './HistorySection';

export type AnalysisSection = 'workouts' | 'exercises' | 'simulator';

const SECTION_OPTIONS: { value: AnalysisSection; label: string }[] = [
  { value: 'workouts', label: 'Treinos' },
  { value: 'exercises', label: 'Exercícios' },
  { value: 'simulator', label: 'Simulador' },
];

/** The analyses tab: the Treinos / Exercícios / Simulador selector and the section chosen. */
export default function AnalysisScreen() {
  const [section, setSection] = useState<AnalysisSection>('workouts');

  return (
    <Screen inTab>
      <AppText variant="title" numberOfLines={1} style={styles.title}>
        Análises
      </AppText>
      <Segmented options={SECTION_OPTIONS} value={section} onChange={setSection} />
      <View style={styles.section}>
        {section === 'workouts' ? <HistorySection /> : null}
        {section === 'exercises' ? <AppText variant="body">Exercícios</AppText> : null}
        {section === 'simulator' ? <AppText variant="body">Simulador</AppText> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { paddingTop: spacing.lg, marginBottom: spacing.md },
  section: { flex: 1 },
});
