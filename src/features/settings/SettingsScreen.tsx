import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';

import { APP_VERSION } from '@/appInfo';
import { useDb } from '@/db/DbProvider';
import {
  getSettings,
  pauseDefaults,
  updateSettings,
  type Settings,
} from '@/db/repositories/settings';
import type { PauseDefaults } from '@/domain/techniques/types';
import { ShortPauseSheet } from './ShortPauseSheet';
import { formatClockTime } from '@/domain/duration';
import { todayIsoDate } from '@/domain/dates';
import { formatLoadStep } from '@/domain/load';
import { keyNotice, updatedText } from '@/domain/garmin/text';
import { formatErrorLog, listErrors } from '@/errors/errorLog';
import { reportError } from '@/errors/reportError';
import { useAttempt } from '@/errors/useAttempt';
import {
  digitsFromSeconds,
  parsePadValue,
  pressKey,
  type PadKey,
  type PadMode,
} from '@/features/workout/numberPadInput';
import { ValueEditScreen } from '@/features/workout/ValueEditScreen';
import { useNow } from '@/features/workout/useNow';
import { useGarminState } from '@/garmin/useGarminState';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import {
  fontFamilies,
  radius,
  spacing,
  THEMES,
  THEME_OPTIONS,
  type ColorPalette,
  type ThemeId,
} from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon, type IconName } from '@/ui/Icon';
import { OptionSheet } from '@/ui/OptionSheet';
import { Screen } from '@/ui/Screen';
import { ToastLayer } from '@/ui/toast/ToastProvider';
import { useToast } from '@/ui/toast/useToast';

import { garminRow } from './garminRow';
import {
  DEFAULT_REST_OPTIONS,
  isListed,
  labelFor,
  LOAD_STEP_OPTIONS,
  SECONDS_PER_SET_OPTIONS,
  type Option,
} from './options';
import { SettingRow } from './SettingRow';

const SCREEN = 'Configurações';

type NumericSettingKey = Exclude<keyof Settings, 'theme'>;

type ChoiceDefinition = {
  key: NumericSettingKey;
  label: string;
  hint: string;
  icon: IconName;
  tone: 'accent' | 'warmup';
  options: Option[];
  format: (value: number) => string;
  /** How "Outro valor" is typed: a load in kg or a time on the clock (mockups 174 and 175). */
  pad: Extract<PadMode, 'load' | 'seconds'>;
};

/** The editor of "Outro valor": the setting, what is typed, and whether the next key starts over. */
type Typing = { definition: ChoiceDefinition; text: string; fresh: boolean };

/** The text the editor starts from: the value now set, as the pad holds it. */
function padText(pad: ChoiceDefinition['pad'], value: number): string {
  return pad === 'seconds' ? digitsFromSeconds(value) : formatLoadStep(value);
}

/**
 * The decimal digits the pad takes: the only load typed here is the load step, which takes two
 * (1,25 kg; user, 07/12/2026), while the loads of the sets keep one.
 */
function decimalsOf(pad: ChoiceDefinition['pad']): number {
  return pad === 'load' ? 2 : 1;
}

/** The typed number, when the setting can take it: a time from 1 s, a load above 0 kg. */
function typedValue({ definition, text }: Typing): number | null {
  const value = parsePadValue(text, definition.pad, decimalsOf(definition.pad));
  return value !== null && value > 0 ? value : null;
}

const secondsPerSet: ChoiceDefinition = {
  key: 'secondsPerSet',
  label: 'Tempo por série',
  hint: 'duração média de uma série',
  icon: 'clock',
  tone: 'accent',
  options: SECONDS_PER_SET_OPTIONS,
  format: formatClockTime,
  pad: 'seconds',
};

const defaultRest: ChoiceDefinition = {
  key: 'defaultRestSeconds',
  label: 'Descanso padrão',
  hint: 'quando a ficha não define',
  icon: 'timer',
  tone: 'warmup',
  options: DEFAULT_REST_OPTIONS,
  format: formatClockTime,
  pad: 'seconds',
};

