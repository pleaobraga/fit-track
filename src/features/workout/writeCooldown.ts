/** How long after a write on the log screen a new one is ignored: a double tap is not two sets. */
export const WRITE_COOLDOWN_MS = 500;

/**
 * The clock the cooldown reads: a monotonic one, which a change of the device's date or time never
 * moves backwards (that could keep the cooldown on for good). Apart from `performance.now` so a
 * test can move it by itself.
 */
export const cooldownClock = { now: (): number => performance.now() };

// Module state, so it also holds when the next exercise opens a new screen right after a write:
// the second tap of a double tap lands there, on the next set or the next exercise.
let lastWriteAt = Number.NEGATIVE_INFINITY;

/** Whether a write just went through, so the next one is most likely the same tap again. */
export function writeCooldownActive(): boolean {
  return cooldownClock.now() - lastWriteAt < WRITE_COOLDOWN_MS;
}

/** Starts the cooldown; call it after a write that went through. */
export function startWriteCooldown(): void {
  lastWriteAt = cooldownClock.now();
}

/** For tests only: forgets the last write. */
export function resetWriteCooldownForTests(): void {
  lastWriteAt = Number.NEGATIVE_INFINITY;
}
