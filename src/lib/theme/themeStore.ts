import { create } from 'zustand'
import { persist } from 'zustand/middleware'

type Theme = 'light' | 'dark'

interface ThemeState {
  theme: Theme
  toggle: () => void
}

const systemTheme = (): Theme =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'

/** Light / dark choice, shared by the public website and the app and remembered per browser. First visit follows the system. */
export const useTheme = create<ThemeState>()(
  persist(
    (set) => ({
      theme: systemTheme(),
      toggle: () => set((state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' })),
    }),
    { name: 'cirvo.site-theme' },
  ),
)

/** Class for the root of an app layout: its colors are in index.css (`.app-dark`). */
export const useAppThemeClass = () => useTheme((state) => (state.theme === 'dark' ? 'app-dark' : ''))
