import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import { cn } from '@/lib/utils/cn'
import { useSiteTheme } from '../store/themeStore'
import { SiteFooter } from './SiteFooter'
import { SiteHeader } from './SiteHeader'

/** Public website shell (design: "Web"): header, page, footer. Light or dark from the header toggle. */
export function SiteLayout() {
  const theme = useSiteTheme((s) => s.theme)
  const { pathname, hash } = useLocation()

  // New page: start at the top, or at the section a link points to (#attendance).
  useEffect(() => {
    const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null
    if (target) target.scrollIntoView()
    else window.scrollTo?.(0, 0)
  }, [pathname, hash])

  return (
    <div className={cn('site flex min-h-dvh flex-col bg-site-page text-site-body', theme === 'dark' && 'dark')}>
      <SiteHeader />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  )
}
