import { useTranslation } from 'react-i18next'
import { Outlet } from 'react-router'
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher'
import { Logo, LogoMark } from '@/components/ui/Logo'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { useAppThemeClass } from '@/lib/theme/themeStore'
import { cn } from '@/lib/utils/cn'

/** Split screen from the design: space-themed brand panel + form panel. Brand panel hides on small screens. */
export function AuthLayout() {
  const themeClass = useAppThemeClass()

  return (
    <div className={cn('grid min-h-dvh text-slate-900 lg:grid-cols-[45%_1fr]', themeClass)}>
      <BrandPanel />
      <div className="flex min-h-dvh flex-col bg-surface">
        <header className="flex items-center justify-between px-6 py-4 lg:justify-end">
          <Logo className="lg:hidden" />
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </header>
        <main className="flex flex-1 items-center justify-center px-6 pb-12">
          <div className="w-full max-w-sm">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}

const STARS = [
  [12, 18], [24, 64], [38, 12], [46, 80], [58, 30], [66, 58], [74, 14], [82, 70], [90, 40], [18, 42], [52, 92], [88, 88],
] as const

function BrandPanel() {
  const { t } = useTranslation('auth')

  return (
    <aside
      className="relative hidden overflow-hidden bg-night-950 text-white lg:flex lg:flex-col"
      style={{ backgroundImage: 'radial-gradient(ellipse at 50% 75%, #2a1f6b 0%, #120f3a 45%, #070722 80%)' }}
    >
      {STARS.map(([x, y]) => (
        <span key={`${x}-${y}`} className="absolute size-0.5 rounded-full bg-white/70" style={{ left: `${x}%`, top: `${y}%` }} />
      ))}
      <span className="absolute top-[30%] left-[20%] size-3 rounded-full bg-fuchsia-500 shadow-[0_0_16px_4px] shadow-fuchsia-500/60" />
      <span className="absolute top-[24%] right-[26%] size-2 rounded-full bg-blue-500 shadow-[0_0_12px_3px] shadow-blue-500/60" />
      <span className="absolute top-[38%] right-[22%] size-2.5 rounded-full bg-cyan-400 shadow-[0_0_14px_3px] shadow-cyan-400/60" />
      <span className="absolute top-[52%] left-[28%] size-2 rounded-full bg-pink-400 shadow-[0_0_12px_3px] shadow-pink-400/60" />
      <span className="absolute top-[60%] right-[32%] size-3 rounded-full bg-orange-400 shadow-[0_0_16px_4px] shadow-orange-400/60" />

      <div className="relative p-8">
        <Logo light />
      </div>
      <div className="relative flex flex-1 items-center justify-center">
        <LogoMark className="size-64 drop-shadow-[0_0_40px_rgba(99,102,241,0.55)]" />
      </div>
      <figure className="relative max-w-md p-8">
        <blockquote className="text-lg leading-snug font-semibold">{t('brand.quote')}</blockquote>
        <figcaption className="mt-3 text-sm text-white/60">{t('brand.author')}</figcaption>
      </figure>
    </aside>
  )
}
