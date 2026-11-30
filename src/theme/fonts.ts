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

/** Loads the bundled fonts. Returns true once they are ready to use. */
export function useAppFonts(): boolean {
  const [loaded, error] = useFonts(fontMap);
  if (error) {
    // Fonts are bundled with the app, so a failure is a build problem: surface it
    // through the error boundary instead of leaving the app on a blank screen.
    throw error;
  }
  return loaded;
}
