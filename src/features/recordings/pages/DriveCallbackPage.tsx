import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useFinishDriveConnection } from '../api/recordingsApi'
import { uploader } from '../uploader'

/** Google sends the admin back here after the consent page: finish connecting, then show Recordings. */
export function DriveCallbackPage() {
  const { t } = useTranslation('recordings')
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { mutate, isError, error } = useFinishDriveConnection()
  const code = params.get('code')
  const state = params.get('state')
  // The code works once.
  const sent = useRef(false)

  useEffect(() => {
    if (sent.current || !code || !state) return
    sent.current = true
    mutate(
      { code, state },
      {
        onSuccess: () => {
          uploader.retry()
          void navigate('/app/recordings', { replace: true, state: { driveConnected: true } })
        },
      },
    )
  }, [code, state, mutate, navigate])

  const problem = isError ? errorMessage(error, t('drive.failed')) : !code || !state ? t(params.get('error') === 'access_denied' ? 'callback.declined' : 'drive.failed') : null

  return problem ? (
    <div className="mx-auto max-w-md space-y-4">
      <Alert>{problem}</Alert>
      <Link to="/app/recordings" replace className="text-sm font-medium text-brand-600 hover:underline">
        {t('callback.back')}
      </Link>
    </div>
  ) : (
    <div className="flex flex-col items-center gap-3 py-16" role="status">
      <Spinner className="size-6 text-brand-600" />
      <p className="text-sm text-slate-500">{t('callback.connecting')}</p>
    </div>
  )
}
