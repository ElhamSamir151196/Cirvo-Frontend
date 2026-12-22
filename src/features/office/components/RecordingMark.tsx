import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { RoomRecording } from '../types'

/** Everyone in a recorded room sees this, guests too: who is recording, and (if the organization wants it) a notice. */
export function RecordingMark({ recording, mine }: { recording: RoomRecording; mine: boolean }) {
  const { t } = useTranslation('office')
  const [seen, setSeen] = useState(false)

  return (
    <div className="absolute top-4 left-1/2 z-10 flex w-max max-w-[min(26rem,calc(100%-2rem))] -translate-x-1/2 flex-col items-center gap-2 max-sm:top-20">
      <p role="status" className="inline-flex items-center gap-2 rounded-full bg-red-600 px-3 py-1 text-xs font-semibold text-white shadow-lg" data-testid="recording-mark">
        <span className="size-2 animate-pulse rounded-full bg-white" aria-hidden="true" />
        {mine ? t('recording.byYou') : t('recording.by', { name: recording.name })}
      </p>
      {recording.notice && !mine && !seen && (
        <div role="alert" className="rounded-xl bg-white p-3 text-sm text-slate-800 shadow-lg">
          <p>{t('recording.notice', { name: recording.name })}</p>
          <button type="button" onClick={() => setSeen(true)} className="mt-2 rounded-md bg-slate-900 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-700">
            {t('recording.ok')}
          </button>
        </div>
      )}
    </div>
  )
}
