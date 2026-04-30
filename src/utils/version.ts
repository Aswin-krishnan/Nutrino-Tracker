import Constants from 'expo-constants';

/**
 * Single source of truth for the app's user-facing version.
 * Pulls from app.json (`expo.version`) so we never have to update
 * version strings in multiple files.
 */
export const APP_VERSION: string =
  (Constants.expoConfig?.version as string | undefined) ??
  (Constants.manifest as any)?.version ??
  '0.0.0';
