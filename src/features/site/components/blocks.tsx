import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import officeImage from '@/assets/marketing/office.webp'
import { Icon } from '@/components/ui/Icon'
import { LogoMark } from '@/components/ui/Logo'
import { cn } from '@/lib/utils/cn'

/** Shared building blocks of the public pages, so every page keeps the same rhythm as the design. */

export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('mx-auto w-full max-w-6xl px-6', className)}>{children}</div>
}

export function Pill({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('inline-flex rounded-full bg-site-chip px-4 py-1 text-xs font-semibold text-site-accent', className)}>{children}</span>
}

/** Centered page hero on the soft gradient: pill, big title, one line of copy, optional content below. */
export function PageHero({ badge, title, subtitle, children }: { badge: string; title: string; subtitle: string; children?: ReactNode }) {
  return (
    <section className="bg-site-hero pb-16 pt-14">
      <Container className="text-center">
        <Pill>{badge}</Pill>
        <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-bold tracking-tight text-site-ink md:text-6xl md:leading-[1.1]">{title}</h1>
        <p className="mx-auto mt-4 max-w-xl text-site-body">{subtitle}</p>
        {children}
      </Container>
    </section>
  )
}

export function SectionTitle({ title, subtitle, className, id }: { title: string; subtitle?: string; className?: string; id?: string }) {
  return (
    <div className={cn('mx-auto max-w-2xl text-center', className)}>
      <h2 id={id} className="text-2xl font-bold text-site-ink md:text-3xl">
        {title}
      </h2>
      {subtitle && <p className="mt-3 text-sm text-site-body">{subtitle}</p>}
    </div>
  )
}

export function CheckList({ items, className }: { items: string[]; className?: string }) {
  return (
    <ul className={cn('space-y-2.5', className)}>
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2.5 text-sm text-site-ink">
          <span className="mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded bg-brand-600 text-white">
            <Icon name="check" className="size-3" strokeWidth={3} />
          </span>
          {item}
        </li>
      ))}
    </ul>
  )
}

/** Accordion of questions. Native <details>, so it works with keyboard and screen readers as is. */
export function Faq({ items, className }: { items: { q: string; a: string }[]; className?: string }) {
  return (
    <div className={cn('space-y-3', className)}>
      {items.map((item, index) => (
        <details key={item.q} open={index === 0} className="group rounded-xl bg-site-soft px-5 py-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-site-ink [&::-webkit-details-marker]:hidden">
            {item.q}
            <span aria-hidden="true" className="text-lg leading-none text-site-muted">
              <span className="group-open:hidden">+</span>
              <span className="hidden group-open:inline">−</span>
            </span>
          </summary>
          <p className="mt-2 text-sm text-site-body">{item.a}</p>
        </details>
      ))}
    </div>
  )
}

/** The isometric office illustration from the design. */
export function OfficeImage({ className, alt = '', eager = false }: { className?: string; alt?: string; eager?: boolean }) {
  return (
    <div className={cn('overflow-hidden rounded-2xl bg-[#1b2a9c] shadow-xl shadow-indigo-900/20', className)}>
      <img
        src={officeImage}
        alt={alt}
        width={981}
        height={718}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        className="h-full w-full object-cover"
      />
    </div>
  )
}

/** Dark closing banner: "Open your office before tomorrow's first session". */
export function CtaBanner() {
  const { t } = useTranslation('site')

  return (
    <Container className="py-16">
      <div
        className="relative overflow-hidden rounded-2xl bg-site-navy px-8 py-12 text-white md:px-12"
        style={{ backgroundImage: 'radial-gradient(ellipse at 45% 120%, rgba(139,107,255,0.55) 0%, rgba(13,16,51,0) 60%)' }}
      >
        <div className="relative z-10 max-w-md">
          <h2 className="text-2xl font-bold">{t('home.cta.title')}</h2>
          <p className="mt-2 text-sm text-white/60">{t('home.cta.body')}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/register" className="inline-flex h-9 items-center rounded-md bg-brand-gradient px-4 text-sm font-medium">
              {t('home.cta.start')}
            </Link>
            <Link to="/pricing" className="inline-flex h-9 items-center rounded-md border border-white/40 px-4 text-sm hover:bg-white/10">
              {t('home.cta.compare')}
            </Link>
          </div>
        </div>
        <LogoMark className="absolute end-10 top-1/2 hidden size-36 -translate-y-1/2 drop-shadow-[0_0_30px_rgba(59,130,246,0.6)] md:block" />
      </div>
    </Container>
  )
}

/** Small card with an icon tile, title and text (security cards, learn-more cards, help topics). */
export function IconCard({
  icon,
  title,
  body,
  tone = 'text-brand-600 bg-site-chip',
  children,
}: {
  icon: Parameters<typeof Icon>[0]['name']
  title: string
  body: string
  tone?: string
  children?: ReactNode
}) {
  return (
    <div className="rounded-2xl border border-site-line bg-site-card p-6 shadow-sm">
      <span className={cn('inline-flex size-9 items-center justify-center rounded-lg', tone)}>
        <Icon name={icon} />
      </span>
      <h3 className="mt-4 font-semibold text-site-ink">{title}</h3>
      <p className="mt-1.5 text-sm text-site-body">{body}</p>
      {children}
    </div>
  )
}
