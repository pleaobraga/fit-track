/** The smallest touch target, in dp: every button reaches it (AGENTS.md, hard rules). */
export const MIN_TOUCH = 48;

/**
 * The invisible room (`hitSlop`) each side of a piece drawn `size` dp across, so its touch
 * reaches 48 dp without changing its look (validation point F): 2 for a 44 dp button.
 */
export function slopTo48(size: number): number {
  return Math.max(0, (MIN_TOUCH - size) / 2);
}
