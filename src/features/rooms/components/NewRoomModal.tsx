import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { errorMessage, validationMessage } from '@/features/auth/utils/serverErrors'
import { useCreateRoom } from '../api/roomsApi'
import type { RoomColor } from '../types'

type Privacy = 'public' | 'private' | 'guests'

const COLORS: RoomColor[] = ['blue', 'purple', 'red', 'teal', 'green', 'amber']

/** "New room" modal: a name and who can enter. The room is drawn on the map afterwards. */
export function NewRoomModal({ workspace, roomCount, open, onClose }: { workspace: string; roomCount: number; open: boolean; onClose: () => void }) {
  const { t } = useTranslation('rooms')
  const create = useCreateRoom(workspace)
  const [name, setName] = useState('')
  const [privacy, setPrivacy] = useState<Privacy>('public')

  const close = () => {
    setName('')
    setPrivacy('public')
    create.reset()
    onClose()
  }

  const submit = () =>
    create.mutate(
      {
        name: name.trim(),
        is_private: privacy === 'private',
        allow_guests: privacy === 'guests',
        // Everyone inside talks together, and it can be recorded. Other types: "Access rules".
        type: privacy === 'guests' ? 'guest' : 'meeting',
        color: COLORS[roomCount % COLORS.length],
      },
      { onSuccess: close },
    )

  const nameError = validationMessage(create.error, 'name')

  return (
    <Modal
      open={open}
      onClose={close}
      title={t('newRoom.title')}
      description={t('newRoom.description')}
      footer={
        <>
          <Button variant="outline" onClick={close}>
            {t('cancel')}
          </Button>
          <Button type="submit" form="new-room" loading={create.isPending} disabled={name.trim().length < 2}>
            {t('newRoom.submit')}
          </Button>
        </>
      }
    >
      <form
        id="new-room"
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (name.trim().length >= 2) submit()
        }}
      >
        <FormField id="room-name" label={t('newRoom.name')} error={nameError}>
          <Input id="room-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={100} invalid={!!nameError} autoFocus />
        </FormField>
        <FormField id="room-privacy" label={t('newRoom.privacy')}>
          <Select
            id="room-privacy"
            value={privacy}
            onChange={(event) => setPrivacy(event.target.value as Privacy)}
            options={(['public', 'private', 'guests'] as const).map((value) => ({ value, label: t(`newRoom.privacyOptions.${value}`) }))}
          />
        </FormField>
        {create.error && !nameError && <Alert>{errorMessage(create.error, '')}</Alert>}
      </form>
    </Modal>
  )
}
