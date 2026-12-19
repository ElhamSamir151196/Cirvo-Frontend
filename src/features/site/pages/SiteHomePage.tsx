import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Icon, type IconName } from '@/components/ui/Icon'
import { cn } from '@/lib/utils/cn'
import { CheckList, Container, CtaBanner, Faq, OfficeImage, SectionTitle } from '../components/blocks'
import { PlanCards } from '../components/PlanCards'
import { usePageTitle } from '../hooks/usePageTitle'

type Card = { title: string; body: string }

const LOGOS = ['Nadeem Academy', 'Orbit Labs', 'Masar Bootcamp', 'Qimma Tech', 'Lumen School'] as const

/** Design: Web / "Home page". */
export function SiteHomePage() {
  const { t } = useTranslation('site')
  usePageTitle()
  const list = <T,>(key: string) => t(key, { returnObjects: true }) as T[]

  return (
    <>
      <Hero />

      <section aria-label={t('home.logos')} className="border-b border-site-line">
        <Container className="flex flex-wrap items-center justify-between gap-x-10 gap-y-3 py-5">
          {LOGOS.map((name) => (
            <span key={name} className="text-sm text-site-muted">
              {name}
            </span>
          ))}
        </Container>
      </section>

      <section className="py-20">
        <Container>
          <SectionTitle title={t('home.steps.title')} subtitle={t('home.steps.subtitle')} />
          <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {list<Card>('home.steps.items').map((step, index) => (
              <li key={step.title} className="rounded-2xl bg-site-soft p-5 pb-10">
                <span className="text-3xl font-bold text-brand-600">{index + 1}</span>
                <h3 className="mt-3 text-sm font-semibold text-site-ink">{step.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-site-body">{step.body}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <Split
        title={t('home.lateness.title')}
        body={t('home.lateness.body')}
        points={list<string>('home.lateness.points')}
        visual={<LatenessCard />}
        tint="from-[#ece9ff] to-[#f5f3ff]"
      />

      <Split
        alt
        reverse
        id="recordings"
        title={t('home.recordings.title')}
        body={t('home.recordings.body')}
        points={list<string>('home.recordings.points')}
        visual={<RecordingsCard />}
        tint="from-[#dff3fb] to-[#eef4ff]"
      />

      <Split
        title={t('home.links.title')}
        body={t('home.links.body')}
        visual={<LinksCard />}
        tint="from-[#ece9ff] to-[#fbefff]"
        action={
          <Link to="/features#access" className="mt-5 inline-flex h-9 items-center rounded-md border border-site-line px-3 text-sm text-site-ink hover:bg-site-soft">
            {t('home.links.cta')}
          </Link>
        }
      />

      <section className="bg-site-navy py-20 text-white">
        <Container>
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-bold md:text-3xl">{t('home.roles.title')}</h2>
            <p className="mt-3 text-sm text-white/70">{t('home.roles.subtitle')}</p>
          </div>
          <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {list<Card>('home.roles.items').map((role) => (
              <li key={role.title} className="rounded-xl bg-site-navy-card p-4 pb-12">
                <h3 className="text-sm font-semibold">{role.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-white/70">{role.body}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section className="bg-site-alt py-20">
        <Container>
          <SectionTitle title={t('pricing.title')} subtitle={t('pricing.subtitle')} />
          <div className="mt-10">
            <PlanCards />
          </div>
        </Container>
      </section>

      <section className="py-20">
        <Container className="max-w-3xl">
          <SectionTitle title={t('home.faq.title')} />
          <Faq className="mt-8" items={list<{ q: string; a: string }>('home.faq.items')} />
        </Container>
      </section>

      <section className="bg-site-alt py-20">
        <Container>
          <SectionTitle title={t('home.testimonials.title')} subtitle={t('home.testimonials.subtitle')} />
          <ul className="mt-10 grid gap-5 md:grid-cols-3">
            {list<{ quote: string; name: string; role: string }>('home.testimonials.items').map((item, index) => (
              <li key={item.name} className="rounded-2xl bg-gradient-to-br from-brand-purple to-brand-blue p-1.5">
                <figure className="flex h-full flex-col rounded-xl bg-site-card p-5">
                  <span aria-hidden="true" className="text-3xl font-bold leading-none text-brand-600">
                    ”
                  </span>
                  <blockquote className="mt-3 flex-1 text-sm text-site-ink">{item.quote}</blockquote>
                  <figcaption className="mt-4 flex items-center gap-2.5">
                    <span className={cn('inline-flex size-8 items-center justify-center rounded-full text-[11px] font-semibold text-white', AVATARS[index])}>
                      {initials(item.name)}
                    </span>
                    <span>
                      <span className="block text-sm text-site-ink">{item.name}</span>
                      <span className="block text-[11px] text-site-muted">{item.role}</span>
                    </span>
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section className="pt-20">
        <Container>
          <SectionTitle title={t('home.learn.title')} />
          <ul className="mt-10 grid gap-5 md:grid-cols-3">
            {list<Card & { cta: string }>('home.learn.items').map((item, index) => (
              <li key={item.title} className="rounded-2xl border border-site-line bg-site-card p-5">
                <span className={cn('inline-flex size-8 items-center justify-center rounded-lg', LEARN[index].tone)}>
                  <Icon name={LEARN[index].icon} />
                </span>
                <h3 className="mt-4 text-sm font-semibold text-site-ink">{item.title}</h3>
                <p className="mt-1.5 text-xs text-site-body">{item.body}</p>
                <Link to={LEARN[index].to} className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-site-accent hover:underline">
                  {item.cta}
                  <Icon name="arrow" className="size-3 rtl:rotate-180" />
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <CtaBanner />
    </>
  )
}

const AVATARS = ['bg-brand-purple', 'bg-blue-800', 'bg-amber-700'] as const

const LEARN: { icon: IconName; tone: string; to: string }[] = [
  { icon: 'chart', tone: 'bg-site-chip text-brand-600', to: '/features' },
  { icon: 'shield', tone: 'bg-site-chip text-brand-600', to: '/security' },
  { icon: 'clock', tone: 'bg-emerald-100 text-emerald-700', to: '/help' },
]

const initials = (name: string) =>
  name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

function Hero() {
  const { t } = useTranslation('site')

  return (
    <section className="bg-site-hero">
      <Container className="grid items-center gap-12 py-16 lg:grid-cols-[1.05fr_1fr] lg:py-20">
        <div>
          <h1 className="text-4xl font-bold leading-[1.1] tracking-tight text-site-ink md:text-6xl">{t('home.title')}</h1>
          <p className="mt-6 max-w-lg text-site-body">{t('home.subtitle')}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/register" className="inline-flex h-10 items-center rounded-md bg-brand-gradient px-5 text-sm font-medium text-white">
              {t('home.create')}
            </Link>
            <Link to="/contact" className="inline-flex h-10 items-center rounded-md border border-site-line bg-site-card px-5 text-sm text-site-ink hover:bg-site-soft">
              {t('home.demo')}
            </Link>
          </div>
        </div>

        <div className="relative">
          <OfficeImage eager alt={t('features.imageAlt')} className="aspect-[1.25] rounded-3xl" />
          <Chip className="start-4 top-4" dot="bg-emerald-500" title={t('home.joined')} meta={t('home.joinedMeta')} />
          <Chip className="bottom-4 end-4" dot="bg-brand-blue" title={t('home.uploaded')} meta={t('home.uploadedMeta')} />
        </div>
      </Container>
    </section>
  )
}

function Chip({ className, dot, title, meta }: { className: string; dot: string; title: string; meta: string }) {
  return (
    <div className={cn('absolute rounded-lg bg-white px-3 py-2 text-slate-900 shadow-lg', className)}>
      <p className="flex items-center gap-2 text-xs font-semibold">
        <span aria-hidden="true" className={cn('size-1.5 rounded-full', dot)} />
        {title}
      </p>
      <p className="ms-3.5 text-[10px] text-slate-500">{meta}</p>
    </div>
  )
}

function Split({
  id,
  title,
  body,
  points,
  visual,
  tint,
  action,
  alt = false,
  reverse = false,
}: {
  id?: string
  title: string
  body: string
  points?: string[]
  visual: ReactNode
  tint: string
  action?: ReactNode
  alt?: boolean
  reverse?: boolean
}) {
  return (
    <section id={id} className={cn('py-16', alt && 'bg-site-alt')}>
      <Container className="grid items-center gap-10 md:grid-cols-2">
        <div className={cn(reverse && 'md:order-2')}>
          <h2 className="max-w-sm text-2xl font-bold text-site-ink">{title}</h2>
          <p className="mt-3 max-w-md text-sm text-site-lead">{body}</p>
          {points && <CheckList className="mt-5 max-w-md" items={points} />}
          {action}
        </div>
        <div className={cn('rounded-2xl bg-gradient-to-br p-6', tint)}>{visual}</div>
      </Container>
    </section>
  )
}

/** Mini mock of the attendance rule: 6:00 start, 10 min grace, first join 6:15 → 5 counted minutes. */
function LatenessCard() {
  const { t } = useTranslation('site')
  const field = (label: string, value: string) => (
    <div>
      <p className="text-[10px] text-slate-500">{label}</p>
      <p dir="ltr" className="mt-1 rounded-md bg-slate-100 px-2 py-1.5 text-start text-xs text-slate-900 rtl:text-end">
        {value}
      </p>
    </div>
  )

  return (
    <div className="rounded-xl border border-slate-300 bg-white p-3 text-slate-900">
      <div className="grid grid-cols-3 gap-2">
        {field(t('home.lateness.scheduled'), '6:00 PM')}
        {field(t('home.lateness.grace'), '10')}
        {field(t('home.lateness.firstJoin'), '6:15 PM')}
      </div>
      <div className="mt-3 flex items-end justify-between rounded-lg bg-[#d9d4f5] p-3">
        <div>
          <p className="text-3xl font-bold">5</p>
          <p className="text-[10px] text-slate-600">{t('home.lateness.counted')}</p>
        </div>
        <div className="text-end">
          <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-medium text-orange-600">● {t('home.lateness.late')}</span>
          <p className="mt-2 text-[10px] text-slate-600">{t('home.lateness.raw')}</p>
        </div>
      </div>
    </div>
  )
}

const UPLOAD_TONES = [
  { text: 'text-emerald-600', bar: null },
  { text: 'text-blue-600', bar: 'w-3/5' },
  { text: 'text-orange-600', bar: 'w-1/4' },
] as const

function RecordingsCard() {
  const { t } = useTranslation('site')
  const items = t('home.recordings.items', { returnObjects: true }) as { name: string; meta: string; status: string }[]

  return (
    <ul className="space-y-2.5 rounded-xl bg-white p-3 text-slate-900 shadow-sm">
      {items.map((item, index) => (
        <li key={item.name} className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
          <Icon name="video" className="size-4 shrink-0 text-cyan-600" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium">{item.name}</p>
            <p className="text-[10px] text-slate-500">{item.meta}</p>
            {UPLOAD_TONES[index].bar && (
              <span className="mt-1.5 block h-1 w-40 max-w-full rounded-full bg-slate-200">
                <span className={cn('block h-1 rounded-full bg-brand-600', UPLOAD_TONES[index].bar)} />
              </span>
            )}
          </div>
          <span className={cn('shrink-0 text-[10px] font-medium', UPLOAD_TONES[index].text)}>● {item.status}</span>
        </li>
      ))}
    </ul>
  )
}

const LINK_ICONS: IconName[] = ['link', 'globe', 'users', 'lock']

function LinksCard() {
  const { t } = useTranslation('site')
  const items = t('home.links.items', { returnObjects: true }) as { name: string; meta: string }[]

  return (
    <ul className="space-y-2.5 rounded-xl bg-white p-3 text-slate-900 shadow-sm">
      {items.map((item, index) => (
        <li key={item.name} className="flex items-center gap-3 rounded-lg border border-slate-300 px-3 py-2.5">
          <Icon name={LINK_ICONS[index]} className="size-4 shrink-0 text-brand-600" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium">{item.name}</p>
            <p className="text-[10px] text-slate-500">{item.meta}</p>
          </div>
          <span className="shrink-0 text-[10px] font-medium text-emerald-600">● {t('home.links.active')}</span>
        </li>
      ))}
    </ul>
  )
}
