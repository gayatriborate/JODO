import { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import { I18nextProvider, useTranslation } from 'react-i18next';
import i18n from '../i18n/i18n.js';
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_OPTIONS,
  getIntlLocale,
  normalizeLanguage,
  saveStoredLanguage,
  translateText,
} from '../i18n/translations.js';

const LanguageContext = createContext({
  language: DEFAULT_LANGUAGE,
  intlLocale: 'en-IN',
  languages: LANGUAGE_OPTIONS,
  setLanguage: () => DEFAULT_LANGUAGE,
  t: (key, vars) => translateText(DEFAULT_LANGUAGE, key, vars),
});

function LanguageBridge({ children }) {
  const { t: i18nT, i18n: i18nInstance } = useTranslation();
  const language = normalizeLanguage(i18nInstance.resolvedLanguage || i18nInstance.language);

  useEffect(() => {
    saveStoredLanguage(language);
  }, [language]);

  const setLanguage = useCallback(
    (nextLang) => {
      const normalized = normalizeLanguage(nextLang);
      saveStoredLanguage(normalized);
      if (normalizeLanguage(i18nInstance.resolvedLanguage || i18nInstance.language) !== normalized) {
        void i18nInstance.changeLanguage(normalized);
      }
      return normalized;
    },
    [i18nInstance]
  );

  const t = useCallback(
    (key, vars) => {
      if (key === null || key === undefined) return '';
      const textKey = String(key);
      if (!textKey) return '';
      return i18nT(textKey, vars);
    },
    [i18nT]
  );

  const intlLocale = useMemo(() => getIntlLocale(language), [language]);

  const value = useMemo(
    () => ({
      language,
      intlLocale,
      languages: LANGUAGE_OPTIONS,
      setLanguage,
      t,
    }),
    [language, intlLocale, setLanguage, t]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function LanguageProvider({ children }) {
  return (
    <I18nextProvider i18n={i18n}>
      <LanguageBridge>{children}</LanguageBridge>
    </I18nextProvider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
