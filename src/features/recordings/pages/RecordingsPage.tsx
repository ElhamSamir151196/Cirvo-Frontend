import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useCurrentMembership } from '@/features/organization/hooks/useCurrentMembership'
import { useDrive, useRecordings } from '../api/recordingsApi'
import { DriveCard } from '../components/DriveCard'
import { ProgressBar } from '../components/RecordingUploads'
import { useUploads } from '../hooks/useUploads'
import type { Recording, RecordingStatus } from '../types'
import type { UploadView } from '../upload/RecordingUploader'
import { uploader } from '../uploader'
import { formatLength, formatSize, percent } from '../utils/format'

const tones: Record<RecordingStatus, BadgeTone> = { recording: 'danger', pending: 'info', uploading: 'info', retrying: 'warning', uploaded: 'success', failed: 'danger' }
const MAX_ATTEMPTS = 5

/** "Recordings" screen: the organization's Google Drive, and every recording with where its upload stands. */
export function RecordingsPage() {
  const { t } = useTranslation('recordings')
  const { can } = useCurrentMembership()
  const recordings = useRecordings()
  const drive = useDrive()
  const uploads = useUploads()
  const connected = (useLocation().state as { driveConnected?: boolean } | null)?.driveConnected === true
  const rows = recordings.data?.pages.flatMap((page) => page.data) ?? []
  const { refetch } = recordings

  // An upload here started or finished: the list on the server changed too.
  const here = [...uploads.values()].map((upload) => `${upload.id}:${upload.status}`).join()
  useEffect(() => {
    void refetch()
  }, [here, refetch])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('subtitle')}</p>
      </div>

      {connected && drive.data?.status === 'connected' && <Alert tone="success">{t('drive.justConnected')}</Alert>}
      {drive.data && <DriveCard drive={drive.data} canManage={can('settings.manage')} />}
      {drive.isError && <Alert>{errorMessage(drive.error, t('loadFailed'))}</Alert>}

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        {recordings.isPending ? (
          <div className="flex justify-center p-6">
            <Spinner className="size-6 text-brand-600" />
          </div>
        ) : recordings.isError ? (
          <Alert>{errorMessage(recordings.error, t('loadFailed'))}</Alert>
        ) : rows.length === 0 ? (
          <div className="p-6 text-center">
            <p className="text-sm font-medium">{t('empty.title')}</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">{t(can('recordings.create') ? 'empty.host' : 'empty.member')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[52rem] text-sm">
              <thead>
                <tr className="bg-slate-100 text-xs text-slate-500">
                  {(['session', 'host', 'duration', 'size', 'upload'] as const).map((column) => (
                    <th key={column} scope="col" className="px-4 py-2.5 text-start font-medium first:rounded-s-lg">
                      {t(`columns.${column}`)}
                    </th>
                  ))}
                  <th scope="col" className="rounded-e-lg px-4 py-2.5">
                    <span className="sr-only">{t('columns.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((recording) => (
                  <Row key={recording.id} recording={recording} upload={uploads.get(recording.id)} />
                ))}
              </tbody>
            </table>
          </div>
        )}
        {recordings.hasNextPage && (
          <div className="mt-4 flex justify-center">
            <Button variant="outline" loading={recordings.isFetchingNextPage} onClick={() => void recordings.fetchNextPage()}>
              {t('loadMore')}
            </Button>
          </div>
        )}
      </section>
    </div>
  )
}

