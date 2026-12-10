import { keyNoticeText, type KeyNotice } from '@/domain/garmin/text';

/** What the Garmin row of Configurações says: the line under its name and the value at its right. */
export type GarminRow = {
  hint: string;
  tone: 'muted' | 'caution' | 'danger';
  /** Null when a notice takes the line under the name: the row shows only its arrow. */
  right: string | null;
};

/**
 * Mockup 275 · opção 1: a notice about the key takes the place of "dados do relógio", in its
 * colour; with no notice the row says "desligado", the time of the last update or "ligado".
 */
export function garminRow(input: {
  connected: boolean;
  refused: boolean;
  notice: KeyNotice | null;
  /** "hoje, 08:31"; null before the first sync worked. */
  updated: string | null;
}): GarminRow {
  if (!input.connected) return { hint: 'dados do relógio', tone: 'muted', right: 'desligado' };
  if (input.refused) return { hint: 'a Garmin não aceitou a chave', tone: 'danger', right: null };
  if (input.notice !== null) {
    return { hint: keyNoticeText(input.notice), tone: 'caution', right: null };
  }
  return { hint: 'dados do relógio', tone: 'muted', right: input.updated ?? 'ligado' };
}
