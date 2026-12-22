import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { CopyField } from '@/features/access-links/components/CopyField'
import { COUNTRIES, DEFAULT_COUNTRY } from '@/features/auth/constants/countries'
import type { OrganizationRole } from '@/features/auth/types'
import { errorMessage } from '@/features/auth/utils/serverErrors'
import { ApiError } from '@/lib/api/client'
import { useInviteMembers, useTeams } from '../api/membersApi'
import type { InviteResult } from '../types'
import { parsePhones } from '../utils/parsePhones'

const MAX_PHONES = 50

/** "Invite members" modal from the Members design: phones (one per line) + team + role → SMS invitations, whose links can be copied too. */
export function InviteMembersModal({ open, onClose, organizationName }: { open: boolean; onClose: () => void; organizationName: string }) {
  const { t } = useTranslation('members')
  const teams = useTeams()
  const invite = useInviteMembers()
  const [text, setText] = useState('')
  const [country, setCountry] = useState(DEFAULT_COUNTRY)
  const [role, setRole] = useState<OrganizationRole>('student')
  const [teamId, setTeamId] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [result, setResult] = useState<{ message: string | null; data: InviteResult } | null>(null)

  const links = (result?.data.invited ?? []).flatMap(({ id, phone, link }) => (link ? [{ id, phone, link }] : []))

  const close = () => {
    setText('')
    setErrors([])
    setResult(null)
    invite.reset()
    onClose()
  }

  const submit = () => {
    const phones = parsePhones(text)
    setResult(null)
    if (phones.length === 0) return setErrors([t('inviteModal.phonesRequired')])
    if (phones.length > MAX_PHONES) return setErrors([t('inviteModal.tooMany')])
    setErrors([])

    invite.mutate(
      { phones, role, team_id: teamId || null, country_code: country },
      {
        onSuccess: (response) => {
          setResult({ message: response.message, data: response.data })
          // Keep only the numbers that were skipped, so the admin can fix them.
          setText(response.data.skipped.map((row) => row.phone).join('\n'))
        },
        onError: (error) => {
          if (error instanceof ApiError && error.code === 'validation_error') {
            setErrors(
              Object.entries(error.errors).map(([field, messages]) => {
                const line = /^phones\.(\d+)$/.exec(field)
                return line ? t('inviteModal.lineError', { line: Number(line[1]) + 1, message: messages[0] }) : (messages[0] ?? '')
              }),
            )
          } else {
            setErrors([errorMessage(error, t('inviteModal.phonesRequired'))])
          }
        },
      },
    )
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title={t('inviteModal.title')}
      description={t('inviteModal.description', { organization: organizationName })}
      footer={
        <>
          <Button variant="outline" onClick={close}>
            {t('inviteModal.close')}
          </Button>
          <Button onClick={submit} loading={invite.isPending}>
            {t('inviteModal.send')}
          </Button>
        </>
      }
    >
      <FormField id="invite-phones" label={t('inviteModal.phones')}>
        <textarea
          id="invite-phones"
          rows={4}
          dir="ltr"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={'+20 10 5555 0101\n+20 11 5555 0202'}
          aria-describedby="invite-phones-hint"
          className="w-full rounded-md border border-field-border bg-white px-3 py-2 text-sm focus:border-brand-purple focus:outline-none focus:ring-2 focus:ring-brand-purple/30"
        />
        <p id="invite-phones-hint" className="text-xs text-slate-500">
          {t('inviteModal.phonesHint')}
        </p>
      </FormField>

      <div className="grid gap-3 sm:grid-cols-3">
        <FormField id="invite-country" label={t('inviteModal.country')}>
          <Select
            id="invite-country"
            value={country}
            onChange={(event) => setCountry(event.target.value)}
            options={COUNTRIES.map((c) => ({ value: c.code, label: `${c.code} ${c.dial}` }))}
          />
        </FormField>
        <FormField id="invite-team" label={t('inviteModal.team')}>
          <Select
            id="invite-team"
            value={teamId}
            onChange={(event) => setTeamId(event.target.value)}
            placeholder={t('noTeam')}
            options={(teams.data ?? []).map((team) => ({ value: team.id, label: team.name }))}
          />
        </FormField>
        <FormField id="invite-role" label={t('inviteModal.role')}>
          <Select
            id="invite-role"
            value={role}
            onChange={(event) => setRole(event.target.value as OrganizationRole)}
            options={(['student', 'mentor', 'admin'] as const).map((value) => ({ value, label: t(`roles.${value}`) }))}
          />
        </FormField>
      </div>

      {errors.length > 0 && (
        <Alert>
          <ul className="space-y-0.5">
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </Alert>
      )}

      {result && (
        <Alert tone={result.data.invited.length > 0 ? 'success' : 'warning'}>
          <p className="font-medium">{result.message}</p>
          {result.data.skipped.length > 0 && (
            <>
              <p className="mt-1">{t('inviteModal.skipped')}</p>
              <ul>
                {result.data.skipped.map((row) => (
                  <li key={row.phone + row.reason}>
                    <span dir="ltr">{row.phone}</span> — {row.message}
                  </li>
                ))}
              </ul>
            </>
          )}
        </Alert>
      )}

      {links.length > 0 && (
        <section className="space-y-2" aria-label={t('inviteModal.links')}>
          <p className="text-xs text-slate-500">{t('inviteModal.linksHint')}</p>
          <ul className="max-h-52 space-y-3 overflow-y-auto">
            {links.map(({ id, phone, link }) => (
              <li key={id} className="space-y-1" data-testid="invite-link">
                <p className="text-xs font-medium">
                  <span dir="ltr">{phone}</span>
                </p>
                <CopyField value={link} label={t('inviteModal.linkFor', { phone })} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </Modal>
  )
}
