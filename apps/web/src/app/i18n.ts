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

void i18n.use(initReactI18next).init({
  resources: {
    vi: { translation: vi },
    en: { translation: en },
  },
  lng: DEFAULT_LANGUAGE,
  fallbackLng: DEFAULT_LANGUAGE,
  keySeparator: false,
  nsSeparator: false,
  interpolation: {
    escapeValue: false, // React already escapes output.
    prefix: '{',
    suffix: '}',
  },
})

export default i18n
