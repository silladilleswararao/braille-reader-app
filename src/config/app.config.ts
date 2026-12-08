/**
 * Single source of truth for Sparsha branding, manifest metadata,
 * page title, welcome speech, and About screen.
 *
 * To rename this app:
 * 1. Change APP_NAME, SHORT_NAME, TAGLINE, or THEME_COLOR below.
 * 2. Keep MANIFEST_ID and START_URL unchanged so installed PWAs update
 *    in place instead of creating a duplicate app icon.
 * 3. Rebuild and deploy.
 */
export const APP_CONFIG = {
  APP_NAME: 'Sparsha',
  SHORT_NAME: 'Sparsha',
  TAGLINE: 'Voice-first Braille reader for blind and low-vision users.',
  THEME_COLOR: '#0E1116',
  BACKGROUND_COLOR: '#0E1116',
  ACCENT_COLOR: '#F5C542',
  APP_VERSION: '1.0.0',
  /** Never change MANIFEST_ID or START_URL when renaming the app */
  MANIFEST_ID: '/',
  START_URL: '/',
  SCOPE: '/',
} as const;

export type AppConfig = typeof APP_CONFIG;
