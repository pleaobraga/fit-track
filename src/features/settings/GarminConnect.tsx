import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { KEY_VALIDITIES, type KeyValidity } from '@/domain/garmin/types';
import { cleanKey, maskKey } from '@/garmin/keyStore';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon, type IconName } from '@/ui/Icon';
import { Segmented } from '@/ui/Segmented';

import { createGarminStyles } from './garminStyles';

/** Where Garmin Connect makes a personal API key. */
export const GARMIN_KEY_PAGE = 'https://connect.garmin.com/app/settings/personalApiToken';

const VALIDITY_LABELS: Record<KeyValidity, string> = {
  30: '30 dias',
  90: '90 dias',
  180: '180 dias',
  365: '1 ano',
};

export type ConnectOutcome = 'ok' | 'refused' | 'offline' | 'other';

const ERRORS: Record<Exclude<ConnectOutcome, 'ok'>, string> = {
  refused: 'A Garmin não aceitou esta chave. Confira se copiou inteira.',
  offline: 'Sem internet agora. Tente de novo quando estiver conectado.',
  // (proposta) A limit or an answer nobody expected: neither is the key's fault.
  other: 'A Garmin não respondeu agora. Tente de novo mais tarde.',
};

type Props = {
  /** Tries the key with Garmin; saves everything only when it is accepted. */
  onConnect: (key: string, validity: KeyValidity) => Promise<ConnectOutcome>;
};

/** Connecting step by step (mockup 257 Tela 3, with the validity step of 270 Tela 2). */
export function GarminConnect({ onConnect }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const shared = useThemedStyles(createGarminStyles);
  const [key, setKey] = useState('');
  const [validity, setValidity] = useState<KeyValidity | null>(null);
  const [error, setError] = useState<Exclude<ConnectOutcome, 'ok'> | null>(null);
  const [busy, setBusy] = useState(false);

  const paste = async () => {
    const text = cleanKey(await Clipboard.getStringAsync().catch(() => ''));
    if (text === '') return;
    setKey(text);
    setError(null);
  };

  const connect = async () => {
    if (busy || key === '' || validity === null) return;
    setBusy(true);
    setError(null);
    const outcome = await onConnect(key, validity).catch((): ConnectOutcome => 'other');
    setBusy(false);
    if (outcome !== 'ok') setError(outcome);
  };

  return (
    <>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={shared.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[shared.card, shared.statusCard, styles.intro]}>
          <View style={[shared.tile, { backgroundColor: colors.accentTile }]}>
            <Icon name="watch" size={18} color={colors.accent} />
          </View>
          <View style={shared.statusText}>
            <AppText variant="body" style={shared.title}>
              Traga os dados do relógio
            </AppText>
            <AppText variant="body" color={colors.textMuted} style={[shared.sub, styles.introText]}>
              Batimento, calorias, zonas e tempo de recuperação de cada treino, da sua conta do
              Garmin Connect.
            </AppText>
          </View>
        </View>

        <Section>1 · Crie a chave</Section>
        <View style={[shared.card, styles.stepCard]}>
          <AppText variant="body" color={colors.textSecondary} style={styles.stepText}>
            No Garmin Connect, crie uma{' '}
            <AppText variant="body" color={colors.text} style={styles.bold}>
              Chave da API pessoal
            </AppText>{' '}
            e escolha a validade (até 1 ano). Ela aparece uma vez só: copie.
          </AppText>
          <Pressable
            accessibilityRole="link"
            onPress={() => void Linking.openURL(GARMIN_KEY_PAGE).catch(() => undefined)}
            style={({ pressed }) => [styles.ghost, pressed && shared.pressed]}
          >
            <Icon name="external-link" size={18} color={colors.accent} />
            <AppText variant="body" color={colors.accent} style={styles.ghostText}>
              Abrir o Garmin Connect
            </AppText>
          </Pressable>
        </View>

        <Section>2 · Cole a chave aqui</Section>
        <View
          testID="garmin-key-field"
          style={[styles.field, error === 'refused' && { borderColor: colors.danger }]}
        >
          <AppText
            variant="body"
            numberOfLines={1}
            color={key === '' ? colors.textFaint : colors.text}
            style={styles.fieldText}
          >
            {key === '' ? 'Chave da API pessoal' : maskKey(key)}
          </AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Colar a chave"
            hitSlop={6}
            onPress={() => void paste()}
            style={({ pressed }) => [shared.smallButton, pressed && shared.pressed]}
          >
            <Icon name="clipboard-paste" size={16} color={colors.accent} />
            <AppText variant="body" color={colors.accent} style={shared.smallButtonText}>
              Colar
            </AppText>
          </Pressable>
        </View>
        {error ? (
          <AppText
            variant="body"
            color={colors.danger}
            style={styles.error}
            testID="garmin-connect-error"
          >
            {ERRORS[error]}
          </AppText>
        ) : null}
        <Note icon="shield-check">
          A chave fica guardada só neste celular e serve só para ler os seus dados.
        </Note>

        <Section>3 · Qual validade você escolheu?</Section>
        <Segmented
          options={KEY_VALIDITIES.map((days) => ({
            value: String(days),
            label: VALIDITY_LABELS[days],
          }))}
          value={validity === null ? '' : String(validity)}
          onChange={(value) => setValidity(Number(value) as KeyValidity)}
        />
        <Note icon="info">
          O Garmin não informa ao app até quando a chave vale. Com isto o app avisa uma semana antes
          de ela vencer.
        </Note>
      </ScrollView>
      <View style={shared.foot}>
        <Button
          label="Ligar ao Garmin"
          icon="watch"
          variant="primary"
          disabled={busy || key === '' || validity === null}
          onPress={() => void connect()}
          testID="garmin-connect"
        />
      </View>
    </>
  );
}

function Section({ children }: { children: string }) {
  const colors = useColors();
  const shared = useThemedStyles(createGarminStyles);
  return (
    <AppText variant="caption" color={colors.textMuted} style={shared.section}>
      {children}
    </AppText>
  );
}

export function Note({ icon, children }: { icon: IconName; children: string }) {
  const colors = useColors();
  const shared = useThemedStyles(createGarminStyles);
  return (
    <View style={shared.note}>
      <View style={shared.noteIcon}>
        <Icon name={icon} size={15} color={colors.textMuted} />
      </View>
      <AppText variant="body" color={colors.textMuted} style={shared.noteText}>
        {children}
      </AppText>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    intro: { alignItems: 'flex-start', paddingRight: 14 },
    introText: { lineHeight: 19 },
    stepCard: { paddingVertical: 12, paddingHorizontal: 14 },
    stepText: { fontSize: 14, lineHeight: 20 },
    bold: { fontFamily: fontFamilies.semiBold, fontSize: 14, lineHeight: 20 },
    ghost: {
      marginTop: 10,
      minHeight: 52,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
    },
    ghostText: { fontFamily: fontFamilies.semiBold, fontSize: 16 },
    field: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: 50,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      paddingLeft: 12,
      paddingRight: 6,
    },
    fieldText: { flex: 1, fontFamily: fontFamilies.medium, fontSize: 15, letterSpacing: 0.5 },
    error: { marginTop: 8, marginLeft: 2, fontSize: 13, lineHeight: 18 },
  });