const loadStep: ChoiceDefinition = {
  key: 'loadStepGrams',
  // Name, line and icon of mockups 172 and 173 (G2).
  label: 'Incremento da carga',
  hint: 'quanto cada + e − soma ou tira',
  icon: 'diff',
  tone: 'accent',
  options: LOAD_STEP_OPTIONS,
  format: (grams) => `${formatLoadStep(grams)} kg`,
  pad: 'load',
};

/** Settings tab (mockups 95 Option 1 & 113 Option 3): grouped Treino, Aparência and Sobre cards + local-data notice. */
export default function SettingsScreen() {
  const db = useDb();
  const toast = useToast();
  const attempt = useAttempt(SCREEN);
  const { themeId, colors, setThemeId } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [settings, setSettings] = useState(() => getSettings(db));
  const [editing, setEditing] = useState<ChoiceDefinition | null>(null);
  const [editingTheme, setEditingTheme] = useState(false);
  const [editingPause, setEditingPause] = useState(false);

  const savePause = (value: PauseDefaults) => {
    setEditingPause(false);
    const change = {
      restPauseSeconds: value.rest_pause,
      myoRepsSeconds: value.myo_reps,
      clusterSeconds: value.cluster,
    };
    if (!attempt('salvar pausa curta', () => updateSettings(db, change))) return;
    setSettings((current) => ({ ...current, ...change }));
    toast.show({ message: 'Configuração salva' });
  };
  const [typing, setTyping] = useState<Typing | null>(null);
  const router = useRouter();
  const garmin = useGarminState();

  const choose = (definition: ChoiceDefinition, value: number) => {
    setEditing(null);
    if (!attempt('salvar ajuste', () => updateSettings(db, { [definition.key]: value }))) return;
    setSettings((current) => ({ ...current, [definition.key]: value }));
    toast.show({ message: 'Configuração salva' });
  };

  // "✎ Outro valor": the app's number editor, without − and + (mockups 174 and 175).
  const typeOther = (definition: ChoiceDefinition) => {
    setEditing(null);
    setTyping({ definition, text: padText(definition.pad, settings[definition.key]), fresh: true });
  };

  const pressTypingKey = (key: PadKey) =>
    setTyping((current) =>
      current === null
        ? null
        : {
            ...current,
            text: pressKey(
              current.text,
              key,
              current.definition.pad,
              current.fresh,
              decimalsOf(current.definition.pad),
            ),
            fresh: false,
          },
    );

  const confirmTyping = () => {
    if (typing === null) return;
    const value = typedValue(typing);
    if (value === null) return;
    setTyping(null);
    choose(typing.definition, value);
  };

  const chooseTheme = (next: ThemeId) => {
    setEditingTheme(false);
    if (!attempt('salvar tema', () => updateSettings(db, { theme: next }))) return;
    setThemeId(next);
    setSettings((current) => ({ ...current, theme: next }));
    toast.show({ message: 'Configuração salva' });
  };

  const copyErrorLog = async () => {
    try {
      await Clipboard.setStringAsync(formatErrorLog(listErrors(db)));
      toast.show({ message: 'Registro copiado' });
    } catch (error) {
      reportError(error, { screen: SCREEN, action: 'copiar registro de erros' });
    }
  };

  const renderChoice = (definition: ChoiceDefinition, last = false) => (
    <SettingRow
      label={definition.label}
      hint={definition.hint}
      icon={definition.icon}
      iconColor={definition.tone === 'warmup' ? colors.warmup : colors.accent}
      iconBg={definition.tone === 'warmup' ? colors.warmupTile : colors.accentTile}
      last={last}
      onPress={() => setEditing(definition)}
      right={
        <>
          <AppText variant="number" style={styles.value}>
            {labelFor(definition.options, settings[definition.key], definition.format)}
          </AppText>
          <Icon name="chevron-right" size={17} color={colors.textMuted} />
        </>
      }
    />
  );

  return (
    <Screen inTab scroll>
      <AppText variant="title" style={styles.title}>
        Configurações
      </AppText>

      <SectionTitle>Treino</SectionTitle>
      <View style={styles.card}>
        {renderChoice(secondsPerSet)}
        {renderChoice(defaultRest)}
        {renderChoice(loadStep)}
        <SettingRow
          label="Pausa curta"
          hint="rest-pause, myo-reps e cluster"
          icon="timer"
          iconColor={colors.warmup}
          iconBg={colors.warmupTile}
          last
          onPress={() => setEditingPause(true)}
          right={<Icon name="chevron-right" size={17} color={colors.textMuted} />}
        />
      </View>

      <SectionTitle>Aparência</SectionTitle>
      <View style={styles.card}>
        <SettingRow
          label="Tema"
          hint="cores do aplicativo"
          icon="palette"
          iconColor={colors.warmup}
          iconBg={colors.warmupTile}
          last
          onPress={() => setEditingTheme(true)}
          right={
            <>
              <View style={styles.swatches}>
                <View style={[styles.swatch, { backgroundColor: colors.accentFill }]} />
                <View style={[styles.swatch, { backgroundColor: colors.warmupFill }]} />
              </View>
              <AppText variant="heading" style={styles.themeValue}>
                {THEMES[themeId].name}
              </AppText>
              <Icon name="chevron-right" size={17} color={colors.textMuted} />
            </>
          }
        />
      </View>

      <SectionTitle>Prova</SectionTitle>
      <View style={styles.card}>
        <SettingRow
          label="Prova: ligar ao computador"
          hint="WebRTC, só nesta versão de teste"
          icon="smartphone"
          iconColor={colors.accent}
          iconBg={colors.surface0}
          last
          onPress={() => router.push('/prova')}
          right={<Icon name="chevron-right" size={18} color={colors.textMuted} />}
        />
      </View>

      <SectionTitle>Relógio</SectionTitle>
      <View style={styles.card}>
        <GarminSettingRow garmin={garmin} onPress={() => router.push('/settings/garmin')} />
      </View>

      <SectionTitle>Sobre</SectionTitle>
      <View style={styles.card}>
        <SettingRow
          label="Versão do app"
          icon="smartphone"
          iconColor={colors.textMuted}
          iconBg={colors.surface0}
          right={
            <AppText variant="number" color={colors.textMuted} style={styles.value}>
              {APP_VERSION}
            </AppText>
          }
        />
        <SettingRow
          label="Registro de erros"
          hint="os últimos erros que o app encontrou"
          icon="file-text"
          iconColor={colors.textMuted}
          iconBg={colors.surface0}
          last
          onPress={copyErrorLog}
          right={
            <View style={styles.copyPill}>
              <Icon name="copy" size={14} color={colors.accent} />
              <AppText variant="caption" color={colors.accent} style={styles.copyText}>
                Copiar
              </AppText>
            </View>
          }
        />
      </View>

      <View style={styles.notice}>
        <Icon name="lock" size={16} color={colors.accent} />
        <AppText variant="label" color={colors.textSecondary} style={styles.noticeText}>
          Seus dados ficam só neste aparelho. Ainda não há backup: se o celular for perdido ou
          restaurado, o histórico vai junto.
        </AppText>
      </View>

      {editing ? (
        <OptionSheet
          visible
          title={editing.label}
          options={editing.options}
          value={settings[editing.key]}
          action={otherValueAction(editing, settings[editing.key], () => typeOther(editing))}
          onSelect={(value) => choose(editing, value)}
          onClose={() => setEditing(null)}
        />
      ) : null}

      {typing ? (
        <Modal
          visible
          animationType="fade"
          statusBarTranslucent
          // The hardware back leaves without keeping what was typed, like the arrow.
          onRequestClose={() => setTyping(null)}
        >
          <Screen>
            <ValueEditScreen
              field={typing.definition.pad}
              text={typing.text}
              value={parsePadValue(
                typing.text,
                typing.definition.pad,
                decimalsOf(typing.definition.pad),
              )}
              stepGrams={settings.loadStepGrams}
              canConfirm={typedValue(typing) !== null}
              context={{ title: typing.definition.label, subtitle: 'outro valor' }}
              kicker={null}
              onKey={pressTypingKey}
              onConfirm={confirmTyping}
              onBack={() => setTyping(null)}
            />
          </Screen>
          <ToastLayer />
        </Modal>
      ) : null}

      <OptionSheet
        visible={editingTheme}
        title="Tema"
        subtitle="As cores mudam na hora em todo o aplicativo."
        options={THEME_OPTIONS}
        value={themeId}
        onSelect={chooseTheme}
        onClose={() => setEditingTheme(false)}
      />
      {editingPause ? (
        <ShortPauseSheet
          visible
          value={pauseDefaults(settings)}
          onSave={savePause}
          onClose={() => setEditingPause(false)}
        />
      ) : null}
    </Screen>
  );
}

