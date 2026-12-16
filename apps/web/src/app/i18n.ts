// i18next setup. All UI strings come from packages/i18n (CLAUDE.md rule 1).
// Keys are flat dotted strings (e.g. "home.hello"), matching the prototype's i18n.js,
// and placeholders use single braces: "Xin chào {n}".
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from '@i18n/en.json'
import vi from '@i18n/vi.json'

/** Languages the UI supports; Vietnamese is the default. */
export const SUPPORTED_LANGUAGES = ['vi', 'en'] as const
export type Language = (typeof SUPPORTED_LANGUAGES)[number]
export const DEFAULT_LANGUAGE: Language = 'vi'

// Same storage key as the prototype, so a choice made there carries over.
const STORAGE_KEY = 'plsweb.lang'

function isLanguage(value: unknown): value is Language {
  return SUPPORTED_LANGUAGES.includes(value as Language)
}

/** Reads the saved language; storage can be unavailable (private mode), so fall back quietly. */
function readSavedLanguage(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return isLanguage(saved) ? saved : DEFAULT_LANGUAGE
  } catch {
    return DEFAULT_LANGUAGE
  }
}

function saveLanguage(lang: Language): void {
  try {
    localStorage.setItem(STORAGE_KEY, lang)
  } catch {
    // Not fatal: the choice just won't survive a reload.
  }
}

/** Keeps <html lang>, the tab title and storage in sync with the active language. */
function onLanguageChanged(lang: string): void {
  if (!isLanguage(lang)) return
  document.documentElement.lang = lang
  document.title = i18n.t('app.name')
  saveLanguage(lang)
}

i18n.on('languageChanged', onLanguageChanged)

void i18n.use(initReactI18next).init({
  resources: {
    vi: { translation: vi },
    en: { translation: en },
  },
  lng: readSavedLanguage(),
  fallbackLng: DEFAULT_LANGUAGE,
  supportedLngs: SUPPORTED_LANGUAGES,
  keySeparator: false,
  nsSeparator: false,
  interpolation: {
    escapeValue: false, // React already escapes output.
    prefix: '{',
    suffix: '}',
  },
})

/** Switches the UI language; the choice is persisted by the languageChanged handler. */
export function setLanguage(lang: Language): void {
  void i18n.changeLanguage(lang)
}

export default i18n
