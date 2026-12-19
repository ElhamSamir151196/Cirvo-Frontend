import { create } from 'zustand'
import { persist } from 'zustand/middleware'

type SiteTheme = 'light' | 'dark'

interface ThemeState {
  theme: SiteTheme
  toggle: () => void
}

const systemTheme = (): SiteTheme =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'

/** Light / dark choice for the public website, remembered per browser. First visit follows the system. */
export const useSiteTheme = create<ThemeState>()(
  persist(
    (set) => ({
      theme: systemTheme(),
      toggle: () => set((state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' })),
    }),
    { name: 'cirvo.site-theme' },
  ),
)
