import { useState } from 'react';

import type { PauseDefaults } from '@/domain/techniques/types';
import { PauseSecondsSheet } from '@/features/techniques/PauseSecondsSheet';

type Props = {
  visible: boolean;
  value: PauseDefaults;
  /** "Pronto": the three times as they were left. */
  onSave: (value: PauseDefaults) => void;
  /** The backdrop or the back button: nothing is saved. */
  onClose: () => void;
};

const ROWS: { key: keyof PauseDefaults; label: string; caption: string }[] = [
  { key: 'rest_pause', label: 'Rest-pause', caption: 'entre as partes da série' },
  { key: 'myo_reps', label: 'Myo-reps', caption: 'entre as mini-séries' },
  { key: 'cluster', label: 'Cluster', caption: 'entre os blocos' },
];

/**
 * Configurações › Pausa curta (mockup 237 · opção 2): the default short pause of each technique,
 * each with − and + in 5 s steps; "Pronto" saves the three, the backdrop discards.
 */
export function ShortPauseSheet({ visible, value, onSave, onClose }: Props) {
  // Mounted at each opening (the screen renders it only while open): it starts from what is saved.
  const [draft, setDraft] = useState(value);
  return (
    <PauseSecondsSheet
      visible={visible}
      title="Pausa curta"
      subtitle="O tempo entre as partes de uma série, por técnica."
      rows={ROWS.map((row) => ({ ...row, seconds: draft[row.key] }))}
      onChange={(key, seconds) =>
        setDraft((current) => ({ ...current, [key as keyof PauseDefaults]: seconds }))
      }
      onDone={() => onSave(draft)}
      onClose={onClose}
    />
  );
}
