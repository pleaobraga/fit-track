import {
  resetWriteCooldownForTests,
  startWriteCooldown,
  WRITE_COOLDOWN_MS,
  writeCooldownActive,
} from './writeCooldown';

beforeEach(() => {
  resetWriteCooldownForTests();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('the write cooldown', () => {
  it('is active right after a write and over once the time has passed', () => {
    const monotonic = jest.spyOn(performance, 'now').mockReturnValue(10_000);
    expect(writeCooldownActive()).toBe(false);

    startWriteCooldown();
    monotonic.mockReturnValue(10_000 + WRITE_COOLDOWN_MS - 1);
    expect(writeCooldownActive()).toBe(true);
    monotonic.mockReturnValue(10_000 + WRITE_COOLDOWN_MS);
    expect(writeCooldownActive()).toBe(false);
  });

  it('never gets stuck when the wall clock goes backwards', () => {
    const monotonic = jest.spyOn(performance, 'now').mockReturnValue(10_000);
    const wall = jest.spyOn(Date, 'now').mockReturnValue(new Date(2026, 10, 30, 18).getTime());
    startWriteCooldown();

    // The clock is set back an hour (time zone, automatic time) while the device keeps running.
    wall.mockReturnValue(new Date(2026, 10, 30, 17).getTime());
    monotonic.mockReturnValue(10_000 + 2 * WRITE_COOLDOWN_MS);

    expect(writeCooldownActive()).toBe(false);
  });
});
