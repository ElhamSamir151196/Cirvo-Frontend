import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { env } from '@/config/env'
import { errorBody } from '@/test/fixtures/auth'
import { renderWithProviders } from '@/test/render'
import { server } from '@/test/server'
import { ContactPage } from './ContactPage'

async function fillForm() {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Name'), 'Mona Adel')
  await user.type(screen.getByLabelText('Organization'), 'Masar Bootcamp')
  await user.type(screen.getByLabelText('Phone number'), '1001234567')
  await user.type(screen.getByLabelText('Email'), 'mona@example.com')
  await user.selectOptions(screen.getByLabelText('Team size'), '16-50')
  await user.type(screen.getByLabelText('Your message'), 'We would like a live demo next week.')
  return user
}

describe('ContactPage', () => {
  it('sends the message and shows the confirmation', async () => {
    let body: Record<string, unknown> = {}
    server.use(
      http.post(`${env.apiUrl}/contact`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({ success: true, message: 'Thanks! We got your message.', data: null }, { status: 201 })
      }),
    )

    renderWithProviders(<ContactPage />)
    const user = await fillForm()
    await user.click(screen.getByRole('button', { name: 'Send message' }))

    expect(await screen.findByText('Message sent')).toBeInTheDocument()
    expect(screen.getByText('Thanks! We got your message.')).toBeInTheDocument()
    expect(body).toEqual({
      name: 'Mona Adel',
      organization: 'Masar Bootcamp',
      country_code: 'EG',
      phone: '1001234567',
      email: 'mona@example.com',
      team_size: '16-50',
      message: 'We would like a live demo next week.',
      website: '',
    })

    await user.click(screen.getByRole('button', { name: 'Send another message' }))
    expect(screen.getByLabelText('Name')).toHaveValue('')
  })

  it('checks the form before sending', async () => {
    let called = false
    server.use(http.post(`${env.apiUrl}/contact`, () => ((called = true), HttpResponse.json({}))))

    renderWithProviders(<ContactPage />)
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Email'), 'not-an-email')
    await user.click(screen.getByRole('button', { name: 'Send message' }))

    expect(await screen.findByText('Enter your name (at least 2 characters).')).toBeInTheDocument()
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument()
    expect(screen.getByText('Choose your team size.')).toBeInTheDocument()
    expect(screen.getByText('Write at least 10 characters.')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
    expect(called).toBe(false)
  })

  it('shows API validation errors on their fields', async () => {
    server.use(
      http.post(`${env.apiUrl}/contact`, () =>
        HttpResponse.json(errorBody('validation_error', 'The given data was invalid.', { phone: ['The phone number is not valid.'] }), { status: 422 }),
      ),
    )

    renderWithProviders(<ContactPage />)
    const user = await fillForm()
    await user.click(screen.getByRole('button', { name: 'Send message' }))

    expect(await screen.findByText('The phone number is not valid.')).toBeInTheDocument()
    expect(screen.getByLabelText('Phone number')).toHaveAttribute('aria-describedby', 'contact-phone-error')
  })

  it('explains when sending fails', async () => {
    server.use(http.post(`${env.apiUrl}/contact`, () => HttpResponse.json(errorBody('too_many_requests', 'Too many attempts. Try again later.'), { status: 429 })))

    renderWithProviders(<ContactPage />)
    const user = await fillForm()
    await user.click(screen.getByRole('button', { name: 'Send message' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts. Try again later.')
  })
})
