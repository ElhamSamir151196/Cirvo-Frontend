import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { env } from '@/config/env'
import { useAuthStore } from '@/features/auth/store/authStore'
import { errorBody } from '@/test/fixtures/auth'
import { adminSession, memberFixture, ok } from '@/test/fixtures/members'
import { renderWithProviders } from '@/test/render'
import { server } from '@/test/server'
import { AddMemberModal } from './AddMemberModal'

describe('AddMemberModal', () => {
  beforeEach(() => {
    useAuthStore.getState().signIn(adminSession())
    server.use(http.get(`${env.apiUrl}/teams`, () => HttpResponse.json(ok([]))))
  })

  it('makes an account and shows what to give the person', async () => {
    let body: Record<string, unknown> = {}
    server.use(
      http.post(`${env.apiUrl}/members`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>
        return body.phone === '01055550101'
          ? HttpResponse.json(errorBody('validation_error', 'Invalid.', { phone: ['This phone already has an account.'] }), { status: 422 })
          : HttpResponse.json(ok(memberFixture()), { status: 201 })
      }),
    )
    renderWithProviders(<AddMemberModal open onClose={() => {}} />)

    await userEvent.type(screen.getByLabelText('Full name'), 'Layla Mansour')
    await userEvent.type(screen.getByLabelText('Phone number'), '01055550101')
    await userEvent.click(screen.getByRole('button', { name: 'Suggest' }))
    const password = (screen.getByLabelText('Password') as HTMLInputElement).value
    expect(password).toMatch(/^[a-z]{4}-[a-z]{4}-\d{4}$/)
    await userEvent.selectOptions(screen.getByLabelText('Role'), 'mentor')
    expect(screen.queryByRole('option', { name: 'Admin' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Add member' }))
    expect(await screen.findByText('This phone already has an account.')).toBeInTheDocument()

    await userEvent.clear(screen.getByLabelText('Phone number'))
    await userEvent.type(screen.getByLabelText('Phone number'), '01031933191')
    await userEvent.click(screen.getByRole('button', { name: 'Add member' }))

    expect(await screen.findByRole('heading', { name: 'Layla Mansour was added' })).toBeInTheDocument()
    expect(body).toEqual({ name: 'Layla Mansour', country_code: 'EG', phone: '01031933191', password, role: 'mentor', team_id: null })
    expect(screen.getByLabelText('Phone number')).toHaveValue('+201031933191')
    expect(screen.getByLabelText('Password')).toHaveValue(password)

    await userEvent.click(screen.getByRole('button', { name: 'Add another' }))
    expect(screen.getByLabelText('Password')).toHaveValue('')
  })
})
