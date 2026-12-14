import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import {
  DEFAULT_LANGUAGE,
  SUPPORTED_LANGUAGES,
  TRANSLATIONS,
  getStoredLanguage,
} from './translations.js';

export function buildI18nextResources() {
  const en = {};
  const mr = {};
  const hi = {};

  for (const [key, entry] of Object.entries(TRANSLATIONS)) {
    en[key] = key;
    mr[key] = entry?.mr || key;
    hi[key] = entry?.hi || key;
  }

  return {
    en: { translation: en },
    mr: { translation: mr },
    hi: { translation: hi },
  };
}

if (!i18next.isInitialized) {
  i18next.use(initReactI18next).init({
    resources: buildI18nextResources(),
    lng: getStoredLanguage(),
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: SUPPORTED_LANGUAGES,
    keySeparator: false,
    nsSeparator: false,
    returnEmptyString: false,
    interpolation: {
      escapeValue: false,
      prefix: '{',
      suffix: '}',
    },
    parseMissingKeyHandler: (key) => key,
    react: {
      useSuspense: false,
    },
  });
}

export default i18next;