/** `upload`: the file is on this computer, so what we know here is fresher than the list. */
function Row({ recording, upload }: { recording: Recording; upload: UploadView | undefined }) {
  const { t, i18n } = useTranslation('recordings')
  const language = i18n.resolvedLanguage ?? 'en'
  const uploaded = recording.status === 'uploaded'
  const status: RecordingStatus = uploaded ? 'uploaded' : (upload?.status ?? recording.status)
  const waiting = !uploaded && !upload && recording.waiting_for_host
  const size = upload?.size || recording.size_bytes
  const date = new Intl.DateTimeFormat(language, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(recording.started_at))

  return (
    <tr className="border-b border-slate-100 last:border-0" data-testid="recording-row">
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-brand-blue">
            <Icon name="video" />
          </span>
          <div className="min-w-0">
            <p className="font-medium">{recording.title}</p>
            <p className="text-xs text-slate-500">{date}</p>
          </div>
        </div>
      </td>
      <td className="px-4 py-3">{recording.host?.name ?? '—'}</td>
      <td className="px-4 py-3 whitespace-nowrap">{formatLength(t, recording.duration_seconds)}</td>
      <td className="px-4 py-3 whitespace-nowrap">{formatSize(language, size)}</td>
      <td className="w-64 px-4 py-3">
        <Badge tone={waiting ? 'neutral' : tones[status]}>{t(waiting ? 'status.waiting' : `status.${status}`)}</Badge>
        {!waiting && (status === 'uploading' || status === 'retrying') && <ProgressBar value={percent(upload?.uploaded ?? recording.uploaded_bytes, size)} label={t('columns.upload')} className="mt-1.5 max-w-36" />}
        <Note recording={recording} upload={upload} status={status} waiting={waiting} percentage={percent(upload?.uploaded ?? recording.uploaded_bytes, size)} />
      </td>
      <td className="px-4 py-3">
        <div className="flex justify-end gap-2">
          {uploaded && recording.drive_url && (
            <a href={recording.drive_url} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-md border border-field-border px-3 text-sm font-medium whitespace-nowrap text-slate-600 hover:bg-slate-50">
              {t('openInDrive')}
            </a>
          )}
          {!uploaded && upload && (status === 'failed' || status === 'pending') && <SaveCopy id={recording.id} />}
          {!uploaded && upload && status === 'failed' && (
            <Button className="h-9 whitespace-nowrap" onClick={() => uploader.retry(recording.id)}>
              {t('retry')}
            </Button>
          )}
        </div>
      </td>
    </tr>
  )
}

function Note({ recording, upload, status, waiting, percentage }: { recording: Recording; upload: UploadView | undefined; status: RecordingStatus; waiting: boolean; percentage: number }) {
  const { t, i18n } = useTranslation('recordings')
  const text = 'mt-1 text-xs text-slate-500'

  if (waiting) return <p className={text}>{recording.is_host ? t('note.openHere') : t('note.waitingFor', { name: recording.host?.name ?? '' })}</p>
  if (status === 'uploading') return <p className={text}>{t('note.percent', { value: percentage })}</p>
  if (status === 'retrying') {
    return upload ? <Countdown key={upload.nextAt} attempt={upload.attempt} until={upload.nextAt} /> : <p className={text}>{t('note.attempt', { attempt: Math.min(recording.attempts + 1, MAX_ATTEMPTS), total: MAX_ATTEMPTS })}</p>
  }
  if (status === 'pending') return <p className={text}>{t(upload?.error ? 'note.noDrive' : 'note.queued')}</p>
  if (status === 'failed') {
    const code = upload?.error ?? recording.error ?? ''
    return <p className="mt-1 text-xs text-red-600">{i18n.exists(`recordings:errors.${code}`) ? t(`errors.${code}`) : t('errors.other')}</p>
  }
  return null
}

/** "Attempt 2 of 5, next in 30s". */
function Countdown({ attempt, until }: { attempt: number; until: number | null }) {
  const { t } = useTranslation('recordings')
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  return <p className="mt-1 text-xs text-slate-500">{t('note.retrying', { attempt, total: MAX_ATTEMPTS, seconds: Math.max(0, Math.ceil(((until ?? now) - now) / 1000)) })}</p>
}

/** Downloads the recording from this computer: useful while there is no Drive. */
function SaveCopy({ id }: { id: string }) {
  const { t } = useTranslation('recordings')
  const [saving, setSaving] = useState(false)

  const save = async () => {
    setSaving(true)
    try {
      const file = await uploader.file(id)
      if (!file) return
      const url = URL.createObjectURL(file.blob)
      const link = document.createElement('a')
      link.href = url
      link.download = file.name
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Button variant="outline" className="h-9 whitespace-nowrap" loading={saving} onClick={() => void save()}>
      {t('saveCopy')}
    </Button>
  )
}
