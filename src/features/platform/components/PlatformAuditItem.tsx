import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import type { PlatformAuditEntry } from '../types'
import { TimelineItem } from './Timeline'

/** One super admin action as a sentence, with a link to the company or account it was about. */
export function PlatformAuditItem({ entry }: { entry: PlatformAuditEntry }) {
  const { t, i18n } = useTranslation('platform')
  const subject = entry.subject_label ?? entry.organization?.name ?? entry.target_user?.name ?? ''
  const sentence = i18n.exists(`platform:actions.${entry.action}`)
    ? t(`actions.${entry.action}`, { actor: entry.actor?.name ?? t('someone'), subject })
    : entry.action
  const link = entry.target_user ? `/platform/users/${entry.target_user.id}` : entry.organization?.slug ? `/platform/organizations/${entry.organization.slug}` : null

  return (
    <TimelineItem
      sentence={sentence}
      at={entry.created_at}
      reason={entry.reason}
      detail={
        link && (
          <Link to={link} className="text-brand-600 hover:underline">
            {t('audit.open', { name: subject })}
          </Link>
        )
      }
    />
  )
}
