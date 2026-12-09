import { useContext, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import {
  EXTRA_KINDS,
  EXTRAS,
  MAX_PAUSE_SECONDS,
  MIN_PAUSE_SECONDS,
  PARTS,
  PARTS_KINDS,
  PAUSE_STEP_SECONDS,
  WAY_KINDS,
  WAYS,
} from '@/domain/techniques/catalog';
import {
  applyParts,
  clearAll,
  removeParts,
  setPauseSeconds,
  setWayValue,
  toggleExtra,
  toggleWay,
  type SetNumbers,
} from '@/domain/techniques/ops';
import { pauseSecondsOf } from '@/domain/techniques/summary';
import type { PartsKind, PauseDefaults, Technique, Tempo, Way } from '@/domain/techniques/types';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { Segmented } from '@/ui/Segmented';
import { ToastLayer } from '@/ui/toast/ToastProvider';
import { slopTo48 } from '@/ui/touch';

export type TechniqueTab = 'parts' | 'extras' | 'ways';

type Props = {
  visible: boolean;
  technique: Technique | null;
  /** The numbers of the set: turning parts on makes them the first part. */
  numbers: SetNumbers;
  /** "Técnica da 2ª série". */
  title: string;
  /** "Agachamento livre · trabalho". */
  subtitle: string;
  pauseDefaults: PauseDefaults;
  initialTab?: TechniqueTab;
  /** "Pronto": the edited technique, null when nothing is left. */
  onChange: (technique: Technique | null) => void;
  /** Closes with nothing changed (the backdrop, the back button) and after "Pronto". */
  onClose: () => void;
};

/** The content of the three tabs is this high, so the sheet keeps its height between them. */
const CONTENT_HEIGHT = 330;

/**
 * The technique of one set (mockup 227 · opção 1, with "Tirar tudo" of 229): three tabs, Partes,
 * Extras and Execução. It edits a copy and gives it back on "Pronto"; the caller decides what saving
 * means. Closing by the backdrop or the back button discards the copy.
 */
export function TechniqueSheet(props: Props) {
  return (
    <Modal
      visible={props.visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={props.onClose}
    >
      {props.visible ? <Body {...props} /> : null}
      <ToastLayer />
    </Modal>
  );
}

function Body({
  technique,
  numbers,
  title,
  subtitle,
  pauseDefaults,
  initialTab = 'parts',
  onChange,
  onClose,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const bottomInset = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  const [draft, setDraft] = useState<Technique | null>(technique);
  const [tab, setTab] = useState<TechniqueTab>(initialTab);
  const extrasOn = draft?.extras.length ?? 0;
  const waysOn = draft?.ways.length ?? 0;
  const chosen = draft?.parts?.kind ?? null;

  const chooseParts = (kind: PartsKind | null) => {
    if (kind === null) setDraft(removeParts(draft).technique);
    else setDraft(applyParts(draft, kind, numbers));
  };

  return (
    <>
      <Pressable
        accessibilityLabel="Fechar"
        accessibilityRole="button"
        onPress={onClose}
        style={styles.backdrop}
      />
      <View
        testID="technique-sheet"
        style={[styles.sheet, { paddingBottom: spacing.lg + bottomInset }]}
      >
        <View style={styles.head}>
          <View style={styles.headText}>
            <AppText variant="heading" style={styles.title} numberOfLines={1}>
              {title}
            </AppText>
            <AppText
              variant="caption"
              color={colors.textMuted}
              style={styles.subtitle}
              numberOfLines={1}
            >
              {subtitle}
            </AppText>
          </View>
          {draft !== null ? (
            <Pressable
              accessibilityRole="button"
              hitSlop={slopTo48(32)}
              onPress={() => setDraft(clearAll())}
              style={({ pressed }) => [styles.clear, pressed && styles.pressed]}
            >
              <AppText variant="label" color={colors.danger} style={styles.clearText}>
                Tirar tudo
              </AppText>
            </Pressable>
          ) : null}
        </View>
        <View style={styles.tabs}>
          <Segmented
            options={[
              { value: 'parts', label: 'Partes' },
              { value: 'extras', label: extrasOn > 0 ? `Extras · ${extrasOn}` : 'Extras' },
              { value: 'ways', label: waysOn > 0 ? `Execução · ${waysOn}` : 'Execução' },
            ]}
            value={tab}
            onChange={setTab}
          />
        </View>
        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentInner}
          showsVerticalScrollIndicator={false}
        >
          {tab === 'parts' ? (
            <>
              <View style={styles.grid}>
                <Tile label="Sem partes" on={chosen === null} onPress={() => chooseParts(null)} />
                {PARTS_KINDS.map((kind) => (
                  <Tile
                    key={kind}
                    label={PARTS[kind].name}
                    on={chosen === kind}
                    onPress={() => chooseParts(kind)}
                  />
                ))}
              </View>
              {chosen !== null ? (
                <AppText variant="caption" color={colors.textSecondary} style={styles.help}>
                  {PARTS[chosen].sentence}
                </AppText>
              ) : null}
              {chosen !== null && PARTS[chosen].hasPause && draft?.parts ? (
                <View style={styles.pauseRow}>
                  <View style={styles.flex}>
                    <AppText variant="body" style={styles.pauseLabel}>
                      Pausa curta
                    </AppText>
                    <AppText variant="caption" color={colors.textMuted}>
                      entre as partes
                    </AppText>
                  </View>
                  <Stepper
                    name="pausa curta"
                    value={pauseSecondsOf(draft.parts, pauseDefaults)}
                    format={(seconds) => `${seconds} s`}
                    min={MIN_PAUSE_SECONDS}
                    max={MAX_PAUSE_SECONDS}
                    step={PAUSE_STEP_SECONDS}
                    onChange={(seconds) => draft && setDraft(setPauseSeconds(draft, seconds))}
                  />
                </View>
              ) : null}
            </>
          ) : tab === 'extras' ? (
            <>
              <View style={styles.grid}>
                {EXTRA_KINDS.map((kind) => (
                  <Tile
                    key={kind}
                    label={EXTRAS[kind].name}
                    on={draft?.extras.some((extra) => extra.kind === kind) ?? false}
                    onPress={() => setDraft(toggleExtra(draft, kind))}
                  />
                ))}
              </View>
              <AppText variant="caption" color={colors.textSecondary} style={styles.help}>
                Depois da última repetição. O número de cada extra é anotado na faixa da série, na
                hora.
              </AppText>
            </>
          ) : (
            <>
              {WAY_KINDS.map((kind, index) => {
                const way = draft?.ways.find((item) => item.kind === kind) ?? null;
                return (
                  <WayRow
                    key={kind}
                    kind={kind}
                    way={way}
                    last={index === WAY_KINDS.length - 1}
                    onToggle={() => setDraft(toggleWay(draft, kind))}
                    onChange={(next) => setDraft(setWayValue(draft, next))}
                  />
                );
              })}
              <AppText variant="caption" color={colors.textSecondary} style={styles.help}>
                É só um lembrete na linha da técnica; não se anota.
              </AppText>
            </>
          )}
        </ScrollView>
        <View style={styles.done}>
          <Button
            label="Pronto"
            variant="primary"
            onPress={() => {
              onChange(draft);
              onClose();
            }}
          />
        </View>
      </View>
    </>
  );
}

function Tile({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      hitSlop={slopTo48(46)}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, on && styles.tileOn, pressed && styles.pressed]}
    >
      <AppText
        variant="body"
        color={on ? colors.accent : colors.text}
        style={[styles.tileText, on && styles.tileTextOn]}
        numberOfLines={1}
      >
        {label}
      </AppText>
      {on ? <Icon name="check" size={14} color={colors.accent} /> : null}
    </Pressable>
  );
}

