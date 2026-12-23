import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { env } from '@/config/env'
import { useAuthStore } from '@/features/auth/store/authStore'
import { adminSession, memberFixture, countsFixture, ok } from '@/test/fixtures/members'
import { OFFICE_ADMIN_PERMISSIONS, roomFixture, workspaceFixture } from '@/test/fixtures/rooms'
import { renderWithProviders } from '@/test/render'
import { server } from '@/test/server'
import { RoomsPage } from './RoomsPage'

const reception = roomFixture()
const focus = roomFixture({
  id: 'r2',
  name: 'Focus room',
  slug: 'focus-room',
  type: 'focus',
  color: 'red',
  is_private: true,
  members: [{ id: 'u-omar', name: 'Omar Haddad' }],
})

function mockApi() {
  const requests: { method: string; path: string; body: unknown }[] = []
  server.use(
    http.get(`${env.apiUrl}/workspaces`, () => HttpResponse.json(ok([workspaceFixture()]))),
    http.get(`${env.apiUrl}/workspaces/masar-hq/rooms`, () => HttpResponse.json(ok([reception, focus]))),
    http.get(`${env.apiUrl}/members`, () =>
      HttpResponse.json(ok([memberFixture({ user: { id: 'u-omar', name: 'Omar Haddad', phone: '+201', last_login_at: null } }), memberFixture()], { counts: countsFixture() })),
    ),
    http.post(`${env.apiUrl}/workspaces/masar-hq/rooms`, async ({ request }) => {
      requests.push({ method: 'POST', path: 'rooms', body: await request.json() })
      return HttpResponse.json(ok(roomFixture({ id: 'r3', name: 'Studio B', slug: 'studio-b' })), { status: 201 })
    }),
    http.patch(`${env.apiUrl}/workspaces/masar-hq/rooms/:room`, async ({ request, params }) => {
      requests.push({ method: 'PATCH', path: String(params.room), body: await request.json() })
      return HttpResponse.json(ok(focus))
    }),
    http.put(`${env.apiUrl}/workspaces/masar-hq/rooms/:room/:what`, async ({ request, params }) => {
      requests.push({ method: 'PUT', path: `${String(params.room)}/${String(params.what)}`, body: await request.json() })
      return HttpResponse.json(ok(focus))
    }),
  )
  return requests
}

describe('RoomsPage', () => {
  beforeEach(() => useAuthStore.getState().signIn(adminSession(OFFICE_ADMIN_PERMISSIONS)))

  it('shows the rooms of the default workspace with their access badges', async () => {
    mockApi()
    renderWithProviders(<RoomsPage />)

    expect(await screen.findByText('Reception')).toBeInTheDocument()
    expect(screen.getByText('Masar HQ workspace · room access is enforced by the server')).toBeInTheDocument()
    expect(screen.getByText('Public')).toBeInTheDocument()
    expect(screen.getByText('Private, invite only')).toBeInTheDocument()
    expect(screen.getByText('1 member')).toBeInTheDocument()
    // "Go to room" opens the virtual office and walks there.
    expect(screen.getAllByRole('link', { name: 'Go to room' })[0]).toHaveAttribute('href', '/app/office?workspace=masar-hq&room=reception')
  })

  it('creates a room from the New room modal', async () => {
    const requests = mockApi()
    renderWithProviders(<RoomsPage />)

    await userEvent.click(await screen.findByRole('button', { name: 'New room' }))
    await userEvent.type(screen.getByLabelText('Room name'), 'Studio B')
    await userEvent.selectOptions(screen.getByLabelText('Privacy'), 'guests')
    await userEvent.click(screen.getByRole('button', { name: 'Create room' }))

    await waitFor(() => expect(requests).toHaveLength(1))
    expect(requests[0]?.body).toMatchObject({ name: 'Studio B', allow_guests: true, is_private: false, type: 'guest' })
  })

  it.each(['public', 'private'])('makes a new %s room a meeting room', async (privacy) => {
    const requests = mockApi()
    renderWithProviders(<RoomsPage />)

    await userEvent.click(await screen.findByRole('button', { name: 'New room' }))
    await userEvent.type(screen.getByLabelText('Room name'), 'Studio B')
    await userEvent.selectOptions(screen.getByLabelText('Privacy'), privacy)
    await userEvent.click(screen.getByRole('button', { name: 'Create room' }))

    await waitFor(() => expect(requests).toHaveLength(1))
    expect(requests[0]?.body).toMatchObject({ type: 'meeting', is_private: privacy === 'private' })
  })

  it('allows recording only after the room is made a meeting room', async () => {
    const requests = mockApi()
    renderWithProviders(<RoomsPage />)

    const card = (await screen.findByText('Focus room')).closest('article')!
    await userEvent.click(within(card).getByRole('button', { name: 'Access rules' }))
    expect(screen.getByRole('switch', { name: 'Recording allowed' })).toBeDisabled()
    expect(screen.getByText(/Only meeting and guest rooms can be recorded/)).toBeInTheDocument()

    await userEvent.selectOptions(screen.getByLabelText('Room type'), 'meeting')
    await userEvent.click(screen.getByRole('switch', { name: 'Recording allowed' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save rules' }))

    await waitFor(() => expect(requests).toHaveLength(2))
    expect(requests[0]).toMatchObject({ method: 'PATCH', path: 'focus-room', body: { type: 'meeting' } })
    expect(requests[1]).toMatchObject({ path: 'focus-room/rules', body: { features: { recording: true } } })
  })

  it('saves access rules and the private room members', async () => {
    const requests = mockApi()
    renderWithProviders(<RoomsPage />)

    const card = (await screen.findByText('Focus room')).closest('article')!
    await userEvent.click(within(card).getByRole('button', { name: 'Access rules' }))

    await userEvent.click(screen.getByRole('switch', { name: 'Microphone' }))
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Layla Mansour' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save rules' }))

    await waitFor(() => expect(requests).toHaveLength(2))
    expect(requests[0]).toMatchObject({ path: 'focus-room/rules', body: { is_private: true, features: { microphone: false, camera: true } } })
    expect(requests[1]).toMatchObject({ path: 'focus-room/members' })
    expect([...(requests[1]!.body as { user_ids: string[] }).user_ids].sort()).toEqual(['01980000-0000-7000-8000-0000000000u1', 'u-omar'])
  })
})
