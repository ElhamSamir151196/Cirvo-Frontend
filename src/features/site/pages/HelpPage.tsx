import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Icon, type IconName } from '@/components/ui/Icon'
import { cn } from '@/lib/utils/cn'
import { Container, PageHero } from '../components/blocks'
import { usePageTitle } from '../hooks/usePageTitle'

type Article = { topic: TopicKey; q: string; a: string }
type TopicKey = (typeof TOPICS)[number]['key']

const TOPICS = [
  { key: 'start', icon: 'star', tone: 'bg-site-chip text-brand-600' },
  { key: 'office', icon: 'office', tone: 'bg-site-chip text-brand-600' },
  { key: 'attendance', icon: 'calendar', tone: 'bg-site-chip text-brand-600' },
  { key: 'reports', icon: 'chart', tone: 'bg-orange-100 text-orange-600' },
  { key: 'recordings', icon: 'cloud', tone: 'bg-emerald-100 text-emerald-700' },
  { key: 'billing', icon: 'billing', tone: 'bg-rose-100 text-rose-600' },
] as const satisfies readonly { key: string; icon: IconName; tone: string }[]

const MOST_READ = 5

/** Design: Web / "Help". Search and topics filter the guides on the page; each guide opens in place. */
export function HelpPage() {
  const { t } = useTranslation('site')
  usePageTitle('help')
  const articles = t('help.articles', { returnObjects: true }) as Article[]
  const [query, setQuery] = useState('')
  const [topic, setTopic] = useState<TopicKey | null>(null)

  const term = query.trim().toLocaleLowerCase()
  const shown = useMemo(() => {
    if (term) return articles.filter((article) => `${article.q} ${article.a}`.toLocaleLowerCase().includes(term))
    if (topic) return articles.filter((article) => article.topic === topic)
    return articles.slice(0, MOST_READ)
  }, [articles, term, topic])

  const heading = term
    ? t('help.results', { query: query.trim() })
    : topic
      ? t('help.inTopic', { topic: t(`help.topics.${topic}.title`) })
      : t('help.mostRead')

  return (
    <>
      <PageHero badge={t('help.badge')} title={t('help.title')} subtitle={t('help.subtitle')}>
        <div className="relative mx-auto mt-8 max-w-xl">
          <Icon name="search" className="pointer-events-none absolute start-4 top-1/2 size-4 -translate-y-1/2 text-site-muted" />
          <input
            type="search"
            aria-label={t('help.search')}
            placeholder={t('help.searchPlaceholder')}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="h-11 w-full rounded-lg border border-site-line bg-site-card pe-4 ps-11 text-sm text-site-ink placeholder:text-site-muted focus:outline-none focus:ring-2 focus:ring-brand-purple/30"
          />
        </div>

        <ul className="mt-10 grid gap-5 text-start sm:grid-cols-2 lg:grid-cols-3">
          {TOPICS.map((item) => {
            const count = articles.filter((article) => article.topic === item.key).length
            const selected = topic === item.key && !term

            return (
              <li key={item.key}>
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setQuery('')
                    setTopic(selected ? null : item.key)
                  }}
                  className={cn(
                    'h-full w-full rounded-2xl border bg-site-card p-6 text-start shadow-sm transition hover:border-brand-blue',
                    selected ? 'border-brand-blue' : 'border-site-line',
                  )}
                >
                  <span className={cn('inline-flex size-9 items-center justify-center rounded-lg', item.tone)}>
                    <Icon name={item.icon} />
                  </span>
                  <span className="mt-4 block font-semibold text-site-ink">{t(`help.topics.${item.key}.title`)}</span>
                  <span className="mt-1.5 block text-sm text-site-body">{t(`help.topics.${item.key}.body`)}</span>
                  <span className="mt-3 block text-xs text-brand-blue">{t('help.articles', { count })}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </PageHero>

      <section className="py-20">
        <Container className="max-w-3xl">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-2xl font-bold text-site-ink" aria-live="polite">
              {heading}
            </h2>
            {(topic || term) && (
              <button
                type="button"
                className="text-xs font-medium text-site-accent hover:underline"
                onClick={() => {
                  setQuery('')
                  setTopic(null)
                }}
              >
                {t('help.allTopics')}
              </button>
            )}
          </div>

          {shown.length === 0 ? (
            <p className="mt-6 rounded-xl bg-site-soft px-5 py-4 text-sm text-site-body">{t('help.noResults', { query: query.trim() })}</p>
          ) : (
            <div className="mt-6 space-y-3">
              {shown.map((article) => (
                <details key={article.q} className="group rounded-xl bg-site-soft px-5 py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-site-ink [&::-webkit-details-marker]:hidden">
                    <span className="flex items-center gap-3">
                      <Icon name="file" className="size-4 shrink-0 text-site-muted" />
                      {article.q}
                    </span>
                    <Icon name="arrow" className="size-4 shrink-0 text-site-muted transition group-open:rotate-90 rtl:rotate-180 rtl:group-open:rotate-90" />
                  </summary>
                  <p className="mt-3 ps-7 text-sm text-site-body">{article.a}</p>
                </details>
              ))}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-site-soft px-6 py-5">
            <div>
              <h2 className="font-semibold text-site-ink">{t('help.still.title')}</h2>
              <p className="mt-1 text-xs text-site-muted">{t('help.still.body')}</p>
            </div>
            <Link to="/contact" className="inline-flex h-9 items-center rounded-md bg-brand-gradient px-4 text-sm font-medium text-white">
              {t('help.still.cta')}
            </Link>
          </div>
        </Container>
      </section>
    </>
  )
}
