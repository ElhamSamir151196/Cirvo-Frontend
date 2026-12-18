import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { env } from '@/config/env'
import { useAuthStore } from '@/features/auth/store/authStore'
import { userFixture } from '@/test/fixtures/auth'
import { conversationFixture, messageFixture } from '@/test/fixtures/messages'
import { adminSession, ok } from '@/test/fixtures/members'
import { TEST_NOW } from '@/test/fixtures/schedules'
import { renderWithProviders } from '@/test/render'
import { server } from '@/test/server'
import type { Message } from '../types'
import { MessagesPage } from './MessagesPage'

const me = userFixture()

describe('MessagesPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(TEST_NOW)
  })
  afterEach(() => vi.useRealTimers())

  it('shows channels and direct messages, sends a message and marks the conversation read', async () => {
    useAuthStore.getState().signIn(adminSession(['messages.send']))
    const thread: Message[] = [
      messageFixture(),
      messageFixture({ id: 'm2', seq: 2, body: 'On my way, walking over now', author: { id: 'u-sara', name: 'Sara Nabil' }, created_at: '2026-12-01T07:03:00Z' }),
    ]
    const reads: unknown[] = []
    const sent: { body: string; client_id: string }[] = []
    server.use(
      http.get(`${env.apiUrl}/messages/conversations`, () =>
        HttpResponse.json(
          ok([
            conversationFixture({ last_seq: 2, unread_count: 2 }),
            conversationFixture({ id: 'c-frontend', name: 'Frontend', slug: 'frontend', is_default: false, team: { name: 'Frontend', slug: 'frontend' }, unread_count: 3 }),
            conversationFixture({ id: 'c-dm', kind: 'direct', name: 'Laila Mansour', slug: null, audience: null, is_default: false, other: { id: 'u-laila', name: 'Laila Mansour' }, unread_count: 1 }),
          ]),
        ),
      ),
      http.get(`${env.apiUrl}/messages/conversations/c-general/messages`, () => HttpResponse.json(ok(thread, { has_more: false, last_seq: 2 }))),
      http.post(`${env.apiUrl}/messages/conversations/c-general/read`, async ({ request }) => {
        reads.push(await request.json())
        return HttpResponse.json(ok({ last_read_seq: 2 }))
      }),
      http.post(`${env.apiUrl}/messages/conversations/c-general/messages`, async ({ request }) => {
        const body = (await request.json()) as { body: string; client_id: string }
        sent.push(body)
        const message = messageFixture({ id: 'm3', seq: 3, body: body.body, client_id: body.client_id, author: { id: me.id, name: me.name }, created_at: '2026-12-01T08:00:00Z' })
        thread.push(message)
        return HttpResponse.json(ok(message), { status: 201 })
      }),
    )
    renderWithProviders(<MessagesPage />)

    expect(await screen.findByRole('heading', { name: 'Messages' })).toBeInTheDocument()
    expect(await screen.findByTestId('thread-title')).toHaveTextContent('# general')
    expect(within(screen.getByTestId('channel-list')).getByLabelText('3 unread messages')).toBeInTheDocument()
    expect(within(screen.getByTestId('direct-list')).getByText('Laila Mansour')).toBeInTheDocument()

    expect(await screen.findByText('On my way, walking over now')).toBeInTheDocument()
    expect(screen.getByText('Sara Nabil')).toBeInTheDocument()
    expect(screen.getByText('Today')).toBeInTheDocument()
    await vi.waitFor(() => expect(reads).toEqual([{ seq: 2 }]))

    await userEvent.type(screen.getByLabelText('Write a message'), "Okay, I'll come to you after the session{Enter}")
    expect(await screen.findByText("Okay, I'll come to you after the session")).toBeInTheDocument()
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]!.body).toBe("Okay, I'll come to you after the session")
    expect(sent[0]!.client_id).toBeTruthy()
    expect(screen.getByLabelText('Write a message')).toHaveValue('')
    await vi.waitFor(() => expect(screen.queryByText('Sending…')).not.toBeInTheDocument())
    await vi.waitFor(() => expect(reads).toContainEqual({ seq: 3 }))
  })

  it('keeps a failed message with a retry that reuses its client id', async () => {
    useAuthStore.getState().signIn(adminSession(['messages.send']))
    const clientIds: string[] = []
    server.use(
      http.get(`${env.apiUrl}/messages/conversations`, () => HttpResponse.json(ok([conversationFixture()]))),
      http.get(`${env.apiUrl}/messages/conversations/c-general/messages`, () => HttpResponse.json(ok([], { has_more: false }))),
      http.post(`${env.apiUrl}/messages/conversations/c-general/messages`, async ({ request }) => {
        const body = (await request.json()) as { body: string; client_id: string }
        clientIds.push(body.client_id)
        if (clientIds.length === 1) return HttpResponse.json({ success: false, message: 'Down', code: 'server_error' }, { status: 500 })
        return HttpResponse.json(ok(messageFixture({ id: 'm1', body: body.body, client_id: body.client_id, author: { id: me.id, name: me.name } })), { status: 201 })
      }),
    )
    renderWithProviders(<MessagesPage />)

    expect(await screen.findByText('No messages in #general yet. Say hello!')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Write a message'), 'Hello{Enter}')
    expect(await screen.findByText('Not sent.')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    await vi.waitFor(() => expect(clientIds).toHaveLength(2))
    expect(clientIds[1]).toBe(clientIds[0])
    await vi.waitFor(() => expect(screen.queryByText('Not sent.')).not.toBeInTheDocument())
  })

  it('starts a direct message from the member search', async () => {
    useAuthStore.getState().signIn(adminSession(['messages.send']))
    let started: unknown = null
    const dm = conversationFixture({ id: 'c-omar', kind: 'direct', name: 'Omar Haddad', slug: null, audience: null, is_default: false, other: { id: 'u-omar', name: 'Omar Haddad' } })
    server.use(
      http.get(`${env.apiUrl}/messages/conversations`, () => HttpResponse.json(ok(started ? [conversationFixture(), dm] : [conversationFixture()]))),
      http.get(`${env.apiUrl}/messages/conversations/:id/messages`, () => HttpResponse.json(ok([], { has_more: false }))),
      http.get(`${env.apiUrl}/messages/people`, ({ request }) =>
        HttpResponse.json(ok(new URL(request.url).searchParams.get('search') === 'om' ? [{ id: 'u-omar', name: 'Omar Haddad', role: 'mentor', team: 'Frontend' }] : [])),
      ),
      http.post(`${env.apiUrl}/messages/direct`, async ({ request }) => {
        started = await request.json()
        return HttpResponse.json(ok(dm))
      }),
    )
    renderWithProviders(<MessagesPage />)

    await userEvent.click(await screen.findByRole('button', { name: 'New message' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText('Search members'), 'om')
    await userEvent.click(await within(dialog).findByRole('button', { name: /Omar Haddad/ }))

    expect(started).toEqual({ user_id: 'u-omar' })
    expect(await screen.findByText('This is the start of your conversation with Omar Haddad.')).toBeInTheDocument()
    expect(screen.getByTestId('thread-title')).toHaveTextContent('Omar Haddad')
  })

  it('lets admins create channels and remove messages with a confirmation', async () => {
    useAuthStore.getState().signIn(adminSession(['messages.send', 'messages.manage', 'members.view']))
    let created: unknown = null
    let deleted = false
    const mentors = conversationFixture({ id: 'c-mentors', name: 'Mentors', slug: 'mentors', audience: 'mentors', is_default: false })
    server.use(
      http.get(`${env.apiUrl}/teams`, () => HttpResponse.json(ok([{ id: 't1', name: 'Frontend', slug: 'frontend', members_count: 3 }]))),
      http.get(`${env.apiUrl}/messages/conversations`, () => HttpResponse.json(ok(created ? [conversationFixture(), mentors] : [conversationFixture()]))),
      http.get(`${env.apiUrl}/messages/conversations/c-general/messages`, () =>
        HttpResponse.json(ok([deleted ? messageFixture({ body: null, deleted: true }) : messageFixture()], { has_more: false })),
      ),
      http.get(`${env.apiUrl}/messages/conversations/c-mentors/messages`, () => HttpResponse.json(ok([], { has_more: false }))),
      http.post(`${env.apiUrl}/messages/conversations/:id/read`, () => HttpResponse.json(ok({ last_read_seq: 1 }))),
      http.delete(`${env.apiUrl}/messages/m1`, () => {
        deleted = true
        return HttpResponse.json(ok(messageFixture({ body: null, deleted: true })))
      }),
      http.post(`${env.apiUrl}/messages/channels`, async ({ request }) => {
        created = await request.json()
        return HttpResponse.json(ok(mentors), { status: 201 })
      }),
    )
    renderWithProviders(<MessagesPage />)

    await userEvent.click(await screen.findByRole('button', { name: 'Delete message' }))
    const confirm = await screen.findByRole('dialog')
    expect(within(confirm).getByText('You are removing a message by Omar Haddad. This is recorded in the audit log.')).toBeInTheDocument()
    await userEvent.click(within(confirm).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Message deleted')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'New channel' }))
    const dialog = await screen.findByRole('dialog', { name: 'New channel' })
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Mentors')
    await userEvent.selectOptions(within(dialog).getByLabelText('Who can read it'), 'mentors')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create channel' }))

    await vi.waitFor(() => expect(created).toEqual({ name: 'Mentors', description: null, audience: 'mentors', team: null }))
    expect(await screen.findByTestId('thread-title')).toHaveTextContent('# Mentors')
    expect(await screen.findByText('No messages in #Mentors yet. Say hello!')).toBeInTheDocument()
  })
})
