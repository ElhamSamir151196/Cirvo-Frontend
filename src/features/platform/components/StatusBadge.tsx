import { useTranslation } from 'react-i18next'
import { Badge, type BadgeTone } from '@/components/ui/Badge'

const tones: Record<string, BadgeTone> = { pending: 'warning', active: 'success', rejected: 'neutral', suspended: 'danger', new: 'info', handled: 'success' }

/** Status of a company, an account, a membership or a contact message. */
export function StatusBadge({ status }: { status: string }) {
  const { t } = useTranslation('platform')
  return <Badge tone={tones[status] ?? 'neutral'}><span className="whitespace-nowrap">{t(`status.${status}`)}</span></Badge>
}
