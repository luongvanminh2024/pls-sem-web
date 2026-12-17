// ☀/☾ button in the top bar (2.10), next to the language switch.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { readTheme, setTheme, type Theme } from './theme'

export function ThemeToggle() {
  const { t } = useTranslation()
  const [theme, setShown] = useState<Theme>(readTheme)
  const label = t(theme === 'light' ? 'theme.toDark' : 'theme.toLight')
  return (
    <button
      type="button"
      className="theme-toggle"
      title={label}
      aria-label={label}
      onClick={() => {
        const next: Theme = theme === 'light' ? 'dark' : 'light'
        setShown(next)
        setTheme(next)
      }}
    >
      {theme === 'light' ? '☾' : '☀'}
    </button>
  )
}
