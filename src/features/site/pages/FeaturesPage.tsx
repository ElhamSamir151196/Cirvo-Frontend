import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Icon, type IconName } from '@/components/ui/Icon'
import { cn } from '@/lib/utils/cn'
import { Container, OfficeImage, PageHero, SectionTitle } from '../components/blocks'
import { usePageTitle } from '../hooks/usePageTitle'

/** Design: Web / "Feature". */
export function FeaturesPage() {
  const { t } = useTranslation('site')
  usePageTitle('features')
  const rows = t('features.details.rows', { returnObjects: true }) as { topic: string; usual: string; cirvo: string }[]

  return (
    <>
      <PageHero badge={t('features.badge')} title={t('features.title')} subtitle={t('features.subtitle')}>
        <OfficeImage eager alt={t('features.imageAlt')} className="mx-auto mt-10 aspect-[1.37] max-w-3xl rounded-3xl" />
      </PageHero>

      <section className="py-20">
        <Container>
          <SectionTitle title={t('features.parts.title')} subtitle={t('features.parts.subtitle')} />
          <div className="mt-10 grid gap-4 lg:grid-cols-3">
            <OfficePart />
            <Part id="attendance" icon="calendar" title={t('features.attendance.title')} body={t('features.attendance.body')}>
              <AttendanceTimeline />
            </Part>
            <Part icon="chart" title={t('features.reports.title')} body={t('features.reports.body')}>
              <ReportsChart />
            </Part>
            <Part icon="calendar" title={t('features.schedules.title')} body={t('features.schedules.body')}>
              <WeekBars />
            </Part>
            <Part id="recordings" icon="cloud" title={t('features.recordings.title')} body={t('features.recordings.body')}>
              <Uploads />
            </Part>
            <Part id="access" icon="link" title={t('features.access.title')} body={t('features.access.body')}>
              <AccessLinks />
            </Part>
          </div>
        </Container>
      </section>

      <section className="bg-site-alt py-20">
        <Container>
          <SectionTitle title={t('features.details.title')} subtitle={t('features.details.subtitle')} />
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl bg-site-card p-6">
              <h3 className="text-center font-semibold text-site-ink">{t('features.details.usual')}</h3>
              <ul className="mt-6 space-y-6">
                {rows.map((row, index) => (
                  <li key={row.topic} className="grid grid-cols-[9rem_1fr] items-center gap-3">
                    <span className="flex items-center gap-2 text-xs font-semibold text-site-ink">
                      <Icon name={DETAIL_ICONS[index]} className="size-4 shrink-0 text-site-muted" />
                      {row.topic}
                    </span>
                    <span className="flex items-start gap-3 text-xs text-site-body">
                      <span aria-hidden="true" className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-500">
                        <Icon name="close" className="size-3.5" />
                      </span>
                      {row.usual}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl bg-site-navy p-6 text-white">
              <h3 className="text-center font-semibold">{t('features.details.cirvo')}</h3>
              <ul className="mt-6 space-y-6">
                {rows.map((row) => (
                  <li key={row.topic} className="flex items-center gap-3 text-xs text-white/90">
                    <span aria-hidden="true" className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-blue">
                      <Icon name="check" className="size-3.5" strokeWidth={3} />
                    </span>
                    <span>
                      <span className="sr-only">{row.topic}: </span>
                      {row.cirvo}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Container>
      </section>
    </>
  )
}

const DETAIL_ICONS: IconName[] = ['link', 'audit', 'shield', 'chart']

function Part({ id, icon, title, body, children, className }: { id?: string; icon: IconName; title: string; body: string; children: ReactNode; className?: string }) {
  return (
    <article id={id} className={cn('scroll-mt-24 rounded-2xl border border-site-line bg-site-card p-5', className)}>
      <h3 className="flex items-center gap-2.5 font-semibold text-site-ink">
        <span className="inline-flex size-7 items-center justify-center rounded-md bg-site-soft text-emerald-600">
          <Icon name={icon} className="size-4" />
        </span>
        {title}
      </h3>
      <p className="mt-2 text-xs text-site-body">{body}</p>
      <div className="mt-5">{children}</div>
    </article>
  )
}

function OfficePart() {
  const { t } = useTranslation('site')
  const room = (name: string, tag: string, people: { initials: string; tone: string }[], highlight = false, wide = false) => (
    <div className={cn('rounded-lg border bg-white p-3 text-slate-900', highlight ? 'border-brand-600' : 'border-slate-300', wide && 'bg-slate-100')}>
      <p className="flex justify-between text-[11px] font-medium">
        <span>{name}</span>
        <span className="text-slate-500">{tag}</span>
      </p>
      <div className="mt-3 flex gap-1.5">
        {people.map((person) => (
          <span key={person.initials} className={cn('inline-flex size-6 items-center justify-center rounded-full text-[9px] font-semibold', person.tone)}>
            {person.initials}
          </span>
        ))}
      </div>
    </div>
  )

  return (
    <article className="rounded-2xl bg-site-soft p-6 lg:col-span-2 lg:row-span-2">
      <h3 className="font-semibold text-site-ink">{t('features.office.title')}</h3>
      <p className="mt-2 max-w-md text-xs text-site-body">{t('features.office.body')}</p>
      <div className="mt-6 grid grid-cols-2 gap-3">
        {room(t('features.office.lobby'), t('features.office.public'), [
          { initials: 'SA', tone: 'bg-indigo-200 text-indigo-800' },
          { initials: 'OM', tone: 'bg-teal-200 text-teal-800' },
          { initials: 'LK', tone: 'bg-white text-slate-700' },
        ], false, true)}
        {room(t('features.office.mentorRoom'), `🔒 ${t('features.office.private')}`, [
          { initials: 'MR', tone: 'bg-indigo-200 text-indigo-800' },
          { initials: 'NS', tone: 'bg-sky-100 text-sky-800' },
        ], true)}
        {room(t('features.office.lounge'), t('features.office.proximity'), [
          { initials: 'HM', tone: 'bg-violet-200 text-violet-800' },
          { initials: 'RJ', tone: 'bg-orange-200 text-orange-800' },
          { initials: 'AD', tone: 'bg-slate-100 text-slate-700' },
        ])}
        {room(t('features.office.focus'), t('features.office.quiet'), [
          { initials: 'TS', tone: 'bg-teal-200 text-teal-800' },
          { initials: 'MB', tone: 'bg-slate-100 text-slate-700' },
        ])}
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-site-card px-4 py-3">
        <p className="text-xs text-site-body">{t('features.office.online')}</p>
        <Link to="/contact" className="text-xs font-medium text-site-accent hover:underline">
          {t('features.office.demo')}
        </Link>
      </div>
    </article>
  )
}

function AttendanceTimeline() {
  const { t } = useTranslation('site')
  const events = t('features.attendance.events', { returnObjects: true }) as string[]
  const times = ['6:07 PM', '7:00 PM', '7:20 PM', '7:22 PM']

  return (
    <div>
      <ol className="space-y-3 border-s border-site-line ps-3">
        {events.map((event, index) => (
          <li key={event} className="flex justify-between gap-3 text-xs text-site-ink">
            <span>{event}</span>
            <span className="shrink-0 text-site-muted" dir="ltr">
              {times[index]}
            </span>
          </li>
        ))}
      </ol>
      <span className="mt-4 inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700">● {t('features.attendance.onTime')}</span>
    </div>
  )
}

const WEEKS = [30, 45, 38, 52, 40, 60, 68, 92]

function ReportsChart() {
  const { t } = useTranslation('site')

  return (
    <figure>
      <p className="flex items-baseline gap-2">
        <span className="text-3xl font-bold text-site-ink">93%</span>
        <span className="text-xs font-medium text-emerald-600">▲ 15%</span>
      </p>
      <figcaption className="text-[11px] text-site-muted">{t('features.reports.punctuality')}</figcaption>
      <div aria-hidden="true" className="mt-4 flex h-24 items-end gap-2">
        {WEEKS.map((height, index) => (
          <span key={index} className={cn('flex-1 rounded-t', index === WEEKS.length - 1 ? 'bg-blue-800' : 'bg-blue-500')} style={{ height: `${height}%` }} />
        ))}
      </div>
    </figure>
  )
}

const WEEK = [
  { top: 0, height: 40, tone: 'bg-brand-purple' },
  { top: 0, height: 40, tone: 'bg-brand-purple' },
  { top: 10, height: 30, tone: 'bg-blue-500' },
  { top: 40, height: 45, tone: 'bg-blue-800' },
  { top: 40, height: 45, tone: 'bg-blue-800' },
  { top: 20, height: 12, tone: 'bg-teal-600' },
  null,
]

function WeekBars() {
  const { t } = useTranslation('site')
  const days = t('features.schedules.days', { returnObjects: true }) as string[]

  return (
    <div aria-hidden="true" className="grid grid-cols-7 gap-2">
      {WEEK.map((slot, index) => (
        <div key={index} className="flex flex-col items-center">
          <div className="relative h-20 w-full">
            {slot && <span className={cn('absolute inset-x-0 mx-auto w-4 rounded', slot.tone)} style={{ top: `${slot.top}%`, height: `${slot.height}%` }} />}
          </div>
          <span className="mt-2 text-[10px] text-site-muted">{days[index]}</span>
        </div>
      ))}
    </div>
  )
}

function Uploads() {
  const { t } = useTranslation('site')
  const items = t('home.recordings.items', { returnObjects: true }) as { name: string; status: string }[]

  return (
    <div className="space-y-3">
      {items.slice(0, 2).map((item, index) => (
        <p key={item.name} className="flex items-center justify-between gap-2 text-xs text-site-ink">
          <span className="truncate">{item.name.split(' · ')[0]}</span>
          <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[10px]', index === 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-blue-50 text-blue-700')}>
            ● {item.status}
          </span>
        </p>
      ))}
      <span className="block h-1 rounded-full bg-site-line">
        <span className="block h-1 w-1/2 rounded-full bg-brand-600" />
      </span>
    </div>
  )
}

function AccessLinks() {
  const { t } = useTranslation('site')
  const links: { icon: IconName; name: string; meta: string }[] = [
    { icon: 'lock', name: t('features.access.private'), meta: t('features.access.privateMeta') },
    { icon: 'users', name: t('features.access.guest'), meta: t('features.access.guestMeta') },
    { icon: 'link', name: t('features.access.passwordless'), meta: t('features.access.passwordlessMeta') },
  ]

  return (
    <ul className="space-y-2">
      {links.map((link) => (
        <li key={link.name} className="flex items-center justify-between gap-2 rounded-md border border-site-line px-2.5 py-1.5 text-xs text-site-ink">
          <span className="flex items-center gap-2">
            <Icon name={link.icon} className="size-3.5 text-site-muted" />
            {link.name}
          </span>
          <span className="text-[10px] text-site-muted">{link.meta}</span>
        </li>
      ))}
    </ul>
  )
}
