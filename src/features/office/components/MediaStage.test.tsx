import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/render'
import type { MediaSession, MediaState, ParticipantView } from '../media/MediaSession'
import { MediaStage } from './MediaStage'

const track = () => ({ attach: vi.fn(), detach: vi.fn() }) as unknown as NonNullable<ParticipantView['screen']>
const person = (name: string, extra: Partial<ParticipantView>): ParticipantView => ({ identity: name, name, local: false, speaking: false, microphone: true, camera: null, screen: null, audio: [], ...extra })

function show(participants: ParticipantView[]) {
  const media = { status: 'connected', space: { id: 's', kind: 'nearby', room: null }, participants, audioBlocked: false } as unknown as MediaState
  const session = { toggleScreen: vi.fn(async () => undefined) }
  renderWithProviders(<MediaStage media={media} session={session as unknown as MediaSession} players={[]} you="Ali" world={undefined} reactions={[]} />)
  return session
}

describe('MediaStage: shared screen', () => {
  it('never plays your own shared screen back to you, and lets you stop it', async () => {
    const mine = track()
    const session = show([person('Ali', { local: true, screen: mine }), person('Nour', {})])

    expect(screen.getByTestId('sharing-note')).toHaveTextContent('You are sharing your screen')
    expect(screen.queryByTestId('screen-share')).not.toBeInTheDocument()
    expect(mine.attach).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Stop sharing' }))
    expect(session.toggleScreen).toHaveBeenCalledOnce()
  })

  it("shows someone else's screen, also while you share yours", () => {
    const theirs = track()
    show([person('Ali', { local: true, screen: track() }), person('Nour', { screen: theirs })])

    expect(screen.getByTestId('screen-share')).toHaveTextContent('Nour is sharing their screen')
    expect(theirs.attach).toHaveBeenCalledOnce()
    expect(screen.getByTestId('sharing-note')).toBeInTheDocument()
  })
})
