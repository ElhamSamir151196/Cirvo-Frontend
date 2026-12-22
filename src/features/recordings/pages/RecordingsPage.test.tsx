import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { env } from '@/config/env'
import { useAuthStore } from '@/features/auth/store/authStore'
import { adminSession, ok } from '@/test/fixtures/members'
import { renderRoutes, renderWithProviders } from '@/test/render'
import { server } from '@/test/server'
import type { DriveState, Recording } from '../types'
import type { UploadView } from '../upload/RecordingUploader'
import { DriveCallbackPage } from './DriveCallbackPage'
import { RecordingsPage } from './RecordingsPage'

// What this computer still has to upload.
const local = vi.hoisted(() => {
  const listeners = new Set<() => void>()
  const store = {
    state: new Map<string, unknown>(),
    retried: [] as (string | undefined)[],
    set(state: Map<string, unknown>) {
      store.state = state
      listeners.forEach((listener) => listener())
    },
    uploader: {
      subscribe: (listener: () => void) => {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
      getState: () => store.state,
      retry: (id?: string) => void store.retried.push(id),
      file: async () => null,
    },
  }
  return store
})
vi.mock('../uploader', () => ({ uploader: local.uploader }))

const row = (overrides: Partial<Recording>): Recording => ({
  id: 'rec-1', title: 'Frontend stand-up', host: { id: 'u2', name: 'Omar Haddad' }, room: null, status: 'uploaded', error: null, attempts: 0, started_at: '2026-12-01T10:00:00Z', duration_seconds: 2880, size_bytes: 612_000_000, uploaded_bytes: 612_000_000, drive_url: 'https://drive.google.com/file/d/1/view', waiting_for_host: false, is_host: false, ...overrides,
})
const connected: DriveState = { available: true, status: 'connected', folder: 'Cirvo Recordings / Masar Bootcamp', folder_name: 'Cirvo Recordings', email: 'ops@masar.test' }
const upload = (overrides: Partial<UploadView>): UploadView => ({ id: 'rec-1', title: '', organization: 'acme', status: 'uploading', uploaded: 0, size: 0, attempt: 0, nextAt: null, error: null, ...overrides })

function api(rows: Recording[], drive: DriveState = connected) {
  const requests: { method: string; body: unknown }[] = []
  let current = drive
  server.use(
    http.get(`${env.apiUrl}/recordings`, () => HttpResponse.json(ok(rows))),
    http.get(`${env.apiUrl}/drive`, () => HttpResponse.json(ok(current))),
    http.patch(`${env.apiUrl}/drive`, async ({ request }) => {
      const body = (await request.json()) as { folder: string }
      requests.push({ method: 'PATCH', body })
      current = { ...current, folder_name: body.folder, folder: `${body.folder} / Masar Bootcamp` }
      return HttpResponse.json(ok(current))
    }),
    http.delete(`${env.apiUrl}/drive`, () => {
      requests.push({ method: 'DELETE', body: null })
      current = { ...current, status: null, folder: null, folder_name: null, email: null }
      return HttpResponse.json(ok(current))
    }),
    http.post(`${env.apiUrl}/drive/callback`, async ({ request }) => {
      requests.push({ method: 'POST', body: await request.json() })
      return HttpResponse.json(ok(current))
    }),
  )
  return requests
}

describe('RecordingsPage', () => {
  beforeEach(() => useAuthStore.getState().signIn(adminSession(['recordings.view', 'recordings.create', 'settings.manage'])))
  afterEach(() => {
    local.set(new Map())
    local.retried = []
  })

  it('shows every recording with where its upload stands', async () => {
    local.set(new Map([['rec-3', upload({ id: 'rec-3', status: 'retrying', uploaded: 200, size: 1000, attempt: 2, nextAt: Date.now() + 30_000 })]]))
    api([
      row({}),
      row({ id: 'rec-2', title: 'Design critique', status: 'uploading', duration_seconds: 4320, size_bytes: 1_100_000_000, uploaded_bytes: 704_000_000, drive_url: null }),
      row({ id: 'rec-3', title: 'Office hours', status: 'uploading', is_host: true, drive_url: null }),
      row({ id: 'rec-4', title: 'Evening Q&A', status: 'failed', error: 'drive_full', drive_url: null }),
      row({ id: 'rec-5', title: 'Mentors meeting', status: 'uploading', waiting_for_host: true, drive_url: null }),
    ])
    renderWithProviders(<RecordingsPage />)

    const rows = await screen.findAllByTestId('recording-row')
    expect(rows[0]).toHaveTextContent('Omar Haddad')
    expect(rows[0]).toHaveTextContent('48 min')
    expect(rows[0]).toHaveTextContent('612 MB')
    expect(within(rows[0]!).getByRole('link', { name: 'Open in Drive' })).toHaveAttribute('href', 'https://drive.google.com/file/d/1/view')
    expect(rows[1]).toHaveTextContent('1h 12m')
    expect(rows[1]).toHaveTextContent('1.1 GB')
    expect(within(rows[1]!).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '64')
    expect(rows[2]).toHaveTextContent('Retrying')
    expect(rows[2]).toHaveTextContent(/Attempt 2 of 5, next in (30|29)s/)
    expect(rows[3]).toHaveTextContent('Drive storage is full. Free up space, then retry.')
    // The file isn't on this computer: only the host can retry.
    expect(within(rows[3]!).queryByRole('button')).not.toBeInTheDocument()
    expect(rows[4]).toHaveTextContent('Uploads when Omar Haddad opens Cirvo')
  })

  it('retries a failed upload that is on this computer', async () => {
    local.set(new Map([['rec-1', upload({ status: 'failed', error: 'network_error', size: 1000 })]]))
    api([row({ status: 'failed', is_host: true, drive_url: null })])
    renderWithProviders(<RecordingsPage />)

    await userEvent.click(await screen.findByRole('button', { name: 'Retry upload' }))
    expect(local.retried).toEqual(['rec-1'])
    expect(screen.getByRole('button', { name: 'Save a copy' })).toBeInTheDocument()

    act(() => local.set(new Map([['rec-1', upload({ uploaded: 500, size: 1000 })]])))
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50')
  })

  it('changes the folder and disconnects Google Drive', async () => {
    const requests = api([])
    renderWithProviders(<RecordingsPage />)

    expect(await screen.findByText(/ops@masar.test → Cirvo Recordings \/ Masar Bootcamp \/ \d{4} \/ \d\d/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Change folder' }))
    const name = screen.getByLabelText('Folder name')
    await userEvent.clear(name)
    await userEvent.type(name, 'Sessions')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText(/→ Sessions \/ Masar Bootcamp/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Disconnect' }))
    const dialog = screen.getByRole('dialog', { name: 'Disconnect Google Drive?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Disconnect' }))
    expect(await screen.findByRole('button', { name: 'Connect Google Drive' })).toBeInTheDocument()
    expect(requests).toEqual([{ method: 'PATCH', body: { folder: 'Sessions' } }, { method: 'DELETE', body: null }])
  })

  it('leaves Google Drive to admins, and says when the server has none', async () => {
    useAuthStore.getState().signIn(adminSession(['recordings.view']))
    api([], { available: true, status: null, folder: null, folder_name: null })
    const { unmount } = renderWithProviders(<RecordingsPage />)
    expect(await screen.findByText(/An admin of your organization can connect it/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Connect Google Drive' })).not.toBeInTheDocument()
    unmount()

    useAuthStore.getState().signIn(adminSession(['recordings.view', 'settings.manage']))
    api([], { available: false, status: null, folder: null, folder_name: null, email: null })
    renderWithProviders(<RecordingsPage />)
    expect(await screen.findByText(/isn't set up on this server yet/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Connect Google Drive' })).not.toBeInTheDocument()
  })

  it('finishes connecting when Google sends the admin back', async () => {
    const requests = api([])
    const routes = [
      { path: '/app/drive/callback', element: <DriveCallbackPage /> },
      { path: '/app/recordings', element: <RecordingsPage /> },
    ]
    const { unmount } = renderRoutes(routes, '/app/drive/callback?code=c-1&state=s-1')
    await waitFor(() => expect(screen.getByText(/Google Drive is connected/)).toBeInTheDocument())
    expect(requests).toEqual([{ method: 'POST', body: { code: 'c-1', state: 's-1' } }])
    // Recordings that were waiting start now.
    await waitFor(() => expect(local.retried).toEqual([undefined]))
    unmount()

    renderRoutes(routes, '/app/drive/callback?error=access_denied')
    expect(await screen.findByText(/access wasn't allowed/)).toBeInTheDocument()
  })
})
