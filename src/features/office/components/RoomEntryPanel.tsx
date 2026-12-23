import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import type { RoomEntry } from '../hooks/useRoomEntry'

/** Over the map: ask to enter a private room, then wait for the answer. */
export function RoomEntryPanel({ entry }: { entry: RoomEntry }) {
  const { t } = useTranslation('entry')
  const { step, room } = entry
  const busy = step === 'waiting' || step === 'opening'

  return (
    <section
      aria-label={t('ask.title', { room: room.name })}
      className="absolute top-1/2 left-1/2 z-20 w-[min(22rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-5 text-center text-slate-900 shadow-2xl"
    >
      <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-brand-50 text-brand-600">{busy ? <Spinner className="size-5" /> : <Icon name="lock" className="size-5" />}</span>
      <h2 className="mt-3 text-base font-bold">{t('ask.title', { room: room.name })}</h2>
      <p role="status" className="mt-1 text-sm text-slate-500">
        {t(`ask.${step}`)}
      </p>
      {!!entry.error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {errorMessage(entry.error, t('failed'))}
        </p>
      )}
      <div className="mt-4 flex justify-center gap-2">
        {step !== 'opening' && (
          <Button variant="outline" onClick={entry.close}>
            {t(step === 'waiting' ? 'ask.cancel' : 'ask.close')}
          </Button>
        )}
        {!busy && (
          <Button onClick={entry.ask} loading={entry.asking}>
            {t(step === 'denied' ? 'ask.again' : 'ask.submit')}
          </Button>
        )}
      </div>
    </section>
  )
}
