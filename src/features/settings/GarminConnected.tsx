import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { keyNoticeText, longDate, type KeyNotice } from '@/domain/garmin/text';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon, type IconName } from '@/ui/Icon';

import { Note } from './GarminConnect';
import { createGarminStyles } from './garminStyles';

type Props = {
  /** The key was refused at the last try: it expired or was deleted (mockup 270 Tela 5). */
  refused: boolean;
  /** The key's last week or its end past (270 Tela 3 B, 271 Tela 2), else null. */
  notice: KeyNotice | null;
  keyEndsOn: string | null;
  /** "hoje, 08:31"; null before the first sync worked. */
  updated: string | null;
  workoutsWithWatch: string;
  running: boolean;
  onUpdate: () => void;
  onChangeKey: () => void;
  onDisconnect: () => void;
};

/** The connected screen (mockup 257 Tela 5, the sentence of 268 Tela 6, the notices of 270). */
export function GarminConnected({
  refused,
  notice,
  keyEndsOn,
  updated,
  workoutsWithWatch,
  running,
  onUpdate,
  onChangeKey,
  onDisconnect,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const shared = useThemedStyles(createGarminStyles);
  const warning = notice !== null && !refused ? notice : null;

  return (
    <>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={shared.content}>
        {refused ? (
          <>
            <StatusCard
              icon="circle-x"
              color={colors.danger}
              tile={colors.dangerSurface}
              title="A Garmin não aceitou a chave"
              sub="Ela venceu ou foi apagada. Os dados já trazidos continuam aqui."
              subColor={colors.textSecondary}
            />
            <View style={styles.changeKey}>
              <Button label="Trocar a chave" icon="key" variant="primary" onPress={onChangeKey} />
            </View>
          </>
        ) : warning !== null ? (
          <StatusCard
            icon="alert"
            color={colors.caution}
            tile={colors.cautionTile}
            title={capitalize(keyNoticeText(warning))}
            sub="Crie outra no Garmin Connect e troque aqui."
            subColor={colors.textSecondary}
          />
        ) : (
          <StatusCard
            icon="circle-check"
            color={colors.warmup}
            tile={colors.warmupTile}
            title="Ligado ao Garmin"
            sub={keyEndsOn === null ? null : `a chave vale até ${longDate(keyEndsOn)}`}
          />
        )}

        <AppText variant="caption" color={colors.textMuted} style={shared.section}>
          Dados
        </AppText>
        <View style={shared.card}>
          <Row
            icon="clock"
            color={colors.textSecondary}
            tile={colors.surface0}
            title="Última atualização"
            sub={updated ?? 'ainda não buscou'}
            right={
              refused ? null : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: running, busy: running }}
                  disabled={running}
                  hitSlop={7}
                  onPress={onUpdate}
                  style={({ pressed }) => [
                    shared.smallButton,
                    pressed && shared.pressed,
                    running && shared.busy,
                  ]}
                >
                  <Icon name="refresh" size={15} color={colors.accent} />
                  <AppText variant="body" color={colors.accent} style={shared.smallButtonText}>
                    {running ? 'Buscando…' : 'Atualizar'}
                  </AppText>
                </Pressable>
              )
            }
          />
          <Row
            icon="activity"
            color={colors.warmup}
            tile={colors.warmupTile}
            title="Treinos com o relógio"
            sub={workoutsWithWatch}
            divided
            last={refused}
          />
          {refused ? null : (
            <Row
              icon="key"
              color={colors.caution}
              tile={colors.cautionTile}
              title="Trocar a chave"
              sub={
                warning?.kind === 'expired'
                  ? `a atual venceu em ${longDate(warning.on)}`
                  : warning !== null && keyEndsOn !== null
                    ? `a atual vale até ${longDate(keyEndsOn)}`
                    : 'quando ela vencer ou for apagada'
              }
              divided
              last
              onPress={onChangeKey}
            />
          )}
        </View>
        <Note icon="info">
          O app só busca quando você toca em Atualizar e, uma vez por dia, na primeira vez que você
          abre a aba Saúde. Sem internet, tudo continua funcionando.
        </Note>
      </ScrollView>
      <View style={shared.foot}>
        <Button
          label="Desligar do Garmin"
          icon="unlink"
          variant="dangerText"
          onPress={onDisconnect}
        />
      </View>
    </>
  );
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function StatusCard({
  icon,
  color,
  tile,
  title,
  sub,
  subColor,
}: {
  icon: IconName;
  color: string;
  tile: string;
  title: string;
  sub: string | null;
  subColor?: string;
}) {
  const colors = useColors();
  const shared = useThemedStyles(createGarminStyles);
  return (
    <View style={[shared.card, shared.statusCard]} testID="garmin-status">
      <View style={[shared.tile, { backgroundColor: tile }]}>
        <Icon name={icon} size={18} color={color} />
      </View>
      <View style={shared.statusText}>
        <AppText variant="body" style={shared.title}>
          {title}
        </AppText>
        {sub === null ? null : (
          <AppText variant="body" color={subColor ?? colors.textMuted} style={shared.sub}>
            {sub}
          </AppText>
        )}
      </View>
    </View>
  );
}

function Row({
  icon,
  color,
  tile,
  title,
  sub,
  right,
  divided = false,
  last = false,
  onPress,
}: {
  icon: IconName;
  color: string;
  tile: string;
  title: string;
  sub: string;
  right?: ReactNode;
  divided?: boolean;
  last?: boolean;
  onPress?: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const shared = useThemedStyles(createGarminStyles);
  const body = (
    <>
      <View style={[shared.tile, { backgroundColor: tile }]}>
        <Icon name={icon} size={18} color={color} />
      </View>
      <View style={shared.statusText}>
        <AppText variant="body" style={shared.title}>
          {title}
        </AppText>
        <AppText variant="body" color={colors.textMuted} style={shared.sub}>
          {sub}
        </AppText>
      </View>
      {right}
      {onPress ? <Icon name="chevron-right" size={18} color={colors.textMuted} /> : null}
    </>
  );
  const style = [styles.row, divided && styles.divided, last && styles.last];
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [...style, pressed && shared.pressed]}
    >
      {body}
    </Pressable>
  ) : (
    <View style={style}>{body}</View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    changeKey: { marginTop: 10 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: spacing.md,
      paddingHorizontal: 12,
      minHeight: 64,
    },
    divided: { borderTopWidth: 1, borderTopColor: colors.line1 },
    last: {},
  });
