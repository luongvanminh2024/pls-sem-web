// VI/EN toggle used in the top bar. Presentational: the active language comes from i18next.
import { useTranslation } from 'react-i18next'
import { SUPPORTED_LANGUAGES, setLanguage } from '../../app/i18n'

const SHORT_LABEL_KEY = { vi: 'lang.vi', en: 'lang.en' } as const
const FULL_LABEL_KEY = { vi: 'lang.viFull', en: 'lang.enFull' } as const

/** Two-button language toggle; the pressed button is the active language. */
export function LanguageSwitcher() {
  const { t, i18n } = useTranslation()
  return (
    <div className="lang-switch" role="group" aria-label={t('lang.label')}>
      {SUPPORTED_LANGUAGES.map((lang) => (
        <button
          key={lang}
          type="button"
          aria-pressed={i18n.resolvedLanguage === lang}
          title={t(FULL_LABEL_KEY[lang])}
          onClick={() => {
            setLanguage(lang)
          }}
        >
          {t(SHORT_LABEL_KEY[lang])}
        </button>
      ))}
    </div>
  )
}
