import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { env } from '@/config/env'
import { errorBody, tokenFixture } from '@/test/fixtures/auth'
import { renderWithProviders } from '@/test/render'
import { server } from '@/test/server'
import { useAuthStore } from '../store/authStore'
import { LoginPage } from './LoginPage'

function renderLogin() {
  return renderWithProviders(
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/app" element={<p>App home</p>} />
    </Routes>,
    { route: '/login' },
  )
}

async function fillAndSubmit(phone = '01001234567', password = 'password') {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Phone number'), phone)
  await user.type(screen.getByLabelText('Password'), password)
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
}

describe('LoginPage', () => {
  it('signs in, stores the session and opens the app', async () => {
    let body: Record<string, unknown> = {}
    server.use(
      http.post(`${env.apiUrl}/auth/login`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({ success: true, message: 'Signed in successfully.', data: tokenFixture() })
      }),
    )

    renderLogin()
    await fillAndSubmit()

    expect(await screen.findByText('App home')).toBeInTheDocument()
    expect(body).toMatchObject({ phone: '01001234567', country_code: 'EG', password: 'password' })
    expect(body.device_name).toEqual(expect.any(String))
    expect(useAuthStore.getState().token).toBe(tokenFixture().token)
    expect(useAuthStore.getState().user?.memberships[0].role).toBe('admin')
  })

  it('validates before calling the API', async () => {
    renderLogin()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findAllByText('This field is required.')).toHaveLength(2)
    expect(screen.getByLabelText('Phone number')).toHaveAttribute('aria-invalid', 'true')
  })

  it('shows the invalid credentials message from the API', async () => {
    server.use(
      http.post(`${env.apiUrl}/auth/login`, () =>
        HttpResponse.json(errorBody('invalid_credentials', 'The phone number or password is incorrect.'), { status: 422 }),
      ),
    )

    renderLogin()
    await fillAndSubmit()

    expect(await screen.findByTestId('login-error')).toHaveTextContent('The phone number or password is incorrect.')
    expect(useAuthStore.getState().token).toBeNull()
  })

  it('shows the "waiting for approval" alert for a pending company', async () => {
    server.use(
      http.post(`${env.apiUrl}/auth/login`, () =>
        HttpResponse.json(
          errorBody('organization_pending', "Bright Academy is still waiting for admin approval. You can sign in as soon as it's approved."),
          { status: 403 },
        ),
      ),
    )

    renderLogin()
    await fillAndSubmit()

    const alert = await screen.findByTestId('login-error')
    expect(alert).toHaveAttribute('data-code', 'organization_pending')
    expect(alert).toHaveTextContent('Bright Academy is still waiting for admin approval')
  })

  it('sends the interface language to the API', async () => {
    let language: string | null = null
    server.use(
      http.post(`${env.apiUrl}/auth/login`, ({ request }) => {
        language = request.headers.get('Accept-Language')
        return HttpResponse.json(errorBody('invalid_credentials', 'x'), { status: 422 })
      }),
    )

    renderLogin()
    await fillAndSubmit()
    await screen.findByTestId('login-error')

    expect(language).toBe('en')
  })
})
