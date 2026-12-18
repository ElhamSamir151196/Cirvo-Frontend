import { describe, expect, it } from 'vitest'
import { messageFixture } from '@/test/fixtures/messages'
import { byDay, flatten, upsertMessage, type Thread } from './thread'

const thread = (pages: Thread['pages']): Thread => ({ pages, pageParams: pages.map(() => undefined) })

describe('message threads', () => {
  it('reads pages oldest first and appends new messages to the newest page', () => {
    const cached = thread([
      { messages: [messageFixture({ id: 'm3', seq: 3 })], hasMore: true },
      { messages: [messageFixture({ id: 'm1', seq: 1 }), messageFixture({ id: 'm2', seq: 2 })], hasMore: false },
    ])
    expect(flatten(cached).map((message) => message.seq)).toEqual([1, 2, 3])

    const next = upsertMessage(cached, messageFixture({ id: 'm4', seq: 4 }))
    expect(flatten(next).map((message) => message.seq)).toEqual([1, 2, 3, 4])
    // The same message again (poll + broadcast) is not duplicated.
    expect(flatten(upsertMessage(next, messageFixture({ id: 'm4', seq: 4, body: 'edited' }))).map((message) => message.body).at(-1)).toBe('edited')
  })

  it('replaces the optimistic copy by client id and keeps pending messages last', () => {
    const pending = messageFixture({ id: 'pending-x', seq: 0, client_id: 'x', pending: 'sending' })
    const withPending = upsertMessage(thread([{ messages: [messageFixture()], hasMore: false }]), pending)
    const withOther = upsertMessage(withPending, messageFixture({ id: 'm2', seq: 2 }))
    expect(flatten(withOther).map((message) => message.id)).toEqual(['m1', 'm2', 'pending-x'])

    const sent = upsertMessage(withOther, messageFixture({ id: 'm3', seq: 3, client_id: 'x' }))
    expect(flatten(sent).map((message) => message.id)).toEqual(['m1', 'm2', 'm3'])
    expect(upsertMessage(undefined, pending)).toBeUndefined()
  })

  it('groups messages by local day', () => {
    const groups = byDay(
      [messageFixture({ created_at: '2026-11-30T21:30:00Z' }), messageFixture({ id: 'm2', created_at: '2026-11-30T22:30:00Z' })],
      'Africa/Cairo',
    )
    expect(groups.map((group) => [group.day, group.messages.length])).toEqual([
      ['2026-11-30', 1],
      ['2026-12-01', 1],
    ])
  })
})
