import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useDb } from '@/db/DbProvider';
import { getSentToComputerAt } from '@/db/repositories/computer';
import { formatDayMonth, formatTime } from '@/domain/dates';
import { useColors } from '@/theme/ThemeProvider';
import { Icon } from '@/ui/Icon';

import { SettingRow } from '../settings/SettingRow';

/** "dados mandados em 12/12, 14:53", or before the first send "ver os treinos em tela grande". */
export function sentHint(at: number | null): string {
  return at === null
    ? 'ver os treinos em tela grande'
    : `dados mandados em ${formatDayMonth(at)}, ${formatTime(at)}`;
}

/** Configurações › Computador (mockup 280 Tela 1): read again each time the screen shows. */
export function ComputerSettingRow({ onPress }: { onPress: () => void }) {
  const db = useDb();
  const colors = useColors();
  const [sentAt, setSentAt] = useState(() => getSentToComputerAt(db));
  useFocusEffect(
    useCallback(() => {
      setSentAt(getSentToComputerAt(db));
    }, [db]),
  );
  return (
    <SettingRow
      label="Ligar ao computador"
      hint={sentHint(sentAt)}
      icon="monitor"
      iconColor={colors.accent}
      iconBg={colors.accentTile}
      last
      onPress={onPress}
      right={<Icon name="chevron-right" size={17} color={colors.textMuted} />}
    />
  );
}
