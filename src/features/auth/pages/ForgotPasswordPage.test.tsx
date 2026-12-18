import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { env } from '@/config/env'
import { errorBody } from '@/test/fixtures/auth'
import { renderWithProviders } from '@/test/render'
import { server } from '@/test/server'
import { ForgotPasswordPage } from './ForgotPasswordPage'

const codeSent = () =>
  http.post(`${env.apiUrl}/auth/password/forgot`, () =>
    HttpResponse.json({ success: true, message: "If this number is registered, we've sent a code to it.", data: { resend_in: 60 } }),
  )

async function requestCode() {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Phone number'), '1112223334')
  await user.click(screen.getByRole('button', { name: 'Send code' }))
  await screen.findByRole('group', { name: 'Verification code' })
  return user
}

describe('ForgotPasswordPage', () => {
  it('goes phone → code + new password → done', async () => {
    let resetBody: Record<string, unknown> = {}
    server.use(
      codeSent(),
      http.post(`${env.apiUrl}/auth/password/reset`, async ({ request }) => {
        resetBody = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({ success: true, message: 'Password reset.', data: null })
      }),
    )

    renderWithProviders(<ForgotPasswordPage />)
    const user = await requestCode()

    expect(screen.getByText("Didn't get it? Resend in 60s")).toBeInTheDocument()

    await user.type(screen.getByLabelText('Verification code 1'), '1234')
    await user.type(screen.getByLabelText('New password'), 'brand-new-pass')
    await user.click(screen.getByRole('button', { name: 'Verify' }))

    expect(await screen.findByRole('heading', { name: 'Password reset' })).toBeInTheDocument()
    expect(resetBody).toEqual({
      phone: '1112223334',
      country_code: 'EG',
      code: '1234',
      password: 'brand-new-pass',
      password_confirmation: 'brand-new-pass',
    })
  })

  it('fills every box when a code is pasted', async () => {
    server.use(codeSent())
    renderWithProviders(<ForgotPasswordPage />)
    const user = await requestCode()

    await user.click(screen.getByLabelText('Verification code 1'))
    await user.paste('9876')

    expect(['1', '2', '3', '4'].map((i) => (screen.getByLabelText(`Verification code ${i}`) as HTMLInputElement).value)).toEqual([
      '9',
      '8',
      '7',
      '6',
    ])
  })

  it('shows the API message for a wrong or expired code', async () => {
    server.use(
      codeSent(),
      http.post(`${env.apiUrl}/auth/password/reset`, () =>
        HttpResponse.json(errorBody('invalid_otp', 'The code is incorrect or has expired.'), { status: 422 }),
      ),
    )

    renderWithProviders(<ForgotPasswordPage />)
    const user = await requestCode()
    await user.type(screen.getByLabelText('Verification code 1'), '0000')
    await user.type(screen.getByLabelText('New password'), 'brand-new-pass')
    await user.click(screen.getByRole('button', { name: 'Verify' }))

    expect(await screen.findByText('The code is incorrect or has expired.')).toBeInTheDocument()
    expect(screen.getByLabelText('Verification code 1')).toHaveAttribute('aria-invalid', 'true')
  })

  it('requires all digits and a strong enough password', async () => {
    server.use(codeSent())
    renderWithProviders(<ForgotPasswordPage />)
    const user = await requestCode()

    await user.type(screen.getByLabelText('Verification code 1'), '12')
    await user.type(screen.getByLabelText('New password'), 'short')
    await user.click(screen.getByRole('button', { name: 'Verify' }))

    expect(await screen.findByText('Enter the 4-digit code.')).toBeInTheDocument()
    expect(screen.getByText('Use at least 8 characters.')).toBeInTheDocument()
  })

  it('lets the user go back and change the number', async () => {
    server.use(codeSent())
    renderWithProviders(<ForgotPasswordPage />)
    const user = await requestCode()

    await user.click(screen.getByRole('button', { name: /Change number/ }))

    expect(screen.getByLabelText('Phone number')).toHaveValue('1112223334')
  })
})
