import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useChangeDriveFolder, useConnectDrive, useDisconnectDrive } from '../api/recordingsApi'
import type { DriveState } from '../types'

/** The organization's Google Drive: connect it, choose the folder, disconnect. Others only see whether it works. */
export function DriveCard({ drive, canManage }: { drive: DriveState; canManage: boolean }) {
  const { t } = useTranslation('recordings')
  const [dialog, setDialog] = useState<'folder' | 'disconnect' | null>(null)
  const connect = useConnectDrive()
  const state = drive.status ?? 'none'
  const [now] = useState(() => new Date())
  const path = [drive.folder, now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0')].filter(Boolean).join(' / ')

  const open = () => connect.mutate(undefined, { onSuccess: (url) => window.location.assign(url) })

  return (
    <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5" aria-label="Google Drive">
      <div className="flex flex-wrap items-center gap-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-brand-blue">
          <Icon name="cloud" className="size-5" />
        </span>
        <div className="min-w-0 flex-1 basis-56">
          <h2 className="text-sm font-semibold">{t(`drive.${state}.title`)}</h2>
          <p className="mt-0.5 text-xs break-words text-slate-500">
            {drive.status === 'connected' ? (
              <bdi>{[drive.email, path].filter(Boolean).join(' → ')}</bdi>
            ) : (
              t(!drive.available ? 'drive.unavailable' : canManage ? `drive.${state}.body` : 'drive.askAdmin')
            )}
          </p>
        </div>
        {drive.status && <Badge tone={drive.status === 'connected' ? 'success' : drive.status === 'expired' ? 'warning' : 'danger'}>{t(`drive.status.${drive.status}`)}</Badge>}
        {canManage && drive.available && (
          <div className="flex flex-wrap gap-2">
            {drive.status !== 'connected' && (
              <Button onClick={open} loading={connect.isPending || connect.isSuccess}>
                {t(drive.status ? 'drive.reconnect' : 'drive.connect')}
              </Button>
            )}
            {drive.status === 'connected' && (
              <Button variant="outline" onClick={() => setDialog('folder')}>
                {t('drive.changeFolder')}
              </Button>
            )}
            {drive.status && (
              <Button variant="outline" onClick={() => setDialog('disconnect')}>
                {t('drive.disconnect')}
              </Button>
            )}
          </div>
        )}
      </div>
      {connect.isError && <Alert>{errorMessage(connect.error, t('drive.failed'))}</Alert>}
      {drive.status === 'connected' && <p className="text-xs text-slate-500">{t('drive.privacy')}</p>}

      <FolderDialog key={drive.folder_name} open={dialog === 'folder'} current={drive.folder_name ?? ''} onClose={() => setDialog(null)} />
      <DisconnectDialog open={dialog === 'disconnect'} onClose={() => setDialog(null)} />
    </section>
  )
}

function FolderDialog({ open, current, onClose }: { open: boolean; current: string; onClose: () => void }) {
  const { t } = useTranslation('recordings')
  const [name, setName] = useState(current)
  const change = useChangeDriveFolder()
  const save = () => change.mutate(name.trim(), { onSuccess: onClose })

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('folder.title')}
      description={t('folder.body')}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button onClick={save} loading={change.isPending} disabled={!name.trim()}>
            {t('folder.save')}
          </Button>
        </>
      }
    >
      {change.isError && <Alert>{errorMessage(change.error, t('drive.failed'))}</Alert>}
      <FormField id="drive-folder" label={t('folder.name')}>
        <Input id="drive-folder" value={name} maxLength={120} onChange={(event) => setName(event.target.value)} />
      </FormField>
    </Modal>
  )
}

function DisconnectDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation('recordings')
  const disconnect = useDisconnectDrive()

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('disconnect.title')}
      description={t('disconnect.body')}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('disconnect.keep')}
          </Button>
          <Button variant="danger" onClick={() => disconnect.mutate(undefined, { onSuccess: onClose })} loading={disconnect.isPending}>
            {t('drive.disconnect')}
          </Button>
        </>
      }
    >
      {disconnect.isError && <Alert>{errorMessage(disconnect.error, t('drive.failed'))}</Alert>}
    </Modal>
  )
}
