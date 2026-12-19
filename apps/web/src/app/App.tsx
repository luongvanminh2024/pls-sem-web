// Root component: top bar with the language switcher, then the screen named in the address bar.
import { useTranslation } from 'react-i18next'
import { EditorScreen } from '../features/editor/EditorScreen'
import { ResultsScreen } from '../features/results/ResultsScreen'
import { MobiDemo } from '../features/mobi-demo/MobiDemo'
import { UploadScreen } from '../features/upload/UploadScreen'
import { LanguageSwitcher } from '../shared/ui/LanguageSwitcher'
import { ThemeToggle } from '../shared/ui/ThemeToggle'
import { useRoute } from './route'

/** Application shell. */
export function App() {
  const { t } = useTranslation()
  const route = useRoute()
  return (
    <>
      <header className="topbar">
        <a className="brand" href="#home">
          {t('app.name')}
        </a>
        <div className="topbar-end">
          <ThemeToggle />
          <LanguageSwitcher />
        </div>
      </header>
      {route.name === 'editor' && route.param ? (
        <EditorScreen key={route.param} dataKey={route.param} />
      ) : route.name === 'results' && route.param ? (
        <ResultsScreen key={route.param} jobId={route.param} />
      ) : route.name === 'upload' ? (
        <UploadScreen key={route.param ?? 'new'} openId={route.param} />
      ) : (
        <main className="home">
          <h1>{t('home.hello')}</h1>
          <a className="btn primary lg" href="#upload">
            {t('home.new')}
          </a>
          <MobiDemo />
        </main>
      )}
    </>
  )
}
