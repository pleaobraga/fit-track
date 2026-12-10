import { Redirect, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { dailyTryDue } from '@/domain/garmin/syncPlan';
import { updatedText } from '@/domain/garmin/text';
import { useNow } from '@/features/workout/useNow';
import { useGarminState } from '@/garmin/useGarminState';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { useToast } from '@/ui/toast/useToast';

import { CaloriesSection } from './CaloriesSection';
import { RecoverySection } from './RecoverySection';
import { SleepSection } from './SleepSection';
import { WorkoutsSection } from './WorkoutsSection';
import { useBody } from './useBody';

/**
 * The Saúde tab (mockups 258 Tela 6, 268 Tela 2, 269): the watch data in four sections, with
 * "Atualizar" beside the title. On its first opening of a day it tries one sync by itself.
 */
export default function BodyScreen() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const toast = useToast();
  const garmin = useGarminState();
  const data = useBody();
  const now = useNow(60_000);
  const { connected, running, lastTryAt, syncNow } = garmin;
  // Runs again when these change, but a try sets `lastTryAt` to today, so there is one a day.
  useFocusEffect(
    useCallback(() => {
      if (connected !== true || running) return;
      if (!dailyTryDue({ lastTryAt, now: Date.now() })) return;
      // The try of the day: silent when it fails (mockup 268 Tela 3 C).
      void syncNow({ quiet: true });
    }, [connected, running, lastTryAt, syncNow]),
  );

  if (garmin.connected === false) return <Redirect href="/settings/garmin" />;

  const updated = garmin.lastOkAt === null ? null : updatedText(garmin.lastOkAt, now);

  const update = async () => {
    const reason = await garmin.syncNow();
    if (reason === 'offline') {
      toast.warn({
        message:
          updated === null
            ? 'Sem internet agora.'
            : `Sem internet agora. Os dados são de ${updated}.`,
      });
    } else if (reason === 'refused') {
      // (proposta) The twin of the offline toast for a refused key.
      toast.warn({ message: 'A Garmin não aceitou a chave. Troque em Configurações › Garmin.' });
    } else if (reason === 'limited') {
      toast.warn({ message: 'A Garmin pediu um tempo. Tente de novo mais tarde.' });
    }
  };

  return (
    <Screen inTab>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <AppText variant="title">Saúde</AppText>
          <AppText variant="caption" color={colors.textMuted} style={styles.updated}>
            {garmin.running
              ? 'buscando os dados do relógio…'
              : updated === null
                ? 'ainda não buscou'
                : `atualizado ${updated}`}
          </AppText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: garmin.running, busy: garmin.running }}
          disabled={garmin.running}
          hitSlop={6}
          onPress={() => void update()}
          style={({ pressed }) => [
            styles.pill,
            pressed && styles.pressed,
            garmin.running && styles.busy,
          ]}
          testID="body-update"
        >
          <Icon
            name="refresh"
            size={15}
            color={garmin.running ? colors.textMuted : colors.accent}
          />
          <AppText
            variant="body"
            color={garmin.running ? colors.textMuted : colors.accent}
            style={styles.pillText}
          >
            {garmin.running ? 'Buscando…' : 'Atualizar'}
          </AppText>
        </Pressable>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {data.empty ? (
          <AppText variant="body" color={colors.textMuted} style={styles.waiting}>
            {garmin.running
              ? 'Buscando os dados do relógio…'
              : 'Ainda não há dados do relógio. Toque em Atualizar.'}
          </AppText>
        ) : (
          <>
            <RecoverySection recovery={data.recovery} vitals={data.vitals} now={now} />
            <SleepSection tonight={data.tonight} bars={data.nightBars} cross={data.cross} />
            <WorkoutsSection
              activities={data.activities}
              last={data.lastWorkout}
              noWatch={data.noWatch}
              onlyOnWatch={data.onlyOnWatch}
            />
            <CaloriesSection week={data.calories} />
          </>
        )}
        {updated === null ? null : (
          <View style={styles.foot}>
            <Icon name="watch" size={13} color={colors.textMuted} />
            <AppText variant="caption" color={colors.textMuted} style={styles.footText}>
              {`Dados do Garmin · atualizado ${updated}`}
            </AppText>
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
      paddingTop: spacing.lg,
      paddingBottom: 10,
    },
    headerText: { flexShrink: 1 },
    updated: { fontSize: 12.5, lineHeight: 16, marginTop: 1 },
    pill: {
      minHeight: 36,
      paddingHorizontal: 12,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    pillText: { fontFamily: fontFamilies.semiBold, fontSize: 14, lineHeight: 18 },
    pressed: { opacity: 0.7 },
    busy: { opacity: 0.6 },
    content: { paddingBottom: spacing.lg },
    waiting: { marginTop: spacing.xl, textAlign: 'center' },
    foot: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      marginTop: 16,
      marginBottom: 8,
      borderRadius: radius.md,
    },
    footText: { fontSize: 12, lineHeight: 16 },
  });
