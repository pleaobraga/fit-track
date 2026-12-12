import { THEMES, type ColorPalette } from '@/theme/themes';

const kebab = (key: string) => key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** The app's palette as CSS variables (`--c-surface-1`, `--c-work-set`…), for Tailwind. */
export function paletteVariables(
  colors: ColorPalette = THEMES.ocean.colors,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(colors)
      .filter((entry): entry is [string, string] => typeof entry[1] === 'string')
      .map(([key, value]) => [`--c-${kebab(key)}`, value]),
  );
}

/** Paints the page with the app's Ocean theme: the same values the app uses, read from its code. */
export function applyTheme(root: HTMLElement = document.documentElement): void {
  for (const [name, value] of Object.entries(paletteVariables()))
    root.style.setProperty(name, value);
}
