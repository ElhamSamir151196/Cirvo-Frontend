import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import { useOrganizationStore } from '@/features/organization/store/organizationStore'
import { server } from '@/test/server'
import { PrivateLinkPage } from './PrivateLinkPage'

function Office() {
  const { pathname, search } = useLocation()
  return <p>{pathname + search}</p>
}

const open = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/w/abc']}>
        <Routes>
          <Route path="w/:code" element={<PrivateLinkPage />} />
          <Route path="app/office" element={<Office />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )

const answer = (room: object | null) =>
  server.use(
    http.get('*/private-links/abc', () =>
      HttpResponse.json({
        success: true,
        data: { organization: { id: 'o1', name: 'Masar', slug: 'masar' }, workspace: { id: 'w1', name: 'Masar HQ', slug: 'masar-hq' }, room },
      }),
    ),
  )

describe('PrivateLinkPage', () => {
  it("switches to the link's organization and opens the office at its room", async () => {
    answer({ id: 'r1', name: 'Meeting Room', slug: 'meeting-room' })
    open()

    expect(await screen.findByText('/app/office?workspace=masar-hq&room=meeting-room')).toBeInTheDocument()
    expect(useOrganizationStore.getState().slug).toBe('masar')
  })

  it('opens the workspace when the link has no room', async () => {
    answer(null)
    open()

    expect(await screen.findByText('/app/office?workspace=masar-hq')).toBeInTheDocument()
  })

  it('explains when the link does not work', async () => {
    server.use(http.get('*/private-links/abc', () => HttpResponse.json({ success: false, message: 'This link is no longer valid.' }, { status: 410 })))
    open()

    expect(await screen.findByText("This link doesn't work")).toBeInTheDocument()
    expect(screen.getByText('This link is no longer valid.')).toBeInTheDocument()
  })
})
