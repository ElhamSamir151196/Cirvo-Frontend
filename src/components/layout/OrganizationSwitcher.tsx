import { useQueryClient } from '@tanstack/react-query'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useCurrentMembership } from '@/features/organization/hooks/useCurrentMembership'
import { cn } from '@/lib/utils/cn'

/**
 * Organization card at the top of the sidebar ("Mentorship HQ · Admin · Asia/Riyadh").
 * With several organizations it becomes a picker; switching clears cached tenant data.
 * `compact` (folded sidebar) keeps only the initials; the picker still works.
 */
export function OrganizationSwitcher({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation()
  const { memberships, current, select } = useCurrentMembership()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const id = useId()

  if (!current) return null

  const details = (
    <span className={cn('min-w-0', compact && 'sr-only')}>
      <span className="block truncate text-sm font-semibold text-slate-900">{current.organization.name}</span>
      <span className="block truncate text-xs text-slate-500">
        {current.role ? t(`home.roles.${current.role}`) : '—'} · {current.organization.timezone}
      </span>
    </span>
  )

  return (
    <div
      className={cn('relative flex items-center gap-3 rounded-xl border border-slate-200 bg-white py-2.5', compact ? 'justify-center px-1' : 'px-3')}
      title={compact ? current.organization.name : undefined}
    >
      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-xs font-bold text-brand-600">
        {current.organization.name.slice(0, 2).toUpperCase()}
      </span>
      {details}
      {memberships.length > 1 && (
        <>
          <label htmlFor={id} className="sr-only">
            {t('layout.switchOrganization')}
          </label>
          <select
            id={id}
            value={current.organization.slug}
            onChange={(event) => {
              select(event.target.value)
              queryClient.removeQueries({ queryKey: ['org'] })
              void navigate('/app')
            }}
            className="absolute inset-0 cursor-pointer opacity-0"
          >
            {memberships.map((m) => (
              <option key={m.id} value={m.organization.slug}>
                {m.organization.name}
              </option>
            ))}
          </select>
          <svg viewBox="0 0 24 24" className={cn('ms-auto size-4 text-slate-400', compact && 'hidden')} fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <path d="M8 9l4-4 4 4M16 15l-4 4-4-4" />
          </svg>
        </>
      )}
    </div>
  )
}
