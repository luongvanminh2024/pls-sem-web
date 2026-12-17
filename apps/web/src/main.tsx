// Entry point: loads i18n and global styles, then mounts the React app.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './app/i18n'
import './styles/ui.css'
import './styles/global.css'
import './styles/fonts.css'
import './styles/theme.css'
import { App } from './app/App'
import { applySavedTheme } from './shared/ui/theme'

applySavedTheme()

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('Root element #root not found in index.html')
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
