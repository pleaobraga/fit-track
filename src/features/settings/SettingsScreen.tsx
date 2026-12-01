import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { APP_VERSION } from '@/appInfo';
import { useDb } from '@/db/DbProvider';
import { getSettings, updateSettings, type Settings } from '@/db/repositories/settings';
import { formatSeconds } from '@/domain/duration';
import { formatLoad } from '@/domain/load';
import { formatErrorLog, listErrors } from '@/errors/errorLog';
import { reportError } from '@/errors/reportError';
import { useAttempt } from '@/errors/useAttempt';
import { colors, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { OptionSheet } from '@/ui/OptionSheet';
import { Screen } from '@/ui/Screen';
import { useToast } from '@/ui/toast/useToast';
import { TopBar } from '@/ui/TopBar';

import {
  DEFAULT_REST_OPTIONS,
  labelFor,
  LOAD_STEP_OPTIONS,
  SECONDS_PER_SET_OPTIONS,
  type Option,
} from './options';
import { SettingRow } from './SettingRow';

const SCREEN = 'Configurações';

type ChoiceDefinition = {
  key: keyof Settings;
  label: string;
  hint: string;
  options: Option[];
  format: (value: number) => string;
};

const secondsPerSet: ChoiceDefinition = {
  key: 'secondsPerSet',
  label: 'Tempo por série',
  hint: 'duração média de uma série',
  options: SECONDS_PER_SET_OPTIONS,
  format: formatSeconds,
};

const defaultRest: ChoiceDefinition = {
  key: 'defaultRestSeconds',
  label: 'Descanso padrão',
  hint: 'quando a ficha não define',
  options: DEFAULT_REST_OPTIONS,
  format: formatSeconds,
};

const loadStep: ChoiceDefinition = {
  key: 'loadStepGrams',
  label: 'Passo da carga',
  hint: 'dos botões de mais e menos',
  options: LOAD_STEP_OPTIONS,
  format: (grams) => `${formatLoad(grams)} kg`,
};

export default function SettingsScreen() {
  const db = useDb();
  const router = useRouter();
  const toast = useToast();
  const attempt = useAttempt(SCREEN);
  const [settings, setSettings] = useState(() => getSettings(db));
  const [editing, setEditing] = useState<ChoiceDefinition | null>(null);

  const choose = (definition: ChoiceDefinition, value: number) => {
    setEditing(null);
    const saved = attempt('salvar ajuste', () => {
      updateSettings(db, { [definition.key]: value });
      setSettings((current) => ({ ...current, [definition.key]: value }));
    });
    if (saved) toast.show({ message: 'Configuração salva' });
  };

  const copyErrorLog = async () => {
    try {
      await Clipboard.setStringAsync(formatErrorLog(listErrors(db)));
      toast.show({ message: 'Registro copiado' });
    } catch (error) {
      reportError(error, { screen: SCREEN, action: 'copiar registro de erros' });
    }
  };

  const renderChoice = (definition: ChoiceDefinition) => (
    <SettingRow
      label={definition.label}
      hint={definition.hint}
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
    <Screen scroll>
      <TopBar title="Configurações" onBack={() => router.back()} />

      <SectionTitle>Estimativa de duração</SectionTitle>
      {renderChoice(secondsPerSet)}
      {renderChoice(defaultRest)}

      <SectionTitle>Registro de séries</SectionTitle>
      {renderChoice(loadStep)}

      <SectionTitle>Sobre</SectionTitle>
      <SettingRow
        label="Versão do app"
        right={
          <AppText variant="number" color={colors.textMuted} style={styles.value}>
            {APP_VERSION}
          </AppText>
        }
      />
      <SettingRow
        label="Registro de erros"
        hint="os últimos erros que o app encontrou"
        onPress={copyErrorLog}
        right={<Icon name="copy" size={17} color={colors.textMuted} />}
      />

      <View style={styles.notice}>
        <Icon name="alert" size={17} color={colors.accent} />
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
    </Screen>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <AppText variant="caption" color={colors.textMuted} style={styles.section}>
      {children}
    </AppText>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: spacing.lg, marginBottom: spacing.xs },
  value: { fontSize: 19, lineHeight: 24 },
  notice: {
    flexDirection: 'row',
    gap: spacing.md - 2,
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface1,
  },
  noticeText: { flex: 1, lineHeight: 20 },
});
