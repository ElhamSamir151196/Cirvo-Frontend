import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils/cn'
import { Container, PageHero, SectionTitle } from '../components/blocks'
import { PlanCards } from '../components/PlanCards'
import { PLANS } from '../plans'
import { usePageTitle } from '../hooks/usePageTitle'

type Cell = 'included' | 'notListed' | 'unlimited' | 'upTo15' | 'daily' | 'weeklyMonthly' | number

/** Comparison table rows, per plan (Starter, Academy, Institution), as the design lists them. */
const GROUPS: { key: string; rows: { key: string; cells: [Cell, Cell, Cell] }[] }[] = [
  {
    key: 'workspace',
    rows: [
      { key: 'members', cells: ['upTo15', 'unlimited', 'unlimited'] },
      { key: 'workspaces', cells: [1, 5, 5] },
      { key: 'rooms', cells: [4, 'unlimited', 'unlimited'] },
      { key: 'office', cells: ['included', 'included', 'included'] },
      { key: 'attendance', cells: ['included', 'included', 'included'] },
      { key: 'audit', cells: ['included', 'included', 'included'] },
    ],
  },
  {
    key: 'reporting',
    rows: [
      { key: 'reports', cells: ['daily', 'weeklyMonthly', 'weeklyMonthly'] },
      { key: 'csv', cells: ['included', 'notListed', 'notListed'] },
      { key: 'drive', cells: ['notListed', 'included', 'included'] },
    ],
  },
  {
    key: 'access',
    rows: [
      { key: 'links', cells: ['notListed', 'included', 'included'] },
      { key: 'retention', cells: ['notListed', 'notListed', 'included'] },
      { key: 'analytics', cells: ['notListed', 'notListed', 'included'] },
      { key: 'support', cells: ['notListed', 'notListed', 'included'] },
    ],
  },
]

/** Design: Web / "Pricing". */
export function PricingPage() {
  const { t } = useTranslation('site')
  usePageTitle('pricing')
  const [yearly, setYearly] = useState(false)

  const cell = (value: Cell) =>
    typeof value === 'number' ? (
      value
    ) : (
      <span className={cn(value === 'included' && 'text-site-accent', value === 'notListed' && 'text-site-muted')}>{t(`pricing.compare.${value}`)}</span>
    )

  return (
    <>
      <PageHero badge={t('pricing.badge')} title={t('pricing.title')} subtitle={t('pricing.subtitle')}>
        <div role="radiogroup" aria-label={t('pricing.billing')} className="mx-auto mt-6 inline-flex rounded-lg border border-site-line bg-site-card p-1 text-sm">
          {[false, true].map((option) => (
            <button
              key={String(option)}
              type="button"
              role="radio"
              aria-checked={yearly === option}
              onClick={() => setYearly(option)}
              className={cn('rounded-md px-4 py-1.5 transition', yearly === option ? 'bg-brand-gradient text-white' : 'text-site-body hover:text-site-ink')}
            >
              {option ? t('pricing.yearly') : t('pricing.monthly')}
            </button>
          ))}
        </div>
        <div className="mt-8">
          <PlanCards yearly={yearly} />
        </div>
      </PageHero>

      <section className="py-20">
        <Container>
          <SectionTitle title={t('pricing.compare.title')} subtitle={t('pricing.compare.subtitle')} />
          <div className="mt-10 overflow-x-auto rounded-2xl border border-site-line">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr>
                  <th scope="col" className="bg-site-card p-5 text-start align-top">
                    <span className="block font-semibold text-site-ink">{t('pricing.compare.features')}</span>
                    <span className="block text-xs font-normal text-site-muted">{t('pricing.compare.monthlyBilling')}</span>
                  </th>
                  {PLANS.map((plan) => (
                    <th
                      key={plan.id}
                      scope="col"
                      className={cn('w-1/5 p-5 text-center align-top', plan.highlighted ? 'bg-site-navy text-white' : 'bg-site-card text-site-ink')}
                    >
                      {plan.highlighted && <span className="block text-[11px] font-normal text-white/70">{t('pricing.popular')}</span>}
                      <span className="block font-semibold">{t(`pricing.plans.${plan.id}.name`)}</span>
                      <span className={cn('block text-xs font-normal', plan.highlighted ? 'text-white/70' : 'text-site-muted')}>
                        ${plan.monthly} {t('pricing.perSeat')}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {GROUPS.map((group) => (
                  <Fragment key={group.key}>
                    <tr>
                      <th scope="colgroup" colSpan={4} className="bg-site-alt px-5 py-2.5 text-start text-xs font-semibold text-site-ink">
                        {t(`pricing.compare.groups.${group.key}`)}
                      </th>
                    </tr>
                    {group.rows.map((row) => (
                      <tr key={row.key} className="border-t border-site-line">
                        <th scope="row" className="bg-site-card px-5 py-3.5 text-start text-xs font-normal text-site-ink">
                          {t(`pricing.compare.rows.${row.key}`)}
                        </th>
                        {row.cells.map((value, index) => (
                          <td key={index} className={cn('px-5 py-3.5 text-center text-xs text-site-ink', index === 1 ? 'bg-site-soft' : 'bg-site-card')}>
                            {cell(value)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs text-site-muted">{t('pricing.compare.note')}</p>
        </Container>
      </section>
    </>
  )
}
