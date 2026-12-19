import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { cn } from '@/lib/utils/cn'
import { PLANS, seatPrice } from '../plans'

export function PlanCards({ yearly = false }: { yearly?: boolean }) {
  const { t } = useTranslation('site')

  return (
    <div className="grid gap-5 text-start md:grid-cols-3">
      {PLANS.map((plan) => {
        const dark = plan.highlighted
        const features = t(`pricing.plans.${plan.id}.features`, { returnObjects: true }) as string[]
        const name = t(`pricing.plans.${plan.id}.name`)

        return (
          <article
            key={plan.id}
            aria-labelledby={`plan-${plan.id}`}
            className={cn(
              'flex flex-col rounded-2xl p-6',
              dark ? 'bg-site-navy text-white shadow-xl shadow-indigo-950/30' : 'border border-site-line bg-site-card',
            )}
          >
            <div className="h-6">
              {dark && <span className="rounded-full bg-brand-600 px-2.5 py-1 text-[11px] font-medium">{t('pricing.popular')}</span>}
            </div>
            <h3 id={`plan-${plan.id}`} className={cn('mt-3 text-sm font-medium', dark ? 'text-white' : 'text-site-ink')}>
              {name}
            </h3>
            <p className={cn('mt-1 text-xs', dark ? 'text-white/60' : 'text-site-muted')}>{t(`pricing.plans.${plan.id}.description`)}</p>
            <p className="mt-6 flex items-baseline gap-2">
              <span className={cn('text-4xl font-bold', dark ? 'text-white' : 'text-site-ink')}>{seatPrice(plan.monthly, yearly)}</span>
              <span className={cn('text-xs', dark ? 'text-white/60' : 'text-site-muted')}>
                {t('pricing.perSeat')}
                {yearly && plan.monthly > 0 && ` · ${t('pricing.billedYearly')}`}
              </span>
            </p>
            <ul className="mt-5 flex-1 space-y-2">
              {features.map((feature) => (
                <li key={feature} className={cn('flex gap-2 text-sm', dark ? 'text-white/90' : 'text-site-ink')}>
                  <span aria-hidden="true" className={dark ? 'text-white' : 'text-brand-600'}>
                    ✓
                  </span>
                  {feature}
                </li>
              ))}
            </ul>
            <Link
              to={plan.to}
              aria-label={`${t(`pricing.plans.${plan.id}.cta`)} · ${name}`}
              className={cn(
                'mt-8 inline-flex h-10 items-center justify-center rounded-md text-sm',
                dark ? 'bg-brand-gradient font-medium text-white' : 'border border-site-line text-site-ink hover:bg-site-soft',
              )}
            >
              {t(`pricing.plans.${plan.id}.cta`)}
            </Link>
          </article>
        )
      })}
    </div>
  )
}
