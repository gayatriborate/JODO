import { CORE_TRANSLATIONS } from './core.js';
import { PUBLIC_PAGE_TRANSLATIONS } from './publicPages.js';
import { USER_ADMIN_TRANSLATIONS } from './userAdmin.js';

export const DEFAULT_LANGUAGE = 'en';
export const LANGUAGE_STORAGE_KEY = 'jodo_language';
export const SUPPORTED_LANGUAGES = ['en', 'mr', 'hi'];

export const LANGUAGE_OPTIONS = [
  { code: 'en', label: 'English', nativeLabel: 'English', intlLocale: 'en-IN' },
  { code: 'mr', label: 'मराठी', nativeLabel: 'मराठी', intlLocale: 'mr-IN' },
  { code: 'hi', label: 'हिंदी', nativeLabel: 'हिंदी', intlLocale: 'hi-IN' },
];

export const TRANSLATIONS = {
  ...CORE_TRANSLATIONS,
  ...PUBLIC_PAGE_TRANSLATIONS,
  ...USER_ADMIN_TRANSLATIONS,
};

export function normalizeLanguage(lang) {
  if (!lang || typeof lang !== 'string') return DEFAULT_LANGUAGE;
  const code = lang.trim().toLowerCase();
  return SUPPORTED_LANGUAGES.includes(code) ? code : DEFAULT_LANGUAGE;
}

export function getIntlLocale(lang) {
  const normalized = normalizeLanguage(lang);
  const found = LANGUAGE_OPTIONS.find((item) => item.code === normalized);
  return found?.intlLocale || 'en-IN';
}

export function interpolate(template, vars) {
  if (!template || !vars || typeof vars !== 'object') {
    return template;
  }
  return String(template).replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key) => {
    if (Object.prototype.hasOwnProperty.call(vars, key) && vars[key] !== undefined && vars[key] !== null) {
      return String(vars[key]);
    }
    return match;
  });
}

export function translateText(language, key, vars) {
  if (key === null || key === undefined) return '';
  const textKey = String(key);
  const lang = normalizeLanguage(language);
  if (lang === 'en') {
    return interpolate(textKey, vars);
  }
  const entry = TRANSLATIONS[textKey];
  const translated = entry?.[lang] || textKey;
  return interpolate(translated, vars);
}

export function getStoredLanguage(storage) {
  const target = storage || (typeof window !== 'undefined' ? window.localStorage : null);
  if (!target) return DEFAULT_LANGUAGE;
  try {
    return normalizeLanguage(target.getItem(LANGUAGE_STORAGE_KEY));
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

export function saveStoredLanguage(language, storage) {
  const normalized = normalizeLanguage(language);
  const target = storage || (typeof window !== 'undefined' ? window.localStorage : null);
  if (target) {
    try {
      target.setItem(LANGUAGE_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage failures in restricted browser environments.
    }
  }
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = normalized;
  }
  return normalized;
}
