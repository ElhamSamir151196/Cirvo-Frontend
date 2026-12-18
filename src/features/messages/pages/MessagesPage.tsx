import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useCurrentMembership } from '@/features/organization/hooks/useCurrentMembership'
import { useOrganizationToday } from '@/features/schedules/hooks'
import { useArchiveChannel, useConversations } from '../api/messagesApi'
import { ChannelModal } from '../components/ChannelModal'
import { ConversationList } from '../components/ConversationList'
import { NewMessageModal } from '../components/NewMessageModal'
import { ThreadView } from '../components/ThreadView'
import { useMessagesRealtime } from '../realtime/useMessagesRealtime'
import type { Conversation } from '../types'

/** "Messages": channels and direct messages (design frame "Message", same for every role). */
export function MessagesPage() {
  const { t } = useTranslation('messages')
  const { can } = useCurrentMembership()
  const { timezone, today } = useOrganizationToday()
  const conversations = useConversations()
  const archive = useArchiveChannel()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [writing, setWriting] = useState(false)
  const [channelForm, setChannelForm] = useState<'new' | Conversation | null>(null)
  const [archiving, setArchiving] = useState<Conversation | null>(null)
  const canManage = can('messages.manage')

  const list = conversations.data ?? []
  useMessagesRealtime(list.map((conversation) => conversation.id))
  const selected = list.find((conversation) => conversation.id === selectedId) ?? list[0] ?? null

  const header = selected && (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
      <div className="flex min-w-0 items-center gap-3">
        {selected.kind === 'direct' && <Avatar name={selected.name ?? '?'} />}
        <div className="min-w-0">
          <h2 className="truncate font-semibold" data-testid="thread-title">
            {selected.kind === 'channel' ? `# ${selected.name}` : selected.name}
          </h2>
          {selected.kind === 'channel' && (
            <p className="truncate text-xs text-slate-500">
              {[selected.description, t(`audience.${selected.audience ?? 'everyone'}`), selected.team?.name].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>
      </div>
      {selected.kind === 'channel' && canManage && (
        <div className="flex gap-2">
          <Button variant="outline" className="h-8 px-3 text-xs" onClick={() => setChannelForm(selected)}>
            {t('channel.editButton')}
          </Button>
          {!selected.is_default && (
            <Button variant="outline" className="h-8 px-3 text-xs text-red-600" onClick={() => setArchiving(selected)}>
              {t('channel.archive')}
            </Button>
          )}
        </div>
      )}
    </div>
  )

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('subtitle')}</p>
      </div>

      {conversations.error && <Alert>{errorMessage(conversations.error, t('loadFailed'))}</Alert>}

      <section className="grid h-[calc(100vh-13rem)] min-h-[30rem] overflow-hidden rounded-2xl border border-slate-200 bg-white md:grid-cols-[16rem_1fr]">
        <div className="max-h-56 border-b border-slate-100 md:max-h-none md:border-e md:border-b-0">
          {conversations.isPending ? (
            <div className="flex justify-center p-8">
              <Spinner className="size-5 text-brand-600" />
            </div>
          ) : (
            <ConversationList
              conversations={list}
              selectedId={selected?.id ?? null}
              onSelect={(conversation) => setSelectedId(conversation.id)}
              onNewMessage={() => setWriting(true)}
              onNewChannel={canManage ? () => setChannelForm('new') : undefined}
            />
          )}
        </div>
        <div className="min-h-0">
          {selected ? (
            <ThreadView key={selected.id} conversation={selected} timezone={timezone} today={today} canModerate={canManage} header={header} />
          ) : (
            !conversations.isPending && <p className="p-10 text-center text-sm text-slate-500">{t('nothing')}</p>
          )}
        </div>
      </section>

      {writing && (
        <NewMessageModal
          onClose={() => setWriting(false)}
          onOpened={(conversation) => {
            setWriting(false)
            setSelectedId(conversation.id)
          }}
        />
      )}
      {channelForm && (
        <ChannelModal
          channel={channelForm === 'new' ? undefined : channelForm}
          onClose={() => setChannelForm(null)}
          onSaved={(channel) => {
            setChannelForm(null)
            setSelectedId(channel.id)
          }}
        />
      )}
      <Modal
        open={archiving !== null}
        onClose={() => setArchiving(null)}
        title={t('channel.archiveTitle', { name: archiving?.name ?? '' })}
        description={t('channel.archiveHint')}
        footer={
          <>
            <Button variant="outline" onClick={() => setArchiving(null)}>
              {t('cancel')}
            </Button>
            <Button
              variant="danger"
              loading={archive.isPending}
              onClick={() =>
                archiving &&
                archive.mutate(archiving.id, {
                  onSuccess: () => {
                    setArchiving(null)
                    setSelectedId(null)
                  },
                })
              }
            >
              {t('channel.archive')}
            </Button>
          </>
        }
      >
        {archive.error && <Alert>{errorMessage(archive.error, t('channel.failed'))}</Alert>}
      </Modal>
    </div>
  )
}
