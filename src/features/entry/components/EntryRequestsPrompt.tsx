import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { useCurrentMembership } from '@/features/organization/hooks/useCurrentMembership'
import { chime } from '@/lib/utils/chime'
import { type EntryDecision, useDecideEntry, useWaitingPeople } from '../api/entryApi'

/**
 * "Nour wants to enter Board room" on top of every page, the office included, so an admin lets people in
 * without leaving where they are.
 */
export function EntryRequestsPrompt() {
  const { t } = useTranslation('entry')
  const { can } = useCurrentMembership()
  const waiting = useWaitingPeople(can('rooms.manage'))
  const decide = useDecideEntry()
  const heard = useRef(new Set<string>())
  const people = waiting.data

  useEffect(() => {
    const fresh = (people ?? []).filter((person) => !heard.current.has(person.id))
    if (fresh.length === 0) return
    fresh.forEach((person) => heard.current.add(person.id))
    chime()
  }, [people])

  if (!people?.length) return null

  const button = 'h-8 px-3 text-xs'

  return (
    <section
      aria-label={t('prompt.title')}
      className="fixed inset-x-0 top-3 z-[60] mx-auto w-[min(26rem,calc(100%-1.5rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl"
    >
      <ul aria-live="polite" className="max-h-[50vh] divide-y divide-slate-100 overflow-y-auto">
        {people.map((person) => {
          const answer = (decision: EntryDecision) => decide.mutate({ person, decision })
          return (
            <li key={person.id} className="space-y-3 p-4">
              <div className="flex items-center gap-3">
                <Avatar name={person.name} className="size-9 text-xs" />
                <p className="min-w-0 text-sm">
                  <span className="block font-semibold break-words">{person.name}</span>
                  <span className="block text-slate-500">{t(`prompt.${person.kind}`, { room: person.room })}</span>
                </p>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="outline" className={button} disabled={decide.isPending} onClick={() => answer('deny')} aria-label={t('prompt.denyName', { name: person.name })}>
                  {t('prompt.deny')}
                </Button>
                {person.kind === 'member' && (
                  <Button variant="outline" className={button} disabled={decide.isPending} onClick={() => answer('always')} title={t('prompt.alwaysHint')} aria-label={t('prompt.alwaysName', { name: person.name })}>
                    {t('prompt.always')}
                  </Button>
                )}
                <Button className={button} disabled={decide.isPending} onClick={() => answer('approve')} aria-label={t('prompt.allowName', { name: person.name })}>
                  {t('prompt.allow')}
                </Button>
              </div>
            </li>
          )
        })}
      </ul>
      {decide.error && <Alert className="m-3">{errorMessage(decide.error, t('failed'))}</Alert>}
    </section>
  )
}
