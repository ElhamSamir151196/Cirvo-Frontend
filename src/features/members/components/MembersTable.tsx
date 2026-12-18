import { useTranslation } from 'react-i18next'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import type { OrganizationRole } from '@/features/auth/types'
import type { MemberAction } from '../api/membersApi'
import type { Member, Team } from '../types'

interface MembersTableProps {
  members: Member[]
  teams: Team[]
  canManage: boolean
  onChange: (member: Member, change: { role?: OrganizationRole; team_id?: string | null }) => void
  onAction: (member: Member, action: MemberAction) => void
}

const selectClasses =
  'h-8 rounded-md border border-field-border bg-white px-2 text-xs focus:border-brand-purple focus:outline-none focus:ring-2 focus:ring-brand-purple/30 disabled:bg-slate-50 disabled:text-slate-500'

/** Members table of the design: member, mobile, role (editable), team (editable), membership, actions. */
export function MembersTable({ members, teams, canManage, onChange, onAction }: MembersTableProps) {
  const { t, i18n } = useTranslation('members')
  const dateFormat = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'medium' })

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[56rem] text-sm">
        <thead>
          <tr className="border-b border-slate-100 text-start text-xs text-slate-500">
            {(['member', 'mobile', 'role', 'team', 'membership', 'lastSeen'] as const).map((column) => (
              <th key={column} scope="col" className="px-4 py-3 text-start font-medium">
                {t(`columns.${column}`)}
              </th>
            ))}
            <th scope="col" className="px-4 py-3 text-end font-medium">
              <span className="sr-only">{t('columns.actions')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {members.map((member) => {
            const locked = !canManage || member.is_you || member.is_owner

            return (
              <tr key={member.id} className="border-b border-slate-50 last:border-0" data-testid="member-row">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={member.user.name} />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">
                        {member.user.name}
                        {member.is_you && <span className="ms-2 text-xs font-normal text-brand-600">({t('you')})</span>}
                        {member.is_owner && <span className="ms-2 text-xs font-normal text-slate-500">· {t('owner')}</span>}
                      </p>
                      <p className="truncate text-xs text-slate-500">{member.team?.name ?? t('noTeam')}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-600" dir="ltr">
                  {member.user.phone}
                </td>
                <td className="px-4 py-3">
                  <select
                    className={selectClasses}
                    aria-label={t('actions.changeRole', { name: member.user.name })}
                    value={member.role ?? ''}
                    disabled={locked}
                    onChange={(event) => onChange(member, { role: event.target.value as OrganizationRole })}
                  >
                    {(['admin', 'mentor', 'student'] as const).map((role) => (
                      <option key={role} value={role}>
                        {t(`roles.${role}`)}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <select
                    className={selectClasses}
                    aria-label={t('actions.changeTeam', { name: member.user.name })}
                    value={member.team?.id ?? ''}
                    disabled={locked}
                    onChange={(event) => onChange(member, { team_id: event.target.value || null })}
                  >
                    <option value="">{t('noTeam')}</option>
                    {teams.map((team) => (
                      <option key={team.id} value={team.id}>
                        {team.name}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <Badge tone={member.status === 'active' ? 'success' : 'danger'}>{t(`status.${member.status}`)}</Badge>
                </td>
                <td className="px-4 py-3 text-xs text-slate-500">
                  {member.user.last_login_at ? dateFormat.format(new Date(member.user.last_login_at)) : t('never')}
                </td>
                <td className="px-4 py-3">
                  {!locked && (
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="outline" className="h-8 px-3 text-xs" onClick={() => onAction(member, 'revokeSessions')}>
                        {t('actions.revokeSessions')}
                      </Button>
                      <details className="relative">
                        <summary
                          className="flex size-8 cursor-pointer list-none items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
                          aria-label={t('actions.more', { name: member.user.name })}
                        >
                          <Icon name="more" className="size-5" />
                        </summary>
                        <div className="absolute end-0 z-10 mt-1 w-52 rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                          {member.status === 'active' ? (
                            <MenuButton onClick={() => onAction(member, 'suspend')}>{t('actions.suspend')}</MenuButton>
                          ) : (
                            <MenuButton onClick={() => onAction(member, 'reactivate')}>{t('actions.reactivate')}</MenuButton>
                          )}
                          <MenuButton danger onClick={() => onAction(member, 'remove')}>
                            {t('actions.remove')}
                          </MenuButton>
                        </div>
                      </details>
                    </div>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function MenuButton({ children, onClick, danger }: { children: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={(event) => {
        event.currentTarget.closest('details')?.removeAttribute('open')
        onClick()
      }}
      className={`block w-full px-3 py-2 text-start text-sm hover:bg-slate-50 ${danger ? 'text-red-600' : 'text-slate-700'}`}
    >
      {children}
    </button>
  )
}
