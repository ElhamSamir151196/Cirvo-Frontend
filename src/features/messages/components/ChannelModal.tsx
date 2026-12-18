import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { errorMessage, validationMessage } from '@/features/auth/utils/serverErrors'
import { useTeams } from '@/features/members/api/membersApi'
import { useCreateChannel, useUpdateChannel } from '../api/messagesApi'
import type { ChannelAudience, ChannelInput, Conversation } from '../types'

const AUDIENCES: ChannelAudience[] = ['everyone', 'mentors', 'students']

/** New / edit channel (admins): name, description, who reads it and an optional team. */
export function ChannelModal({ channel, onClose, onSaved }: { channel?: Conversation; onClose: () => void; onSaved: (channel: Conversation) => void }) {
  const { t } = useTranslation('messages')
  const [form, setForm] = useState<ChannelInput>({
    name: channel?.name ?? '',
    description: channel?.description ?? '',
    audience: channel?.audience ?? 'everyone',
    team: channel?.team?.slug ?? '',
  })
  const teams = useTeams()
  const create = useCreateChannel()
  const update = useUpdateChannel()
  const mutation = channel ? update : create
  const locked = channel?.is_default ?? false

  const set = <K extends keyof ChannelInput>(key: K, value: ChannelInput[K]) => setForm((current) => ({ ...current, [key]: value }))
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (channel) update.mutate({ ...form, id: channel.id }, { onSuccess: onSaved })
    else create.mutate(form, { onSuccess: onSaved })
  }
  const fieldError = (field: string) => validationMessage(mutation.error, field)
  const generalError = mutation.error && !['name', 'description', 'audience', 'team'].some((field) => fieldError(field))

  return (
    <Modal
      open
      onClose={onClose}
      title={channel ? t('channel.edit') : t('channel.new')}
      description={t('channel.hint')}
      className="max-w-md"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button type="submit" form="channel-form" loading={mutation.isPending}>
            {channel ? t('save') : t('channel.create')}
          </Button>
        </>
      }
    >
      <form id="channel-form" className="space-y-4" onSubmit={submit} noValidate>
        {generalError && <Alert>{errorMessage(mutation.error, t('channel.failed'))}</Alert>}
        <FormField id="channel-name" label={t('channel.name')} error={fieldError('name')}>
          <Input id="channel-name" value={form.name} maxLength={80} placeholder="frontend" onChange={(event) => set('name', event.target.value)} />
        </FormField>
        <FormField id="channel-description" label={t('channel.description')} error={fieldError('description')}>
          <Input id="channel-description" value={form.description} maxLength={300} onChange={(event) => set('description', event.target.value)} />
        </FormField>
        <FormField id="channel-audience" label={t('channel.audience')} error={fieldError('audience')}>
          <Select
            id="channel-audience"
            value={form.audience}
            disabled={locked}
            onChange={(event) => set('audience', event.target.value as ChannelAudience)}
            options={AUDIENCES.map((value) => ({ value, label: t(`audience.${value}`) }))}
          />
        </FormField>
        <FormField id="channel-team" label={t('channel.team')} error={fieldError('team')}>
          <Select
            id="channel-team"
            value={form.team}
            disabled={locked}
            onChange={(event) => set('team', event.target.value)}
            placeholder={t('channel.anyTeam')}
            options={(teams.data ?? []).map((team) => ({ value: team.slug, label: team.name }))}
          />
        </FormField>
        {locked && <p className="text-xs text-slate-500">{t('channel.defaultLocked')}</p>}
      </form>
    </Modal>
  )
}