function WayRow({
  kind,
  way,
  last,
  onToggle,
  onChange,
}: {
  kind: Way['kind'];
  way: Way | null;
  last: boolean;
  onToggle: () => void;
  onChange: (way: Way) => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const on = way !== null;
  const name = WAYS[kind].name;
  return (
    <View style={[styles.wayRow, !last && styles.wayLine]}>
      <View style={styles.wayHead}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={name}
          accessibilityState={{ checked: on }}
          onPress={onToggle}
          style={({ pressed }) => [styles.wayToggle, pressed && styles.pressed]}
        >
          <View style={[styles.box, on && styles.boxOn]}>
            {on ? <Icon name="check" size={14} color={colors.background} /> : null}
          </View>
          <AppText
            variant="body"
            color={on ? colors.text : colors.textSecondary}
            style={[styles.wayName, on && styles.wayNameOn]}
          >
            {name}
          </AppText>
        </Pressable>
        {way !== null && 'seconds' in way ? (
          <Stepper
            name={name}
            value={way.seconds}
            format={(seconds) => `${seconds} s`}
            min={1}
            max={30}
            step={1}
            onChange={(seconds) => onChange({ ...way, seconds })}
          />
        ) : null}
        {way !== null && way.kind === 'super_slow' ? (
          <AppText variant="number" style={styles.tempoFixed}>
            {way.tempo.join('-')}
          </AppText>
        ) : null}
      </View>
      {way !== null && way.kind === 'tempo' ? (
        <View style={styles.tempo} testID="tempo-steppers">
          {way.tempo.map((value, index) => (
            <View key={index} style={styles.tempoColumn}>
              <SmallStep
                icon="plus"
                label={`Mais 1 segundo na fase ${index + 1} da cadência`}
                disabled={value >= 10}
                onPress={() => onChange({ ...way, tempo: withAt(way.tempo, index, value + 1) })}
              />
              <AppText variant="number" style={styles.tempoValue}>
                {String(value)}
              </AppText>
              <SmallStep
                icon="minus"
                label={`Menos 1 segundo na fase ${index + 1} da cadência`}
                disabled={value <= 0}
                onPress={() => onChange({ ...way, tempo: withAt(way.tempo, index, value - 1) })}
              />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function withAt(tempo: Tempo, index: number, value: number): Tempo {
  const next = [...tempo] as Tempo;
  next[index] = value;
  return next;
}

function Stepper({
  name,
  value,
  format,
  min,
  max,
  step,
  onChange,
}: {
  name: string;
  value: number;
  format: (value: number) => string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.stepper}>
      <SmallStep
        icon="minus"
        label={`Diminuir ${name}`}
        disabled={value <= min}
        onPress={() => onChange(Math.max(min, value - step))}
      />
      <View accessibilityLiveRegion="polite">
        <AppText variant="number" style={styles.stepValue}>
          {format(value)}
        </AppText>
      </View>
      <SmallStep
        icon="plus"
        label={`Aumentar ${name}`}
        disabled={value >= max}
        onPress={() => onChange(Math.min(max, value + step))}
      />
    </View>
  );
}

function SmallStep({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: 'minus' | 'plus';
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={slopTo48(40)}
      onPress={onPress}
      style={({ pressed }) => [styles.step, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <Icon name={icon} size={16} color={colors.text} />
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.background, opacity: 0.6 },
    sheet: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.xl,
      borderTopLeftRadius: radius.sheet,
      borderTopRightRadius: radius.sheet,
      borderTopWidth: 1,
      borderTopColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    head: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
    headText: { flex: 1, minWidth: 0 },
    title: { fontSize: 18, lineHeight: 24 },
    subtitle: { marginTop: 2, fontSize: 12.5, lineHeight: 17 },
    clear: { height: 32, paddingHorizontal: 10, borderRadius: 10, justifyContent: 'center' },
    clearText: { fontFamily: fontFamilies.medium, fontSize: 13 },
    tabs: { marginTop: 14 },
    content: { height: CONTENT_HEIGHT, marginTop: 14 },
    contentInner: { paddingBottom: 4 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    tile: {
      width: '48.5%',
      flexGrow: 1,
      height: 46,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 12,
    },
    tileOn: { borderWidth: 1.5, borderColor: colors.accent, backgroundColor: colors.accentTile },
    tileText: { flexShrink: 1, fontFamily: fontFamilies.medium, fontSize: 14 },
    tileTextOn: { fontFamily: fontFamilies.semiBold },
    help: { marginTop: 10, fontSize: 12.5, lineHeight: 17 },
    pauseRow: { marginTop: 14, flexDirection: 'row', alignItems: 'center' },
    flex: { flex: 1, minWidth: 0 },
    pauseLabel: { fontFamily: fontFamilies.medium, fontSize: 14 },
    stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    stepValue: { minWidth: 44, textAlign: 'center', fontSize: 22 },
    step: {
      width: 44,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.surface2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: { opacity: 0.78 },
    disabled: { opacity: 0.4 },
    wayRow: { minHeight: 52, justifyContent: 'center', paddingVertical: 4 },
    wayLine: { borderBottomWidth: 1, borderBottomColor: colors.line1 },
    wayHead: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
    wayToggle: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
    box: {
      width: 22,
      height: 22,
      borderRadius: 7,
      borderWidth: 1.5,
      borderColor: colors.line2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    boxOn: { borderWidth: 0, backgroundColor: colors.accent },
    wayName: { fontFamily: fontFamilies.regular, fontSize: 15 },
    wayNameOn: { fontFamily: fontFamilies.semiBold },
    tempoFixed: { fontSize: 20 },
    tempo: { flexDirection: 'row', gap: 8, paddingLeft: 34, paddingBottom: 8 },
    tempoColumn: { flex: 1, alignItems: 'center', gap: 4 },
    tempoValue: { fontSize: 20, lineHeight: 24 },
    done: { marginTop: 16 },
  });
