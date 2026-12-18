import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useDeleteTeam, useSaveTeam, useTeams } from '../api/membersApi'
import type { Team } from '../types'

/** Create, rename and delete the organization's teams. */
export function TeamsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation('members')
  const teams = useTeams()
  const save = useSaveTeam()
  const remove = useDeleteTeam()
  const [name, setName] = useState('')
  const [editing, setEditing] = useState<{ team: Team; name: string } | null>(null)
  const error = save.error ?? remove.error

  const add = () => {
    if (name.trim().length < 2) return
    save.mutate({ name: name.trim() }, { onSuccess: () => setName('') })
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('teamsModal.title')}
      description={t('teamsModal.description')}
      footer={
        <Button variant="outline" onClick={onClose}>
          {t('teamsModal.close')}
        </Button>
      }
    >
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          add()
        }}
      >
        <Input aria-label={t('teamsModal.name')} placeholder={t('teamsModal.name')} value={name} onChange={(event) => setName(event.target.value)} maxLength={100} />
        <Button type="submit" loading={save.isPending && !editing}>
          {t('teamsModal.add')}
        </Button>
      </form>

      {error && <Alert>{errorMessage(error, '')}</Alert>}

      {teams.data?.length === 0 && <p className="text-sm text-slate-500">{t('teamsModal.empty')}</p>}
      <ul className="divide-y divide-slate-100">
        {teams.data?.map((team) => (
          <li key={team.id} className="flex items-center gap-2 py-2">
            {editing?.team.id === team.id ? (
              <form
                className="flex flex-1 gap-2"
                onSubmit={(event) => {
                  event.preventDefault()
                  save.mutate({ slug: team.slug, name: editing.name.trim() }, { onSuccess: () => setEditing(null) })
                }}
              >
                <Input aria-label={t('teamsModal.name')} value={editing.name} onChange={(event) => setEditing({ team, name: event.target.value })} autoFocus />
                <Button type="submit" loading={save.isPending}>
                  {t('teamsModal.save')}
                </Button>
              </form>
            ) : (
              <>
                <span className="flex-1">
                  <span className="block text-sm font-medium">{team.name}</span>
                  <span className="block text-xs text-slate-500">{t('teamsModal.membersCount', { count: team.members_count ?? 0 })}</span>
                </span>
                <Button variant="ghost" onClick={() => setEditing({ team, name: team.name })}>
                  {t('teamsModal.rename')}
                </Button>
                <Button
                  variant="ghost"
                  className="text-red-600"
                  onClick={() => {
                    if (window.confirm(t('teamsModal.deleteConfirm', { name: team.name }))) remove.mutate(team.slug)
                  }}
                >
                  {t('teamsModal.delete')}
                </Button>
              </>
            )}
          </li>
        ))}
      </ul>
    </Modal>
  )
}
