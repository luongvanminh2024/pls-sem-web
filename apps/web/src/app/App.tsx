// Root component: a minimal top bar with the language switcher and the home greeting.
import { useTranslation } from 'react-i18next'
import { MobiDemo } from '../features/mobi-demo/MobiDemo'
import { LanguageSwitcher } from '../shared/ui/LanguageSwitcher'

/** Application shell; routing and the full layout arrive in later steps. */
export function App() {
  const { t } = useTranslation()
  return (
    <>
      <header className="topbar">
        <span className="brand">{t('app.name')}</span>
        <LanguageSwitcher />
      </header>
      <main className="home">
        <h1>{t('home.hello')}</h1>
        <MobiDemo />
      </main>
    </>
  )
}
