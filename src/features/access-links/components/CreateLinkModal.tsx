import { useDeferredValue, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { Switch } from '@/components/ui/Switch'
import { errorMessage, validationMessage } from '@/features/auth/utils/serverErrors'
import { useMembers } from '@/features/members/api/membersApi'
import { useRooms, useWorkspaces } from '@/features/rooms/api/roomsApi'
import { useCreateAccessLink } from '../api/accessLinksApi'
import type { AccessLinkType, GuestPermissions } from '../types'
import { CopyField } from './CopyField'

export type LinkChoice = AccessLinkType | 'invite'

const LIFETIMES = [15, 60, 1440]
/** The API's limit. */
const MAX_CAP = 500
const PERMISSIONS: (keyof GuestPermissions)[] = ['microphone', 'camera', 'screen_share', 'chat']

const inDays = (days: number) => {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return date.toISOString().slice(0, 10)
}

interface CreateLinkModalProps {
  open: boolean
  onClose: () => void
  onInvite: () => void
  /** Opened from inside the office: starts on where you are, and other pages open in a new tab so you stay there. */
  place?: { workspace: string; roomId: string | null }
}

/**
 * "Create access link" (design "Virtual office → Invite"): opens on a public guest link with its expiry, participant
 * cap and switches. Also private space and passwordless (member invites open the SMS invite modal).
 * After creating, the full URL is shown once with a copy button — secret links can't be shown again.
 */
export function CreateLinkModal({ open, onClose, onInvite, place }: CreateLinkModalProps) {
  const { t } = useTranslation('links')
  const create = useCreateAccessLink()
  const workspaces = useWorkspaces()

  const [type, setType] = useState<AccessLinkType>('guest')
  const [workspaceSlug, setWorkspaceSlug] = useState(place?.workspace ?? '')
  const [pickedRoom, setRoomId] = useState(place?.roomId ?? '')
  const [name, setName] = useState('')
  const [expiresOn, setExpiresOn] = useState(() => inDays(7))
  const [maxUses, setMaxUses] = useState('20')
  const [approval, setApproval] = useState(true)
  const [permissions, setPermissions] = useState<GuestPermissions>({ microphone: true, camera: true, screen_share: true, chat: true })
  const [userId, setUserId] = useState('')
  const [memberSearch, setMemberSearch] = useState('')
  const [lifetime, setLifetime] = useState('15')
  const [sendSms, setSendSms] = useState(true)

  const workspace = workspaces.data?.find((item) => item.slug === workspaceSlug) ?? workspaces.data?.[0]
  const rooms = useRooms(workspace?.slug)
  const deferredSearch = useDeferredValue(memberSearch.trim())
  const members = useMembers({ status: 'active', search: deferredSearch, page: 1 })
  const roomOptions = (rooms.data ?? []).filter((room) => type !== 'guest' || room.allow_guests)
  // The room you stand in may not take guests.
  const roomId = roomOptions.some((room) => room.id === pickedRoom) ? pickedRoom : ''

  const close = () => {
    create.reset()
    setName('')
    setRoomId('')
    setUserId('')
    onClose()
  }

  const stepCap = (by: number) => setMaxUses(String(Math.min(MAX_CAP, Math.max(1, (Number(maxUses) || 0) + by))))

  const submit = () => {
    if (!workspace) return
    create.mutate({
      type,
      workspace_id: workspace.id,
      room_id: roomId || null,
      name: name.trim() || undefined,
      ...(type === 'guest' && {
        expires_at: new Date(`${expiresOn}T23:59:59`).toISOString(),
        max_uses: Number(maxUses),
        requires_approval: approval,
        permissions,
      }),
      ...(type === 'passwordless' && { user_id: userId, expires_in_minutes: Number(lifetime), send_sms: sendSms }),
    })
  }

  if (create.data) {
    return (
      <Modal
        open={open}
        onClose={close}
        title={t('created.title')}
        description={t('created.description')}
        footer={<Button onClick={close}>{t('done')}</Button>}
      >
        <CopyField value={create.data.url} label={t('created.url')} />
        {create.data.link.url_is_partial && <Alert tone="info">{t('created.onlyOnce')}</Alert>}
      </Modal>
    )
  }

  const error = (field: string) => validationMessage(create.error, field)
  const generalError = create.error && !['room_id', 'expires_at', 'max_uses', 'user_id', 'name', 'workspace_id'].some(error) ? create.error : null

  return (
    <Modal
      open={open}
      onClose={close}
      title={t('create.title')}
      description={t('create.description')}
      footer={
        <>
          <Button variant="outline" onClick={close}>
            {t('cancel')}
          </Button>
          <Button type="submit" form="create-link" loading={create.isPending} disabled={type === 'guest' && roomOptions.length === 0}>
            {t('create.submit')}
          </Button>
        </>
      }
    >
      <form
        id="create-link"
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          submit()
        }}
      >
        {workspaces.data && workspaces.data.length > 1 && (
          <FormField id="link-workspace" label={t('create.workspace')}>
            <Select
              id="link-workspace"
              value={workspace?.slug ?? ''}
              onChange={(event) => {
                setWorkspaceSlug(event.target.value)
                setRoomId('')
              }}
              options={workspaces.data.map((item) => ({ value: item.slug, label: item.name }))}
            />
          </FormField>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField id="link-type" label={t('create.type')}>
            <Select
              id="link-type"
              value={type}
              onChange={(event) => {
                const value = event.target.value as LinkChoice
                if (value === 'invite') {
                  close()
                  onInvite()
                  return
                }
                setType(value)
                setRoomId('')
              }}
              options={(['guest', 'private', 'invite', 'passwordless'] as const).map((value) => ({ value, label: t(`types.${value}`) }))}
            />
          </FormField>
          <FormField id="link-room" label={t('create.room')} error={error('room_id')}>
            <Select
              id="link-room"
              value={roomId}
              invalid={!!error('room_id')}
              onChange={(event) => setRoomId(event.target.value)}
              placeholder={type === 'guest' ? t('create.pickRoom') : t('create.wholeWorkspace')}
              options={roomOptions.map((room) => ({ value: room.id, label: room.name }))}
            />
          </FormField>
        </div>
        <p className="-mt-2 text-xs text-slate-500">{t(`typeHints.${type}`)}</p>
        {type === 'guest' && rooms.data && roomOptions.length === 0 && (
          <Alert tone="info">
            {t('create.noGuestRooms')}{' '}
            <Link to="/app/rooms" target={place && '_blank'} className="font-semibold underline">
              {t('create.openRooms')}
            </Link>
          </Alert>
        )}

        {type === 'guest' && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField id="link-expires" label={t('create.expiresOn')} error={error('expires_at')}>
                <Input id="link-expires" type="date" required value={expiresOn} min={inDays(0)} max={inDays(89)} onChange={(event) => setExpiresOn(event.target.value)} invalid={!!error('expires_at')} />
              </FormField>
              <FormField id="link-cap" label={t('create.participantCap')} error={error('max_uses')}>
                <div className="flex h-10 items-center rounded-md border border-field-border bg-white focus-within:border-brand-purple focus-within:ring-2 focus-within:ring-brand-purple/30">
                  <button type="button" className="h-full px-4 text-slate-500 hover:text-slate-900" aria-label={t('create.fewer')} onClick={() => stepCap(-1)}>
                    −
                  </button>
                  <input
                    id="link-cap"
                    type="number"
                    min={1}
                    max={MAX_CAP}
                    required
                    value={maxUses}
                    onChange={(event) => setMaxUses(event.target.value)}
                    aria-invalid={!!error('max_uses')}
                    className="h-full w-full min-w-0 [appearance:textfield] bg-transparent text-center text-sm focus:outline-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <button type="button" className="h-full px-4 text-slate-500 hover:text-slate-900" aria-label={t('create.moreGuests')} onClick={() => stepCap(1)}>
                    +
                  </button>
                </div>
              </FormField>
            </div>
            <div className="divide-y divide-slate-100">
              <Switch label={t('create.approval')} description={t('create.approvalHint')} checked={approval} onChange={setApproval} />
              {PERMISSIONS.map((permission) => (
                <Switch
                  key={permission}
                  label={t(`permissions.${permission}`)}
                  checked={permissions[permission]}
                  onChange={(value) => setPermissions({ ...permissions, [permission]: value })}
                />
              ))}
            </div>
          </>
        )}

        {type === 'passwordless' && (
          <>
            <FormField id="link-member" label={t('create.member')} error={error('user_id')}>
              <Input
                type="search"
                aria-label={t('create.searchMember')}
                placeholder={t('create.searchMember')}
                value={memberSearch}
                onChange={(event) => setMemberSearch(event.target.value)}
              />
              <Select
                id="link-member"
                className="mt-2"
                value={userId}
                invalid={!!error('user_id')}
                onChange={(event) => setUserId(event.target.value)}
                placeholder={t('create.pickMember')}
                options={(members.data?.members ?? []).map((member) => ({ value: member.user.id, label: member.user.name }))}
              />
            </FormField>
            <FormField id="link-lifetime" label={t('create.lifetime')}>
              <Select
                id="link-lifetime"
                value={lifetime}
                onChange={(event) => setLifetime(event.target.value)}
                options={LIFETIMES.map((minutes) => ({ value: String(minutes), label: t(`lifetimes.${minutes}`) }))}
              />
            </FormField>
            <Switch label={t('create.sendSms')} checked={sendSms} onChange={setSendSms} />
          </>
        )}

        <FormField id="link-name" label={t('create.name')} error={error('name')}>
          <Input id="link-name" value={name} maxLength={120} placeholder={t('create.namePlaceholder')} onChange={(event) => setName(event.target.value)} />
        </FormField>

        {generalError && <Alert>{errorMessage(generalError, '')}</Alert>}
      </form>
    </Modal>
  )
}
