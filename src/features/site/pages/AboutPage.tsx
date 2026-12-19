import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon, type IconName } from '@/components/ui/Icon'
import { cn } from '@/lib/utils/cn'
import { Container, OfficeImage, PageHero, SectionTitle } from '../components/blocks'
import { usePageTitle } from '../hooks/usePageTitle'

type Value = { title: string; short: string; headline: string; body: string }
type Member = { initials: string; name: string; role: string; bio: string; status: string }

const VALUE_ICONS: IconName[] = ['shield', 'lock', 'star']
const STATUS_DOTS = ['bg-emerald-400', 'bg-amber-400', 'bg-emerald-400', 'bg-rose-400'] as const

/** Design: Web / "About Cirvo". */
export function AboutPage() {
  const { t } = useTranslation('site')
  usePageTitle('about')
  const stats = t('about.stats', { returnObjects: true }) as { value: string; label: string }[]
  const team = t('about.team.members', { returnObjects: true }) as Member[]

  return (
    <>
      <PageHero badge={t('about.badge')} title={t('about.title')} subtitle={t('about.subtitle')}>
        <dl className="mx-auto mt-10 grid max-w-4xl grid-cols-2 gap-4 md:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="flex flex-col-reverse rounded-xl border border-site-line bg-site-card px-4 py-5">
              <dt className="mt-1 text-xs text-site-muted">{stat.label}</dt>
              <dd className="text-3xl font-bold text-site-accent" dir="ltr">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      </PageHero>

      <section className="py-20">
        <Container className="grid items-center gap-10 md:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold text-site-ink">{t('about.story.title')}</h2>
            <p className="mt-4 max-w-md text-sm text-site-body">{t('about.story.p1')}</p>
            <p className="mt-4 max-w-md text-sm text-site-body">{t('about.story.p2')}</p>
          </div>
          <OfficeImage alt={t('features.imageAlt')} className="aspect-[1.25]" />
        </Container>
      </section>

      <Values />

      <section id="team" className="scroll-mt-20 py-20">
        <Container>
          <SectionTitle title={t('about.team.title')} />
          <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {team.map((member, index) => (
              <li key={member.initials} className="overflow-hidden rounded-2xl border border-site-line bg-site-card">
                <div className="relative flex h-32 items-center justify-center bg-gradient-to-b from-brand-purple to-cyan-500">
                  <span className="text-4xl font-bold text-white" aria-hidden="true">
                    {member.initials}
                  </span>
                  <span className="absolute bottom-3 start-3 inline-flex items-center gap-1.5 rounded-full bg-site-navy/90 px-2 py-0.5 text-[10px] text-white">
                    <span aria-hidden="true" className={cn('size-1.5 rounded-full', STATUS_DOTS[index])} />
                    {member.status}
                  </span>
                </div>
                <div className="p-4">
                  <h3 className="font-semibold text-site-ink">{member.name}</h3>
                  <p className="text-xs text-brand-blue">{member.role}</p>
                  <p className="mt-3 text-xs text-site-body">{member.bio}</p>
                </div>
              </li>
            ))}
          </ul>
        </Container>
      </section>
    </>
  )
}

/** "What we believe": pick a value on the start side, the dark panel explains it. */
function Values() {
  const { t } = useTranslation('site')
  const values = t('about.values.items', { returnObjects: true }) as Value[]
  const [active, setActive] = useState(0)
  const current = values[active]

  return (
    <section className="bg-site-alt py-20">
      <Container>
        <SectionTitle title={t('about.values.title')} />
        <div className="mt-10 grid gap-5 md:grid-cols-[1fr_1.4fr]">
          <div className="space-y-3">
            {values.map((value, index) => (
              <button
                key={value.title}
                type="button"
                aria-pressed={index === active}
                aria-controls="value-panel"
                onClick={() => setActive(index)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-xl border bg-site-card px-4 py-3 text-start transition',
                  index === active ? 'border-brand-blue shadow-sm' : 'border-transparent hover:border-site-line',
                )}
              >
                <span className="inline-flex size-7 items-center justify-center rounded-md bg-site-chip text-brand-600">
                  <Icon name={VALUE_ICONS[index]} className="size-4" />
                </span>
                <span>
                  <span className="block text-sm font-medium text-site-ink">{value.title}</span>
                  <span className="block text-[11px] text-site-muted">{value.short}</span>
                </span>
              </button>
            ))}
          </div>

          <div
            id="value-panel"
            aria-live="polite"
            className="rounded-2xl bg-gradient-to-br from-site-navy to-[#2b2f5e] p-6 text-white"
          >
            <p className="text-xs text-white/70">{current.title}</p>
            <h3 className="mt-3 text-xl font-semibold">{current.headline}</h3>
            <div className="mt-6 grid gap-4 rounded-xl bg-white/5 p-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold">{t('about.values.inProduct')}</p>
                <p className="mt-2 text-xs text-white/70">{current.body}</p>
              </div>
              <div aria-hidden="true" className="space-y-3">
                {[
                  { label: t('about.values.connected'), width: 'w-4/5' },
                  { label: t('about.values.idle'), width: 'w-1/4' },
                  { label: t('about.values.media'), width: 'w-3/5' },
                ].map((bar) => (
                  <div key={bar.label}>
                    <p className="text-[10px] text-white/60">{bar.label}</p>
                    <span className="mt-1 block h-1 rounded-full bg-white/20">
                      <span className={cn('block h-1 rounded-full bg-brand-blue', bar.width)} />
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
