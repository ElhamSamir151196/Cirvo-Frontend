import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage, validationMessage } from '@/features/auth/utils/serverErrors'
import { useAuthStore } from '@/features/auth/store/authStore'
import { usableMemberships } from '@/features/organization/hooks/useCurrentMembership'
import { useOrganizationStore } from '@/features/organization/store/organizationStore'
import { ApiError } from '@/lib/api/client'
import { guestKeys, publicLinksApi } from '../api/accessLinksApi'
import { DeviceSetup } from '../components/DeviceSetup'
import { GuestOffice } from '../components/GuestOffice'
import type { GuestLinkPreview, GuestPermissions, JoinedGuest } from '../types'

/** The guest token lives for this browser tab only, per link. */
const storageKey = (token: string) => `cirvo.guest.${token}`

function readStoredGuest(token: string): string | null {
  try {
    return window.sessionStorage.getItem(storageKey(token))
  } catch {
    return null
  }
}

const FEATURES = ['microphone', 'camera', 'screen_share', 'chat'] as const

function FeatureList({ permissions }: { permissions: GuestPermissions }) {
  const { t } = useTranslation('links')
  return (
    <ul className="flex flex-wrap gap-2">
      {FEATURES.map((feature) => (
        <li key={feature}>
          <Badge tone={permissions[feature] ? 'success' : 'neutral'}>{t(`permissions.${feature}`)}</Badge>
        </li>
      ))}
    </ul>
  )
}

/** Someone of the company opened its guest link: they belong in the room as themselves, not as a guest. */
function MemberEntry({ link }: { link: GuestLinkPreview }) {
  const { t } = useTranslation('links')
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const selectOrganization = useOrganizationStore((s) => s.select)
  const member = usableMemberships(user?.memberships).some((item) => item.organization.slug === link.organization.slug && item.permissions.includes('office.enter'))
  if (!user || !member) return null

  const enter = () => {
    selectOrganization(link.organization.slug)
    const query = new URLSearchParams({ workspace: link.workspace.slug })
    if (link.room) query.set('room', link.room.slug)
    void navigate(`/app/office?${query}`)
  }

  return (
    <section className="mt-6 space-y-3 rounded-xl border border-brand-600/20 bg-brand-50 p-4">
      <h2 className="text-sm font-semibold text-slate-900">{t('guestEntry.member.title', { name: user.name })}</h2>
      <p className="text-xs text-slate-600">{t('guestEntry.member.body')}</p>
      <Button fullWidth onClick={enter}>
        {t('guestEntry.member.enter', { name: user.name })}
      </Button>
      <p className="text-center text-xs text-slate-500">{t('guestEntry.member.or')}</p>
    </section>
  )
}

/**
 * Public guest link `/g/{token}`: preview → display name → microphone and camera (while a host decides)
 * → the link's room in the office. A guest has no account and never becomes a member.
 */
