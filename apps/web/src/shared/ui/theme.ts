// Dark (default) / light look, kept in the browser as localStorage "plsweb.theme" (2.10).
// Light mode only adds class "light" on <html>; the CSS variables flip, the diagram does not.
const KEY = 'plsweb.theme'

export type Theme = 'dark' | 'light'

export function readTheme(): Theme {
  try {
    return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

export function setTheme(theme: Theme) {
  document.documentElement.classList.toggle('light', theme === 'light')
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    // Not kept after a reload.
  }
}

/** Applies the saved choice before the first paint (called from main.tsx). */
export function applySavedTheme() {
  document.documentElement.classList.toggle('light', readTheme() === 'light')
}
