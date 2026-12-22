import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { useAuthStore } from '@/features/auth/store/authStore'
import { useUploads } from '../hooks/useUploads'
import { uploader } from '../uploader'
import { percent } from '../utils/format'

/**
 * Goes on with uploads left on this computer, warns before the page closes while one is running, and shows
 * the progress in a corner of every page.
 */
export function RecordingUploads() {
  const { t } = useTranslation('recordings')
  const userId = useAuthStore((s) => s.user?.id)
  const uploads = useUploads()
  const { pathname } = useLocation()

  useEffect(() => {
    if (userId) void uploader.resume(userId)
  }, [userId])

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (uploader.busy) event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])

  const running = [...uploads.values()].filter((upload) => upload.status === 'uploading' || upload.status === 'retrying')
  const [first] = running
  if (!first || pathname === '/app/recordings') return null

  const size = running.reduce((sum, upload) => sum + upload.size, 0)
  const uploaded = running.reduce((sum, upload) => sum + upload.uploaded, 0)
  return (
    <Link to="/app/recordings" className="fixed end-4 bottom-4 z-30 w-64 rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg" data-testid="upload-chip">
      <p className="truncate font-semibold text-slate-900">{running.length === 1 ? t('chip.one', { title: first.title }) : t('chip.many', { total: running.length })}</p>
      <ProgressBar value={percent(uploaded, size)} label={t('columns.upload')} className="mt-2" />
      <p className="mt-1.5 text-slate-500">{t('chip.keepOpen')}</p>
    </Link>
  )
}

export function ProgressBar({ value, label, className = '' }: { value: number; label: string; className?: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className={`h-1.5 overflow-hidden rounded-full bg-slate-200 ${className}`}>
      <div className="h-full rounded-full bg-brand-gradient transition-[width]" style={{ width: `${value}%` }} />
    </div>
  )
}
