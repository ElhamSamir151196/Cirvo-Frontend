import { useDeferredValue, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { Switch } from '@/components/ui/Switch'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useMembers } from '@/features/members/api/membersApi'
import { useDeleteRoom, useSaveRoomRules, useSetRoomType, useSyncRoomMembers } from '../api/roomsApi'
import { canRecordIn, type Room, type RoomFeatures, type RoomRules, type RoomType } from '../types'

const FEATURES: (keyof RoomFeatures)[] = ['microphone', 'camera', 'screen_share', 'recording']
const TYPES: RoomType[] = ['meeting', 'open', 'focus', 'guest']

/**
 * "Access rules" modal: room type, private / guests / media features, and — for a private room — who may enter.
 * Rendered only while open, so its form always starts from the saved room.
 */
export function AccessRulesModal({ workspace, room, onClose }: { workspace: string; room: Room; onClose: () => void }) {
  const { t } = useTranslation('rooms')
  const setRoomType = useSetRoomType(workspace)
  const saveRules = useSaveRoomRules(workspace)
  const syncMembers = useSyncRoomMembers(workspace)
  const deleteRoom = useDeleteRoom(workspace)

  const [type, setType] = useState<RoomType>(room.type)
  const [rules, setRules] = useState<RoomRules>({ is_private: room.is_private, allow_guests: room.allow_guests, features: room.features })
  const [allowed, setAllowed] = useState<Map<string, string>>(() => new Map((room.members ?? []).map((member) => [member.id, member.name])))
  const [search, setSearch] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const deferredSearch = useDeferredValue(search.trim())
  const members = useMembers({ status: 'active', search: deferredSearch, page: 1 })

  const error = setRoomType.error ?? saveRules.error ?? syncMembers.error ?? deleteRoom.error
  const membersChanged =
    rules.is_private &&
    (allowed.size !== (room.members ?? []).length || (room.members ?? []).some((member) => !allowed.has(member.id)))

  const save = async () => {
    if (type !== room.type) await setRoomType.mutateAsync({ room: room.slug, type })
    await saveRules.mutateAsync({ room: room.slug, rules })
    if (membersChanged) await syncMembers.mutateAsync({ room: room.slug, userIds: [...allowed.keys()] })
    onClose()
  }

  const toggleMember = (id: string, name: string) =>
    setAllowed((current) => {
      const next = new Map(current)
      if (next.has(id)) next.delete(id)
      else next.set(id, name)
      return next
    })

  return (
    <Modal
      open
      onClose={onClose}
      title={room.name}
      description={t('rules.description')}
      footer={
        <>
          {confirmDelete ? (
            <Button variant="danger" className="me-auto" loading={deleteRoom.isPending} onClick={() => deleteRoom.mutate(room.slug, { onSuccess: onClose })}>
              {t('rules.confirmDelete')}
            </Button>
          ) : (
            <Button variant="ghost" className="me-auto text-red-600" onClick={() => setConfirmDelete(true)}>
              {t('rules.delete')}
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button loading={setRoomType.isPending || saveRules.isPending || syncMembers.isPending} onClick={() => void save().catch(() => undefined)}>
            {t('rules.save')}
          </Button>
        </>
      }
    >
      <div>
        <FormField id="room-type" label={t('rules.type')}>
          <Select
            id="room-type"
            aria-describedby="room-type-hint"
            value={type}
            onChange={(event) => setType(event.target.value as RoomType)}
            options={(room.type === 'lobby' ? (['lobby', ...TYPES] as const) : TYPES).map((value) => ({ value, label: t(`rules.types.${value}`) }))}
          />
        </FormField>
        <p id="room-type-hint" className="mt-1.5 text-xs text-slate-500">
          {t(`rules.typeHints.${type}`)}
        </p>
      </div>

      <div className="divide-y divide-slate-100">
        <Switch label={t('rules.private')} checked={rules.is_private} onChange={(is_private) => setRules({ ...rules, is_private })} />
        <Switch label={t('rules.guests')} checked={rules.allow_guests} onChange={(allow_guests) => setRules({ ...rules, allow_guests })} />
        {FEATURES.map((feature) => (
          <Switch
            key={feature}
            label={t(`rules.features.${feature}`)}
            description={feature === 'recording' && !canRecordIn(type) ? t('rules.recordingNeedsMeeting') : undefined}
            disabled={feature === 'recording' && !canRecordIn(type)}
            checked={rules.features[feature] && (feature !== 'recording' || canRecordIn(type))}
            onChange={(value) => setRules({ ...rules, features: { ...rules.features, [feature]: value } })}
          />
        ))}
      </div>

      {rules.is_private && (
        <section className="space-y-2 rounded-xl border border-slate-200 p-3">
          <h3 className="text-sm font-semibold">{t('rules.whoCanEnter')}</h3>
          <p className="text-xs text-slate-500">{t('rules.whoCanEnterHint')}</p>
          <div className="relative">
            <Icon name="search" className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input type="search" aria-label={t('rules.searchMembers')} placeholder={t('rules.searchMembers')} value={search} onChange={(event) => setSearch(event.target.value)} className="ps-9" />
          </div>
          <ul className="max-h-44 overflow-y-auto">
            {members.data?.members.map((member) => (
              <li key={member.id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-md px-1 py-1.5 hover:bg-slate-50">
                  <input type="checkbox" className="size-4 accent-brand-600" checked={allowed.has(member.user.id)} onChange={() => toggleMember(member.user.id, member.user.name)} />
                  <Avatar name={member.user.name} className="size-6 text-[10px]" />
                  <span className="text-sm">{member.user.name}</span>
                </label>
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-500">{t('rules.selected', { count: allowed.size })}</p>
        </section>
      )}

      {error && <Alert>{errorMessage(error, '')}</Alert>}
    </Modal>
  )
}
