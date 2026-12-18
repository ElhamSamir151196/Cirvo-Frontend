import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { env } from '@/config/env'
import { errorBody } from '@/test/fixtures/auth'
import { renderWithProviders } from '@/test/render'
import { server } from '@/test/server'
import { RegisterCompanyPage } from './RegisterCompanyPage'

async function fillForm(overrides: { password?: string; confirm?: string } = {}) {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Company name'), 'Test Academy')
  await user.type(screen.getByLabelText('Your full name'), 'Ali Hassan')
  await user.type(screen.getByLabelText('Phone number'), '1112223334')
  await user.type(screen.getByLabelText('Password'), overrides.password ?? 'secret-pass-1')
  await user.type(screen.getByLabelText('Confirm Password'), overrides.confirm ?? 'secret-pass-1')
  await user.selectOptions(screen.getByLabelText('Number of students'), '21-50')
  await user.click(screen.getByLabelText('I agree to the Terms and Privacy policy'))
  return user
}

describe('RegisterCompanyPage', () => {
  it('sends the request and shows the confirmation', async () => {
    let body: Record<string, unknown> = {}
    server.use(
      http.post(`${env.apiUrl}/auth/register-company`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>
        return HttpResponse.json(
          {
            success: true,
            message: 'Request sent. Once a Cirvo admin approves your company, you can sign in.',
            data: { id: '1', slug: 'test-academy', name: 'Test Academy', status: 'pending', timezone: 'Africa/Cairo', locale: 'en' },
          },
          { status: 201 },
        )
      }),
    )

    renderWithProviders(<RegisterCompanyPage />)
    const user = await fillForm()
    await user.click(screen.getByRole('button', { name: 'Send request' }))

    expect(await screen.findByRole('heading', { name: 'Request sent' })).toBeInTheDocument()
    expect(screen.getByText(/as soon as Test Academy is approved/)).toBeInTheDocument()
    expect(body).toMatchObject({
      company_name: 'Test Academy',
      name: 'Ali Hassan',
      phone: '1112223334',
      country_code: 'EG',
      expected_students: '21-50',
      accept_terms: true,
      password_confirmation: 'secret-pass-1',
    })
  })

  it('checks passwords match and terms are accepted before sending', async () => {
    renderWithProviders(<RegisterCompanyPage />)
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Password'), 'secret-pass-1')
    await user.type(screen.getByLabelText('Confirm Password'), 'different-1')
    await user.click(screen.getByRole('button', { name: 'Send request' }))

    expect(await screen.findByText("Passwords don't match.")).toBeInTheDocument()
    expect(screen.getByText('You need to accept the Terms and Privacy policy.')).toBeInTheDocument()
  })

  it('shows the API error on the phone field when the number is taken', async () => {
    server.use(
      http.post(`${env.apiUrl}/auth/register-company`, () =>
        HttpResponse.json(errorBody('validation_error', 'The given data is invalid.', { phone: ['The phone has already been taken.'] }), {
          status: 422,
        }),
      ),
    )

    renderWithProviders(<RegisterCompanyPage />)
    const user = await fillForm()
    await user.click(screen.getByRole('button', { name: 'Send request' }))

    expect(await screen.findByText('The phone has already been taken.')).toBeInTheDocument()
    expect(screen.getByLabelText('Phone number')).toHaveAttribute('aria-invalid', 'true')
  })
})
