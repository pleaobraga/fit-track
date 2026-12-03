import * as SystemUI from 'expo-system-ui';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { useDb } from '@/db/DbProvider';
import { getSettings } from '@/db/repositories/settings';

import { DEFAULT_THEME_ID, THEMES, type ColorPalette, type ThemeId } from './themes';

type ThemeContextValue = {
  themeId: ThemeId;
  colors: ColorPalette;
  setThemeId: (themeId: ThemeId) => void;
};

const defaultValue: ThemeContextValue = {
  themeId: DEFAULT_THEME_ID,
  colors: THEMES[DEFAULT_THEME_ID].colors,
  setThemeId: () => undefined,
};

const ThemeContext = createContext<ThemeContextValue>(defaultValue);

type Props = {
  children: ReactNode;
  /** Overrides the stored theme when provided (useful in isolated tests). */
  initialThemeId?: ThemeId;
};

/**
 * Holds the active colour theme for the whole app, seeded from the saved settings in SQLite.
 * Changing the theme updates every subscribed screen and keeps the Android root window colour in sync.
 */
export function ThemeProvider({ children, initialThemeId }: Props) {
  const db = useDb();
  const [themeId, setThemeId] = useState<ThemeId>(() => initialThemeId ?? getSettings(db).theme);
  const colors = THEMES[themeId].colors;

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => undefined);
  }, [colors.background]);

  const value = useMemo(() => ({ themeId, colors, setThemeId }), [themeId, colors]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** Returns the active theme id, its colour palette, and the setter to switch themes live. */
export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

/** Returns the colour palette of the active theme. */
export function useColors(): ColorPalette {
  return useContext(ThemeContext).colors;
}

/** Memoises a stylesheet factory against the active colour palette so theme switches repaint cleanly. */
export function useThemedStyles<T>(factory: (colors: ColorPalette) => T): T {
  const colors = useColors();
  return useMemo(() => factory(colors), [factory, colors]);
}
