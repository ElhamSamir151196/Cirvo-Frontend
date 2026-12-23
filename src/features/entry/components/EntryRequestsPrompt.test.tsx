import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { env } from '@/config/env'
import { useAuthStore } from '@/features/auth/store/authStore'
import { chime } from '@/lib/utils/chime'
import { errorBody } from '@/test/fixtures/auth'
import { adminSession, ok } from '@/test/fixtures/members'
import { renderWithProviders } from '@/test/render'
import { server } from '@/test/server'
import type { WaitingPerson } from '../api/entryApi'
import { EntryRequestsPrompt } from './EntryRequestsPrompt'

vi.mock('@/lib/utils/chime', () => ({ chime: vi.fn() }))

const nour: WaitingPerson = { id: 'e1', kind: 'member', name: 'Nour Khalil', room: 'Board room', link_id: null, asked_at: '2026-12-23T10:00:00Z' }
const nadia: WaitingPerson = { id: 'g1', kind: 'guest', name: 'Nadia', room: 'Booth', link_id: 'l1', asked_at: '2026-12-23T10:01:00Z' }

function api(waiting: WaitingPerson[]) {
  const answers: { path: string; body: unknown }[] = []
  let people = waiting
  const answer = async ({ request }: { request: Request }) => {
    const path = new URL(request.url).pathname.replace(/^.*\/v1/, '')
    answers.push({ path, body: await request.json().catch(() => null) })
    people = people.filter((person) => !path.includes(`/${person.id}/`))
    return HttpResponse.json(ok(null))
  }
  server.use(
    http.get(`${env.apiUrl}/entry-requests`, () => HttpResponse.json(ok(people))),
    http.post(`${env.apiUrl}/entry-requests/:id/:decision`, answer),
    http.post(`${env.apiUrl}/access-links/:link/guests/:id/:decision`, answer),
  )
  return answers
}

describe('EntryRequestsPrompt', () => {
  it('lets members and guests in from wherever the admin is, with one sound', async () => {
    useAuthStore.getState().signIn(adminSession(['rooms.manage', 'access_links.manage']))
    const answers = api([nour, nadia])
    renderWithProviders(<EntryRequestsPrompt />)

    expect(await screen.findByText('wants to enter Board room')).toBeInTheDocument()
    expect(screen.getByText('Guest, wants to enter Booth')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Always allow Nadia' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Always allow Nour Khalil' }))
    await waitFor(() => expect(screen.queryByText('Nour Khalil')).not.toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: 'Deny Nadia' }))
    await waitFor(() => expect(screen.queryByRole('region')).not.toBeInTheDocument())

    expect(answers).toEqual([
      { path: '/entry-requests/e1/approve', body: { always: true } },
      { path: '/access-links/l1/guests/g1/deny', body: null },
    ])
    expect(chime).toHaveBeenCalledTimes(1)
  })

  it('says so when an answer fails', async () => {
    useAuthStore.getState().signIn(adminSession(['rooms.manage']))
    api([nour])
    server.use(http.post(`${env.apiUrl}/entry-requests/:id/approve`, () => HttpResponse.json(errorBody('entry_already_decided', 'Someone answered already.'), { status: 409 })))
    renderWithProviders(<EntryRequestsPrompt />)
    await userEvent.click(await screen.findByRole('button', { name: 'Allow Nour Khalil' }))
    expect(await screen.findByText('Someone answered already.')).toBeInTheDocument()
  })

  it('never asks for the list for someone who may not answer', async () => {
    const calls = vi.fn()
    useAuthStore.getState().signIn(adminSession(['office.enter']))
    server.use(http.get(`${env.apiUrl}/entry-requests`, () => (calls(), HttpResponse.json(ok([nour])))))
    renderWithProviders(<EntryRequestsPrompt />)
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(calls).not.toHaveBeenCalled()
  })
})
