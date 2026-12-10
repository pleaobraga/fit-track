/** The five heart-rate zones of the user, as Garmin sets them: the floor of each, in bpm. */
export type HeartRateZones = {
  floors: [number, number, number, number, number];
  /** The maximum heart rate the zones are worked out from. */
  maxHr: number | null;
};

/** Why the last sync stopped. */
export type SyncReason = 'ok' | 'offline' | 'refused' | 'limited' | 'unexpected';

/** The validities Garmin Connect offers for a personal API key, in days (mockup 270). */
export const KEY_VALIDITIES = [30, 90, 180, 365] as const;
export type KeyValidity = (typeof KEY_VALIDITIES)[number];
