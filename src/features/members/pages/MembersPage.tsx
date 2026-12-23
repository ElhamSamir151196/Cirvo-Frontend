import { useDeferredValue, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useCurrentMembership } from '@/features/organization/hooks/useCurrentMembership'
import { cn } from '@/lib/utils/cn'
import { type MemberAction, useMemberAction, useMembers, useTeams, useUpdateMember } from '../api/membersApi'
import { AddMemberModal } from '../components/AddMemberModal'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { InvitationsTable } from '../components/InvitationsTable'
import { InviteMembersModal } from '../components/InviteMembersModal'
import { MembersTable } from '../components/MembersTable'
import { TeamsModal } from '../components/TeamsModal'
import type { Member } from '../types'

type Tab = 'all' | 'mentors' | 'students' | 'admins' | 'invitations'

const tabRole: Record<Tab, string | undefined> = { all: undefined, mentors: 'mentor', students: 'student', admins: 'admin', invitations: undefined }

/** Members screen (admin): tabs per role + pending invites, team filter, search, inline role/team changes. */
export function MembersPage() {
  const { t } = useTranslation('members')
  const { organization, can } = useCurrentMembership()
  const canManage = can('members.manage')

  const [tab, setTab] = useState<Tab>('all')
  const [team, setTeam] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const deferredSearch = useDeferredValue(search.trim())

  const [addOpen, setAddOpen] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [teamsOpen, setTeamsOpen] = useState(false)
  const [confirm, setConfirm] = useState<{ member: Member; action: MemberAction } | null>(null)

  const members = useMembers({ role: tabRole[tab], team, search: deferredSearch, page })
  const teams = useTeams()
  const update = useUpdateMember()
  const memberAction = useMemberAction()

  const counts = members.data?.counts
  const pagination = members.data?.pagination
  const tabs: { key: Tab; count?: number }[] = [
    { key: 'all', count: counts?.all },
    { key: 'mentors', count: counts?.mentors },
    { key: 'students', count: counts?.students },
    { key: 'admins', count: counts?.admins },
    ...(canManage ? [{ key: 'invitations' as const, count: counts?.pending_invitations }] : []),
  ]

  const runAction = (reason?: string) => {
    if (!confirm) return
    memberAction.mutate({ id: confirm.member.id, action: confirm.action, reason }, { onSuccess: () => setConfirm(null) })
  }

  const confirmCopy = confirm && {
    suspend: { title: t('confirm.suspendTitle', { name: confirm.member.user.name }), body: t('confirm.suspendBody'), danger: true, withReason: true },
    remove: { title: t('confirm.removeTitle', { name: confirm.member.user.name }), body: t('confirm.removeBody'), danger: true, withReason: true },
    revokeSessions: { title: t('confirm.revokeSessionsTitle', { name: confirm.member.user.name }), body: t('confirm.revokeSessionsBody'), danger: false, withReason: true },
    reactivate: { title: t('actions.reactivate'), body: confirm.member.user.name, danger: false, withReason: false },
  }[confirm.action]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t('title')}</h1>
          {counts && <p className="mt-1 text-sm text-slate-500">{t('summary', { members: counts.all, teams: counts.teams })}</p>}
        </div>
        {canManage && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setTeamsOpen(true)}>
              {t('manageTeams')}
            </Button>
            <Button variant="outline" onClick={() => setAddOpen(true)}>
              {t('add')}
            </Button>
            <Button onClick={() => setInviteOpen(true)}>
              <Icon name="plus" />
              {t('invite')}
            </Button>
          </div>
        )}
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <div role="tablist" aria-label={t('title')} className="flex flex-wrap rounded-lg border border-slate-200 p-1">
            {tabs.map(({ key, count }) => (
              <button
                key={key}
                role="tab"
                type="button"
                aria-selected={tab === key}
                onClick={() => {
                  setTab(key)
                  setPage(1)
                }}
                className={cn(
                  'rounded-md px-3 py-1.5 text-sm transition',
                  tab === key ? 'bg-slate-100 font-semibold text-slate-900' : 'text-slate-500 hover:text-slate-800',
                )}
              >
                {t(`tabs.${key}`)}
                {count !== undefined && <span className="ms-1.5 text-xs text-slate-400">{count}</span>}
              </button>
            ))}
          </div>

          {tab !== 'invitations' && (
            <>
              <Select
                aria-label={t('allTeams')}
                className="w-44"
                value={team}
                onChange={(event) => {
                  setTeam(event.target.value)
                  setPage(1)
                }}
                placeholder={t('allTeams')}
                options={[{ value: 'none', label: t('noTeam') }, ...(teams.data ?? []).map((item) => ({ value: item.slug, label: item.name }))]}
              />
              <div className="relative ms-auto w-full sm:w-64">
                <Icon name="search" className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <Input
                  type="search"
                  aria-label={t('searchPlaceholder')}
                  placeholder={t('searchPlaceholder')}
                  className="ps-9"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value)
                    setPage(1)
                  }}
                />
              </div>
            </>
          )}
        </div>

        {update.isError && <Alert className="m-4">{errorMessage(update.error, '')}</Alert>}

        {tab === 'invitations' ? (
          <InvitationsTable />
        ) : members.isPending ? (
          <div className="flex justify-center p-10">
            <Spinner className="size-6 text-brand-600" />
          </div>
        ) : members.isError ? (
          <Alert className="m-4">{errorMessage(members.error, '')}</Alert>
        ) : members.data.members.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">{t('empty')}</p>
        ) : (
          <MembersTable
            members={members.data.members}
            teams={teams.data ?? []}
            canManage={canManage}
            onChange={(member, change) => update.mutate({ id: member.id, ...change })}
            onAction={(member, action) => {
              memberAction.reset()
              setConfirm({ member, action })
            }}
          />
        )}

        {tab !== 'invitations' && pagination && pagination.last_page > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm">
            <span className="text-slate-500">{t('pagination.page', { page: pagination.current_page, pages: pagination.last_page })}</span>
            <div className="flex gap-2">
              <Button variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                {t('pagination.previous')}
              </Button>
              <Button variant="outline" disabled={page >= pagination.last_page} onClick={() => setPage((p) => p + 1)}>
                {t('pagination.next')}
              </Button>
            </div>
          </div>
        )}
      </section>

      {canManage && organization && <InviteMembersModal open={inviteOpen} onClose={() => setInviteOpen(false)} organizationName={organization.name} />}
      {canManage && <AddMemberModal open={addOpen} onClose={() => setAddOpen(false)} />}
      {canManage && <TeamsModal open={teamsOpen} onClose={() => setTeamsOpen(false)} />}
      {confirm && confirmCopy && (
        <ConfirmDialog
          open
          {...confirmCopy}
          pending={memberAction.isPending}
          error={memberAction.isError ? errorMessage(memberAction.error, '') : null}
          onConfirm={runAction}
          onClose={() => setConfirm(null)}
        />
      )}
    </div>
  )
}
