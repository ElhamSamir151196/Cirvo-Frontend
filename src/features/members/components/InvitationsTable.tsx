import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useInvitationAction, useInvitations } from '../api/membersApi'

/** "Pending invites" tab: copy the link, resend (new link) or revoke each invitation. */
export function InvitationsTable() {
  const { t, i18n } = useTranslation('members')
  const invitations = useInvitations()
  const action = useInvitationAction()
  const [copied, setCopied] = useState<string | null>(null)
  const [manual, setManual] = useState<string | null>(null)
  const dateFormat = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'medium', timeStyle: 'short' })

  const copy = async (id: string, link: string) => {
    setManual(null)
    try {
      await navigator.clipboard.writeText(link)
      setCopied(id)
      window.setTimeout(() => setCopied((current) => (current === id ? null : current)), 2000)
    } catch {
      setManual(link) // The browser blocked copying: show the link to copy by hand.
    }
  }

  if (invitations.isPending) return <Spinner className="m-8" />
  if (invitations.isError) return <Alert className="m-4">{errorMessage(invitations.error, '')}</Alert>
  if (invitations.data.length === 0) return <p className="p-8 text-center text-sm text-slate-500">{t('emptyInvitations')}</p>

  return (
    <div className="overflow-x-auto">
      {action.isError && <Alert className="m-4">{errorMessage(action.error, '')}</Alert>}
      {manual && (
        <Alert tone="warning" className="m-4">
          {t('copyManually')}{' '}
          <span dir="ltr" className="break-all select-all">
            {manual}
          </span>
        </Alert>
      )}
      <table className="w-full min-w-[48rem] text-sm">
        <thead>
          <tr className="border-b border-slate-100 text-xs text-slate-500">
            {(['phone', 'role', 'team', 'membership', 'invitedBy', 'sent'] as const).map((column) => (
              <th key={column} scope="col" className="px-4 py-3 text-start font-medium">
                {t(`columns.${column}`)}
              </th>
            ))}
            <th scope="col" className="px-4 py-3">
              <span className="sr-only">{t('columns.actions')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {invitations.data.map((invitation) => (
            <tr key={invitation.id} className="border-b border-slate-50 last:border-0" data-testid="invitation-row">
              <td className="px-4 py-3 font-medium" dir="ltr">
                {invitation.phone}
              </td>
              <td className="px-4 py-3">{t(`roles.${invitation.role}`)}</td>
              <td className="px-4 py-3 text-slate-600">{invitation.team?.name ?? t('noTeam')}</td>
              <td className="px-4 py-3">
                <Badge tone={invitation.status === 'pending' ? 'info' : 'warning'}>{t(`status.${invitation.status}`)}</Badge>
              </td>
              <td className="px-4 py-3 text-slate-600">{invitation.invited_by?.name ?? '—'}</td>
              <td className="px-4 py-3 text-xs text-slate-500">{invitation.last_sent_at ? dateFormat.format(new Date(invitation.last_sent_at)) : '—'}</td>
              <td className="px-4 py-3">
                <div className="flex justify-end gap-1">
                  <Button
                    variant="outline"
                    className="h-8 px-3 text-xs whitespace-nowrap"
                    disabled={!invitation.link}
                    title={invitation.link ? undefined : t('noLink')}
                    onClick={() => invitation.link && void copy(invitation.id, invitation.link)}
                  >
                    {copied === invitation.id ? t('actions.copied') : t('actions.copyLink')}
                  </Button>
                  <Button
                    variant="outline"
                    className="h-8 px-3 text-xs"
                    loading={action.isPending && action.variables?.id === invitation.id && action.variables.action === 'resend'}
                    onClick={() => action.mutate({ id: invitation.id, action: 'resend' })}
                  >
                    {t('actions.resend')}
                  </Button>
                  <Button variant="ghost" className="h-8 px-3 text-xs text-red-600" onClick={() => action.mutate({ id: invitation.id, action: 'revoke' })}>
                    {t('actions.revoke')}
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
