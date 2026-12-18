import { useDeferredValue, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { useMembers, useTeams } from '@/features/members/api/membersApi'

export type Picked = Map<string, string>

interface ParticipantPickerProps {
  users: Picked
  teams: Picked
  onChange: (users: Picked, teams: Picked) => void
  invalid?: boolean
}

const toggle = (map: Picked, id: string, name: string) => {
  const next = new Map(map)
  if (next.has(id)) next.delete(id)
  else next.set(id, name)
  return next
}

/** "Members or team" field: chips of the chosen people / teams and a searchable list to add more. */
export function ParticipantPicker({ users, teams, onChange, invalid }: ParticipantPickerProps) {
  const { t } = useTranslation('schedules')
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search.trim())
  const members = useMembers({ status: 'active', search: deferredSearch, page: 1 })
  const teamList = useTeams()
  const matchingTeams = (teamList.data ?? []).filter((team) => team.name.toLowerCase().includes(deferredSearch.toLowerCase()))

  const chips = [
    ...[...teams].map(([id, name]) => ({ id, name, kind: 'team' as const })),
    ...[...users].map(([id, name]) => ({ id, name, kind: 'user' as const })),
  ]

  return (
    <div className={invalid ? 'rounded-md ring-1 ring-red-500' : undefined}>
      {chips.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-1.5" aria-label={t('form.chosen')}>
          {chips.map((chip) => (
            <li key={chip.id} className="flex items-center gap-1 rounded-full bg-brand-50 py-0.5 ps-2.5 pe-1 text-xs text-brand-600">
              {chip.kind === 'team' && <Icon name="users" className="size-3.5" />}
              {chip.name}
              <button
                type="button"
                aria-label={t('form.remove', { name: chip.name })}
                className="rounded-full p-0.5 hover:bg-brand-600/10"
                onClick={() => (chip.kind === 'team' ? onChange(users, toggle(teams, chip.id, chip.name)) : onChange(toggle(users, chip.id, chip.name), teams))}
              >
                <Icon name="close" className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="relative">
        <Icon name="search" className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <Input
          id="schedule-participants"
          type="search"
          placeholder={t('form.participantsPlaceholder')}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="ps-9"
        />
      </div>
      <ul className="mt-1 max-h-40 overflow-y-auto rounded-md border border-slate-100">
        {matchingTeams.map((team) => (
          <li key={team.id}>
            <label className="flex cursor-pointer items-center gap-3 px-2 py-1.5 hover:bg-slate-50">
              <input type="checkbox" className="size-4 accent-brand-600" checked={teams.has(team.id)} onChange={() => onChange(users, toggle(teams, team.id, team.name))} />
              <Icon name="users" className="size-4 text-slate-400" />
              <span className="text-sm">{team.name}</span>
              <span className="ms-auto text-xs text-slate-400">{t('form.team')}</span>
            </label>
          </li>
        ))}
        {members.data?.members.map((member) => (
          <li key={member.id}>
            <label className="flex cursor-pointer items-center gap-3 px-2 py-1.5 hover:bg-slate-50">
              <input
                type="checkbox"
                className="size-4 accent-brand-600"
                checked={users.has(member.user.id)}
                onChange={() => onChange(toggle(users, member.user.id, member.user.name), teams)}
              />
              <span className="text-sm">{member.user.name}</span>
              {member.role && <span className="ms-auto text-xs text-slate-400">{t(`roles.${member.role}`)}</span>}
            </label>
          </li>
        ))}
      </ul>
    </div>
  )
}
