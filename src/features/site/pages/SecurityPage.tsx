import { useTranslation } from 'react-i18next'
import { Icon, type IconName } from '@/components/ui/Icon'
import { Container, IconCard, PageHero, SectionTitle } from '../components/blocks'
import { usePageTitle } from '../hooks/usePageTitle'

const CARDS: { icon: IconName; tone: string }[] = [
  { icon: 'users', tone: 'bg-site-chip text-brand-600' },
  { icon: 'shield', tone: 'bg-site-chip text-brand-600' },
  { icon: 'audit', tone: 'bg-site-chip text-brand-600' },
  { icon: 'cloud', tone: 'bg-emerald-100 text-emerald-700' },
  { icon: 'phone', tone: 'bg-orange-100 text-orange-600' },
  { icon: 'clock', tone: 'bg-rose-100 text-rose-600' },
]

/** Design: Web / "Security". */
export function SecurityPage() {
  const { t } = useTranslation('site')
  usePageTitle('security')
  const cards = t('security.cards', { returnObjects: true }) as { title: string; body: string }[]
  const columns = [t('security.protect.left', { returnObjects: true }), t('security.protect.right', { returnObjects: true })] as string[][]

  return (
    <>
      <PageHero badge={t('security.badge')} title={t('security.title')} subtitle={t('security.subtitle')}>
        <ul className="mt-10 grid gap-5 text-start sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((card, index) => (
            <li key={card.title}>
              <IconCard icon={CARDS[index].icon} tone={CARDS[index].tone} title={card.title} body={card.body} />
            </li>
          ))}
        </ul>
      </PageHero>

      <section className="py-20">
        <Container>
          <SectionTitle id="protect" title={t('security.protect.title')} />
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {columns.map((items, index) => (
              <ul key={index} className="space-y-6 rounded-2xl bg-site-alt p-7">
                {items.map((item) => (
                  <li key={item} className="flex items-center gap-3 text-sm text-site-ink">
                    <span aria-hidden="true" className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-blue text-white">
                      <Icon name="check" className="size-3.5" strokeWidth={3} />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-site-alt px-7 py-5">
            <div>
              <h2 className="font-semibold text-site-ink">{t('security.report.title')}</h2>
              <p className="mt-1 text-xs text-site-muted">{t('security.report.body')}</p>
            </div>
            <a
              href="mailto:security@cirvo.app"
              className="inline-flex h-9 items-center rounded-md border border-site-line bg-site-card px-4 text-sm text-site-ink hover:bg-site-soft"
            >
              {t('security.report.cta')}
            </a>
          </div>
        </Container>
      </section>
    </>
  )
}
