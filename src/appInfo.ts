import Constants from 'expo-constants';

/** The app version, read from the Expo config (`app.json`). The only place that reads it. */
export const APP_VERSION: string = Constants.expoConfig?.version ?? 'unknown';
