export type Theme = 'light' | 'dark'

/** Must match the key in the inline script in index.html. */
export const THEME_STORAGE_KEY = 'theme'

export const SYSTEM_DARK_QUERY = '(prefers-color-scheme: dark)'

/**
 * The choice made in this page view. It keeps the choice when storage is
 * blocked and saveTheme() cannot write it.
 */
let chosenTheme: Theme | null = null

function toTheme(value: string | null): Theme | null {
  return value === 'light' || value === 'dark' ? value : null
}

/** The theme the user chose, or null if they have not chosen yet. */
export function getChosenTheme(): Theme | null {
  if (chosenTheme !== null) return chosenTheme
  try {
    return toTheme(localStorage.getItem(THEME_STORAGE_KEY))
  } catch {
    // Storage can be blocked (privacy settings); fall back to the system theme.
    return null
  }
}

/** Takes over a choice that another tab saved (or removed). */
export function setChosenThemeFromStorage(value: string | null) {
  chosenTheme = toTheme(value)
}

export function getSystemTheme(): Theme {
  // Some webviews and test environments have no matchMedia.
  if (typeof window.matchMedia !== 'function') return 'light'
  return window.matchMedia(SYSTEM_DARK_QUERY).matches ? 'dark' : 'light'
}

/** The chosen theme, else the system theme. */
export function getEffectiveTheme(): Theme {
  return getChosenTheme() ?? getSystemTheme()
}

/** The theme that is on <html> now. */
export function getAppliedTheme(): Theme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
  root.style.colorScheme = theme
}

export function saveTheme(theme: Theme) {
  chosenTheme = theme
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // chosenTheme keeps the choice for this page view.
  }
}
