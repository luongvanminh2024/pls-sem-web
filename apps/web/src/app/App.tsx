// Root component. For now it only renders the home greeting (step D0.2).
import { useTranslation } from 'react-i18next'

/** Application shell; routing and layout arrive in later steps. */
export function App() {
  const { t } = useTranslation()
  return (
    <main className="home">
      <h1>{t('home.hello')}</h1>
    </main>
  )
}
