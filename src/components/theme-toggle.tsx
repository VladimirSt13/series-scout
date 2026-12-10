import { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  applyTheme,
  getAppliedTheme,
  getEffectiveTheme,
  saveTheme,
  setChosenThemeFromStorage,
  SYSTEM_DARK_QUERY,
  THEME_STORAGE_KEY,
} from '@/lib/theme'

export function ThemeToggle() {
  // The inline script in index.html has already set the theme on <html>.
  const [theme, setTheme] = useState(getAppliedTheme)

  useEffect(() => {
    function sync() {
      const next = getEffectiveTheme()
      applyTheme(next)
      setTheme(next)
    }

    // A choice saved or removed in another tab. key is null after clear().
    function handleStorage(event: StorageEvent) {
      if (event.key !== null && event.key !== THEME_STORAGE_KEY) return
      setChosenThemeFromStorage(event.key === null ? null : event.newValue)
      sync()
    }

    // Until the user chooses, follow OS theme changes live.
    const media =
      typeof window.matchMedia === 'function'
        ? window.matchMedia(SYSTEM_DARK_QUERY)
        : null
    media?.addEventListener('change', sync)
    window.addEventListener('storage', handleStorage)
    // The OS theme may have changed between the inline script and this mount.
    sync()
    return () => {
      media?.removeEventListener('change', sync)
      window.removeEventListener('storage', handleStorage)
    }
  }, [])

  const nextTheme = theme === 'dark' ? 'light' : 'dark'
  const label = `Switch to ${nextTheme} theme`

  function toggle() {
    applyTheme(nextTheme)
    saveTheme(nextTheme)
    setTheme(nextTheme)
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={toggle}
      aria-label={label}
      title={label}
    >
      {theme === 'dark' ? (
        <Sun aria-hidden="true" />
      ) : (
        <Moon aria-hidden="true" />
      )}
    </Button>
  )
}
