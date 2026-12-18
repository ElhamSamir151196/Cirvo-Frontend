import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useInvitationAction, useInvitations } from '@/features/members/api/membersApi'
import { InviteMembersModal } from '@/features/members/components/InviteMembersModal'
import { useCurrentMembership } from '@/features/organization/hooks/useCurrentMembership'
import { useAccessLinks, useRevokeAccessLink } from '../api/accessLinksApi'
import { CreateLinkModal } from '../components/CreateLinkModal'
import { GuestsModal } from '../components/GuestsModal'
import type { AccessLink, AccessLinkStatus } from '../types'

const statusTone: Record<AccessLinkStatus, BadgeTone> = { active: 'success', used: 'info', expired: 'warning', revoked: 'neutral' }

interface Row {
  key: string
  url: string
  type: string
  destination: string
  expires: string | null
  usage: string
  status: AccessLinkStatus
  link?: AccessLink
  onRevoke?: () => void
}

/** Access links screen (admin): stat cards, every link incl. SMS member invites, revoke, host approval. */
export function AccessLinksPage() {
  const { t, i18n } = useTranslation('links')
  const { organization, can } = useCurrentMembership()
  const links = useAccessLinks()
  const invitations = useInvitations(can('members.manage'))
  const revoke = useRevokeAccessLink()
  const revokeInvitation = useInvitationAction()

  const [createOpen, setCreateOpen] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [guestsOf, setGuestsOf] = useState<AccessLink | null>(null)
  const [now] = useState(() => Date.now())

  const date = (value: string | null) => {
    if (!value) return null
    const at = new Date(value)
    const left = at.getTime() - now
    const soon = left > 0 && left < 24 * 3600 * 1000
    return new Intl.DateTimeFormat(i18n.language, soon ? { hour: 'numeric', minute: '2-digit' } : { month: 'short', day: 'numeric' }).format(at)
  }
  const host = (url: string) => url.replace(/^https?:\/\//, '')

  const pendingInvites = (invitations.data ?? []).filter((invitation) => invitation.status === 'pending' || invitation.status === 'expired')
  const rows: Row[] = [
    ...(links.data?.links ?? []).map((link) => ({
      key: link.id,
      url: host(link.url),
      type: t(`types.${link.type}`),
      destination: link.type === 'passwordless' && link.target_user ? `${link.room?.name ?? link.workspace.name} · ${link.target_user.name}` : (link.room?.name ?? link.workspace.name),
      expires: date(link.expires_at),
      usage: link.max_uses === null ? '—' : `${link.uses_count} / ${link.max_uses}`,
      status: link.status,
      link,
      onRevoke: link.status === 'active' ? () => revoke.mutate(link.id) : undefined,
    })),
    ...pendingInvites.map((invitation) => ({
      key: invitation.id,
      url: `${host(window.location.origin)}/invite/…`,
      type: t('types.invite'),
      destination: invitation.team?.name ?? invitation.phone,
      expires: date(invitation.expires_at),
      usage: '0 / 1',
      status: (invitation.status === 'expired' ? 'expired' : 'active') as AccessLinkStatus,
      onRevoke: invitation.status === 'pending' ? () => revokeInvitation.mutate({ id: invitation.id, action: 'revoke' }) : undefined,
    })),
  ]

  const stats = links.data?.stats
  const cards = [
    { key: 'active', value: stats && stats.active + pendingInvites.filter((invitation) => invitation.status === 'pending').length },
    { key: 'guests', value: stats?.guests_this_month },
    { key: 'revoked', value: stats?.revoked },
  ]
  const error = links.error ?? revoke.error ?? revokeInvitation.error

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t('title')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('subtitle')}</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Icon name="plus" />
          {t('create.open')}
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map((card) => (
          <div key={card.key} className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">{t(`stats.${card.key}`)}</p>
            <p className="mt-1 text-2xl font-bold">{card.value ?? '—'}</p>
          </div>
        ))}
      </div>

      {error && <Alert>{errorMessage(error, '')}</Alert>}

      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-4">
        {links.isPending ? (
          <div className="flex justify-center py-12">
            <Spinner className="size-6 text-brand-600" />
          </div>
        ) : rows.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">{t('empty')}</p>
        ) : (
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="bg-slate-50 text-start text-xs text-slate-500">
                {(['link', 'type', 'destination', 'expires', 'usage', 'status'] as const).map((column) => (
                  <th key={column} className="px-4 py-3 text-start font-medium first:rounded-s-lg">
                    {t(`columns.${column}`)}
                  </th>
                ))}
                <th className="rounded-e-lg px-4 py-3">
                  <span className="sr-only">{t('columns.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => (
                <tr key={row.key}>
                  <td className="max-w-64 truncate px-4 py-3 font-medium text-slate-800" dir="ltr">
                    {row.url}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{row.type}</td>
                  <td className="px-4 py-3 text-slate-700">{row.destination}</td>
                  <td className="px-4 py-3 text-slate-700">{row.expires ?? t('neverExpires')}</td>
                  <td className="px-4 py-3 text-slate-700" dir="ltr">
                    {row.usage}
                  </td>
                  <td className="px-4 py-3">
                    <span className="flex flex-wrap items-center gap-2">
                      <Badge tone={statusTone[row.status]}>{t(`status.${row.status}`)}</Badge>
                      {row.link?.type === 'guest' && (
                        <button type="button" className="text-xs font-medium text-brand-600 hover:underline" onClick={() => setGuestsOf(row.link ?? null)}>
                          {row.link.pending_guests_count ? t('waiting', { count: row.link.pending_guests_count }) : t('guestsLink')}
                        </button>
                      )}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-end">
                    {row.onRevoke && (
                      <Button variant="outline" className="h-9" onClick={row.onRevoke}>
                        {t('revoke')}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <p className="rounded-2xl border border-sky-200 bg-sky-50 px-5 py-4 text-sm text-slate-600">{t('note')}</p>

      <CreateLinkModal open={createOpen} onClose={() => setCreateOpen(false)} onInvite={() => setInviteOpen(true)} />
      {organization && <InviteMembersModal open={inviteOpen} onClose={() => setInviteOpen(false)} organizationName={organization.name} />}
      {guestsOf && <GuestsModal link={guestsOf} onClose={() => setGuestsOf(null)} />}
    </div>
  )
}
