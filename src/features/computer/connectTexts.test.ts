import { failureText, progressText } from './connectTexts';

describe('connect texts', () => {
  it('keeps the drawn text for two that did not find each other', () => {
    expect(failureText('no-channel')).toBe(
      'O celular e o computador não conseguiram se achar. Confira se os dois estão com internet e tente de novo.',
    );
  });

  it('has a text for every reason', () => {
    const reasons = [
      'no-channel',
      'closed',
      'network',
      'expired',
      'refused',
      'timeout',
      'copy',
      'link',
    ] as const;
    for (const reason of reasons) expect(failureText(reason).length).toBeGreaterThan(20);
  });

  it('shows the progress in MB with a comma', () => {
    expect(progressText(1.4 * 1024 * 1024, 2.3 * 1024 * 1024)).toBe('1,4 de 2,3 MB');
    expect(progressText(0, 356 * 1024)).toBe('0,0 de 0,3 MB');
  });
});