export function GuestEntryPage() {
  const { t } = useTranslation('links')
  const { token = '' } = useParams()
  const [guestToken, setGuestToken] = useState<string | null>(() => readStoredGuest(token))
  const [name, setName] = useState('')
  const [entered, setEntered] = useState(false)

  const preview = useQuery({ queryKey: ['guest-link', token], queryFn: () => publicLinksApi.guestPreview(token), retry: false, enabled: !guestToken })
  const session = useQuery({
    queryKey: guestKeys.session(guestToken),
    enabled: !!guestToken,
    retry: false,
    queryFn: () => publicLinksApi.guestSession(guestToken ?? ''),
    refetchInterval: (query) => (query.state.data?.guest.status === 'pending' ? 3000 : false),
  })
  const join = useMutation({
    mutationFn: () => publicLinksApi.joinAsGuest(token, name.trim()),
    onSuccess: (joined: JoinedGuest) => {
      try {
        window.sessionStorage.setItem(storageKey(token), joined.token)
      } catch {
        // Private mode: the session simply isn't kept across reloads.
      }
      setGuestToken(joined.token)
    },
  })

  const leave = () => {
    window.sessionStorage.removeItem(storageKey(token))
    setGuestToken(null)
    setEntered(false)
    join.reset()
  }

  if (preview.isLoading || session.isLoading) {
    return (
      <div className="flex justify-center py-10">
        <Spinner className="size-6 text-brand-600" />
      </div>
    )
  }

  // A lost network keeps the visit; only the API's answer ends it.
  const over = session.error instanceof ApiError && session.error.status === 410

  if (guestToken && session.data && !over) {
    const { guest } = session.data
    const place = session.data.room?.name ?? session.data.workspace.name

    if (entered && guest.status === 'approved') {
      return <GuestOffice guestToken={guestToken} title={`${place} · ${session.data.organization.name}`} canChat={session.data.permissions.chat} onLeave={() => setEntered(false)} />
    }

    return (
      <div className="space-y-5">
        {guest.status === 'pending' && (
          <>
            <h1 className="text-2xl font-bold text-slate-900">{t('guestEntry.waitingTitle')}</h1>
            <p className="text-sm text-slate-500">{t('guestEntry.waitingBody', { organization: session.data.organization.name })}</p>
            <div className="flex items-center gap-3 text-sm text-slate-600">
              <Spinner className="size-5 text-brand-600" />
              {t('guestEntry.waitingHint')}
            </div>
          </>
        )}
        {guest.status === 'approved' && (
          <>
            <h1 className="text-2xl font-bold text-slate-900">{t('guestEntry.insideTitle', { name: guest.display_name })}</h1>
            <p className="text-sm text-slate-500">{t('guestEntry.insideBody', { place, organization: session.data.organization.name })}</p>
          </>
        )}
        {guest.status === 'denied' && (
          <>
            <h1 className="text-2xl font-bold text-slate-900">{t('guestEntry.deniedTitle')}</h1>
            <p className="text-sm text-slate-500">{t('guestEntry.deniedBody')}</p>
          </>
        )}
        {guest.status !== 'denied' && <DeviceSetup permissions={session.data.permissions} />}
        <div className="flex gap-2">
          {guest.status === 'approved' && (
            <Button className="flex-1" onClick={() => setEntered(true)}>
              {t('guestEntry.enter')}
            </Button>
          )}
          <Button variant="outline" onClick={leave}>
            {t('guestEntry.leave')}
          </Button>
        </div>
      </div>
    )
  }

  if (session.isError) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">{t('guestEntry.endedTitle')}</h1>
        <Alert>{errorMessage(session.error, '')}</Alert>
        <Button variant="outline" onClick={leave}>
          {t('guestEntry.back')}
        </Button>
      </div>
    )
  }

  if (preview.isError || !preview.data) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">{t('invalidTitle')}</h1>
        <Alert>{errorMessage(preview.error, '')}</Alert>
      </div>
    )
  }

  const link = preview.data
  const nameError = validationMessage(join.error, 'display_name')

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900">{t('guestEntry.title', { organization: link.organization.name })}</h1>
      <p className="mt-2 text-sm text-slate-500">{t('guestEntry.subtitle', { place: link.room?.name ?? link.workspace.name })}</p>
      <div className="mt-4 space-y-2">
        <FeatureList permissions={link.permissions} />
        {link.requires_approval && <p className="text-xs text-slate-500">{t('guestEntry.needsApproval')}</p>}
        {link.spots_left !== null && <p className="text-xs text-slate-500">{t('guestEntry.spotsLeft', { count: link.spots_left })}</p>}
      </div>

      <MemberEntry link={link} />

      <form
        noValidate
        className="mt-6 space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (name.trim().length >= 2) join.mutate()
        }}
      >
        <FormField id="display_name" label={t('guestEntry.name')} error={nameError}>
          <Input id="display_name" autoComplete="name" value={name} maxLength={80} invalid={!!nameError} onChange={(event) => setName(event.target.value)} />
        </FormField>
        <p className="text-xs text-slate-500">{t('guestEntry.nameHint')}</p>
        {join.error && !nameError && <Alert>{errorMessage(join.error, '')}</Alert>}
        <Button type="submit" fullWidth loading={join.isPending} disabled={name.trim().length < 2}>
          {t('guestEntry.join')}
        </Button>
      </form>
    </div>
  )
}
