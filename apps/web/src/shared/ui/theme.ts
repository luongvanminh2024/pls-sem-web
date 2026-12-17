// Dark (default) / light look, kept in the browser as localStorage "plsweb.theme" (2.10).
// Light mode only adds class "light" on <html>; the CSS variables flip, the diagram does not.
// The colour family is a class p-jade / p-night / p-blue on <html> (styles/theme.css).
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

// Colour family (design-creative.md "theme-picker"): jade is the default; the profile page
// (later) lets the user pick night or blue, kept as localStorage "plsweb.palette".
const PALETTE_KEY = 'plsweb.palette'
const PALETTES = ['jade', 'night', 'blue'] as const
export type Palette = (typeof PALETTES)[number]

export function readPalette(): Palette {
  try {
    const p = localStorage.getItem(PALETTE_KEY)
    return PALETTES.find((x) => x === p) ?? 'jade'
  } catch {
    return 'jade'
  }
}

function applyPalette(palette: Palette) {
  for (const p of PALETTES) document.documentElement.classList.toggle(`p-${p}`, p === palette)
}

/** Applies the saved choices before the first paint (called from main.tsx). */
export function applySavedTheme() {
  document.documentElement.classList.toggle('light', readTheme() === 'light')
  applyPalette(readPalette())
}
