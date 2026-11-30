import { Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold } from '@expo-google-fonts/barlow';
import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed';
import { useFonts } from 'expo-font';

import { fontFamilies } from './tokens';

const fontMap = {
  [fontFamilies.regular]: Barlow_400Regular,
  [fontFamilies.medium]: Barlow_500Medium,
  [fontFamilies.semiBold]: Barlow_600SemiBold,
  [fontFamilies.condensedSemiBold]: BarlowCondensed_600SemiBold,
};

/**
 * Loads the bundled fonts. `loaded` turns true once they are ready to use. Fonts are bundled with
 * the app, so `error` means a broken build: the root layout shows it on the startup error screen
 * instead of leaving the app on a blank screen.
 */
export function useAppFonts(): { loaded: boolean; error: Error | null } {
  const [loaded, error] = useFonts(fontMap);
  return { loaded, error };
}
