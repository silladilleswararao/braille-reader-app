import i18n, {type Resource} from 'i18next';
import {initReactI18next} from 'react-i18next';
import {DEFAULT_LANGUAGE_CODE, LANGUAGES} from '../config/languages';

/**
 * Automatically imports every locale JSON in src/locales/*.json.
 * Adding a new language only requires creating src/locales/<code>.json
 * and adding one entry to src/config/languages.ts.
 */
const localeModules = import.meta.glob<{default: Record<string, unknown>}>(
  '../locales/*.json',
  {eager: true},
);

const resources: Resource = {};

for (const [filePath, mod] of Object.entries(localeModules)) {
  const match = filePath.match(/\/([^/]+)\.json$/);
  if (match && mod?.default) {
    const langCode = match[1];
    resources[langCode] = {translation: mod.default};
  }
}

void i18n.use(initReactI18next).init({
  resources,
  lng: DEFAULT_LANGUAGE_CODE,
  fallbackLng: DEFAULT_LANGUAGE_CODE,
  supportedLngs: LANGUAGES.map((l) => l.code),
  interpolation: {
    escapeValue: false,
  },
  returnNull: false,
  returnEmptyString: false,
});

export default i18n;
