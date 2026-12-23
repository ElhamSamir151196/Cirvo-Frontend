import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { env } from '@/config/env'
import { errorBody, tokenFixture, userFixture } from '@/test/fixtures/auth'
import { ok } from '@/test/fixtures/members'
import { renderRoutes } from '@/test/render'
import { server } from '@/test/server'
import { GuestOnly, RequireAuth } from '../components/Guards'
import { useAuthStore } from '../store/authStore'
import { AccountPage } from './AccountPage'
import { FirstPasswordPage } from './FirstPasswordPage'
import { LoginPage } from './LoginPage'

const routes = [
  { element: <GuestOnly />, children: [{ path: '/login', element: <LoginPage /> }] },
  {
    element: <RequireAuth />,
    children: [
      { path: '/first-password', element: <FirstPasswordPage /> },
      { path: '/app/account', element: <AccountPage /> },
      { path: '/app/office', element: <p>The office</p> },
    ],
  },
]

const fill = async (current: string, next: string, again = next) => {
  await userEvent.type(document.getElementById('current_password')!, current)
  await userEvent.type(document.getElementById('password')!, next)
  await userEvent.type(document.getElementById('password_confirmation')!, again)
}

let sent: unknown[] = []
beforeEach(() => {
  sent = []
  server.use(
    http.put(`${env.apiUrl}/auth/password`, async ({ request }) => {
      const body = (await request.json()) as { current_password: string }
      sent.push(body)
      return body.current_password === 'old-secret'
        ? HttpResponse.json(ok({ revoked: 1 }))
        : HttpResponse.json(errorBody('validation_error', 'Invalid.', { current_password: ['This is not your current password.'] }), { status: 422 })
    }),
  )
})

describe('AccountPage', () => {
  it('changes the password after checking the form', async () => {
    useAuthStore.getState().signIn(tokenFixture())
    renderRoutes(routes, '/app/account')
    const submit = screen.getByRole('button', { name: 'Change password' })

    await fill('wrong-one', 'new-secret-1', 'other-secret')
    await userEvent.click(submit)
    expect(await screen.findByText("Passwords don't match.")).toBeInTheDocument()
    expect(sent).toEqual([])

    await userEvent.clear(document.getElementById('password_confirmation')!)
    await userEvent.type(document.getElementById('password_confirmation')!, 'new-secret-1')
    await userEvent.click(submit)
    expect(await screen.findByText('This is not your current password.')).toBeInTheDocument()

    await userEvent.clear(document.getElementById('current_password')!)
    await userEvent.type(document.getElementById('current_password')!, 'old-secret')
    await userEvent.click(submit)
    expect(await screen.findByText('Your password was changed.')).toBeInTheDocument()
    expect(document.getElementById('password')).toHaveValue('')
  })
})

describe('first sign-in of an account made by an admin', () => {
  it('asks for their own password, then goes where they were going', async () => {
    server.use(http.post(`${env.apiUrl}/auth/login`, () => HttpResponse.json(ok(tokenFixture({ user: userFixture({ must_change_password: true }) })))))
    renderRoutes(routes, '/app/office?room=board-room')
    await userEvent.type(screen.getByLabelText('Phone number'), '01055550101')
    await userEvent.type(screen.getByLabelText('Password'), 'old-secret{Enter}')

    expect(await screen.findByRole('heading', { name: 'Choose your own password' })).toBeInTheDocument()
    expect(screen.queryByText('The office')).not.toBeInTheDocument()

    await fill('old-secret', 'my-own-secret')
    await userEvent.click(screen.getByRole('button', { name: 'Save and continue' }))
    expect(await screen.findByText('The office')).toBeInTheDocument()
  })

  it('lets them keep the password for now, and offers again at the next sign-in', async () => {
    const session = tokenFixture({ user: userFixture({ must_change_password: true }) })
    useAuthStore.getState().signIn(session)
    renderRoutes(routes, '/app/office')
    await userEvent.click(await screen.findByRole('button', { name: 'Not now' }))
    expect(await screen.findByText('The office')).toBeInTheDocument()
    expect(sent).toEqual([])

    act(() => useAuthStore.getState().signIn(session))
    expect(await screen.findByRole('heading', { name: 'Choose your own password' })).toBeInTheDocument()
  })
})