/** The last row of a setting's sheet: "Outro valor", with the value when it is off the list. */
function otherValueAction(definition: ChoiceDefinition, value: number, onPress: () => void) {
  const listed = isListed(definition.options, value);
  return {
    label: listed ? 'Outro valor' : `Outro valor · ${definition.format(value)}`,
    icon: 'edit' as const,
    checked: !listed,
    onPress,
  };
}

/** The Garmin row (mockups 257, 270 and 275 · opção 1). */
function GarminSettingRow({
  garmin,
  onPress,
}: {
  garmin: ReturnType<typeof useGarminState>;
  onPress: () => void;
}) {
  const now = useNow(60_000);
  const colors = useTheme().colors;
  const styles = useThemedStyles(createStyles);
  const row = garminRow({
    connected: garmin.connected === true,
    refused: garmin.lastReason === 'refused',
    notice: keyNotice(garmin.keyEndsOn, todayIsoDate(new Date(now))),
    updated: garmin.lastOkAt === null ? null : updatedText(garmin.lastOkAt, now),
  });
  const tone = { muted: colors.textMuted, caution: colors.caution, danger: colors.danger };
  return (
    <SettingRow
      label="Garmin"
      hint={row.hint}
      hintColor={tone[row.tone]}
      icon="watch"
      iconColor={colors.accent}
      iconBg={colors.accentTile}
      last
      onPress={onPress}
      right={
        <>
          {row.right === null ? null : (
            <AppText
              variant="body"
              color={colors.textMuted}
              numberOfLines={1}
              style={styles.garminStatus}
            >
              {row.right}
            </AppText>
          )}
          <Icon name="chevron-right" size={17} color={colors.textMuted} />
        </>
      }
    />
  );
}

function SectionTitle({ children }: { children: string }) {
  const colors = useTheme().colors;
  const styles = useThemedStyles(createStyles);
  return (
    <AppText variant="caption" color={colors.textMuted} style={styles.section}>
      {children}
    </AppText>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    // At the height of the titles of the other tabs (mockup 160, D22).
    title: { paddingTop: spacing.lg, marginBottom: spacing.xs },
    section: {
      marginTop: spacing.lg,
      marginBottom: spacing.xs,
      marginLeft: 2,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
      fontFamily: fontFamilies.semiBold,
    },
    card: {
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      overflow: 'hidden',
    },
    value: { fontSize: 18, lineHeight: 22 },
    themeValue: { fontSize: 16, lineHeight: 22 },
    garminStatus: { fontFamily: fontFamilies.medium, fontSize: 14, flexShrink: 1 },
    swatches: { flexDirection: 'row', alignItems: 'center', gap: 4, marginRight: 2 },
    swatch: { width: 10, height: 10, borderRadius: 5 },
    copyPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    copyText: { fontFamily: fontFamilies.semiBold },
    notice: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm,
      marginTop: spacing.lg,
      marginBottom: spacing.lg,
      padding: spacing.md,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    noticeText: { flex: 1, lineHeight: 20 },
  });
