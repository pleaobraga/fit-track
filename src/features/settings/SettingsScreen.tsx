import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { APP_VERSION } from '@/appInfo';
import { useDb } from '@/db/DbProvider';
import { getSettings, updateSettings, type Settings } from '@/db/repositories/settings';
import { formatClockTime, formatSeconds } from '@/domain/duration';
import { formatLoad } from '@/domain/load';
import { formatErrorLog, listErrors } from '@/errors/errorLog';
import { reportError } from '@/errors/reportError';
import { useAttempt } from '@/errors/useAttempt';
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
import { useToast } from '@/ui/toast/useToast';

import {
  DEFAULT_REST_OPTIONS,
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
};

const secondsPerSet: ChoiceDefinition = {
  key: 'secondsPerSet',
  label: 'Tempo por série',
  hint: 'duração média de uma série',
  icon: 'clock',
  tone: 'accent',
  options: SECONDS_PER_SET_OPTIONS,
  format: formatSeconds,
};

const defaultRest: ChoiceDefinition = {
  key: 'defaultRestSeconds',
  label: 'Descanso padrão',
  hint: 'quando a ficha não define',
  icon: 'timer',
  tone: 'warmup',
  options: DEFAULT_REST_OPTIONS,
  format: formatClockTime,
};

const loadStep: ChoiceDefinition = {
  key: 'loadStepGrams',
  label: 'Passo da carga',
  hint: 'dos botões de mais e menos',
  icon: 'scale',
  tone: 'accent',
  options: LOAD_STEP_OPTIONS,
  format: (grams) => `${formatLoad(grams)} kg`,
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

  const choose = (definition: ChoiceDefinition, value: number) => {
    setEditing(null);
    if (!attempt('salvar ajuste', () => updateSettings(db, { [definition.key]: value }))) return;
    setSettings((current) => ({ ...current, [definition.key]: value }));
    toast.show({ message: 'Configuração salva' });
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
        {renderChoice(loadStep, true)}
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
          onSelect={(value) => choose(editing, value)}
          onClose={() => setEditing(null)}
        />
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
    </Screen>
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
