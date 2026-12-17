import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { env } from '@/config/env'
import { server } from '@/test/server'
import { renderWithProviders } from '@/test/render'
import { ApiStatusCard } from './ApiStatusCard'

describe('ApiStatusCard (component)', () => {
  it('shows "Connected" and the API version when the health check succeeds', async () => {
    server.use(
      http.get(`${env.apiUrl}/health`, () =>
        HttpResponse.json({
          success: true,
          message: null,
          data: { status: 'ok', app: 'Cirvo', version: '1.0.0', locale: 'en', time: '2026-12-18T00:00:00Z' },
        }),
      ),
    )

    renderWithProviders(<ApiStatusCard />)

    expect(await screen.findByText('Connected')).toBeInTheDocument()
    expect(screen.getByText('Version 1.0.0')).toBeInTheDocument()
  })

  it('shows an error when the API cannot be reached', async () => {
    server.use(http.get(`${env.apiUrl}/health`, () => HttpResponse.error()))

    renderWithProviders(<ApiStatusCard />)

    expect(await screen.findByText('Cannot reach the API')).toBeInTheDocument()
  })
})
