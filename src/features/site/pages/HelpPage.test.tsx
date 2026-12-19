import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '@/test/render'
import { HelpPage } from './HelpPage'

describe('HelpPage', () => {
  it('shows the most read guides and opens one in place', async () => {
    renderWithProviders(<HelpPage />)
    expect(screen.getByRole('heading', { name: 'Most read' })).toBeInTheDocument()

    await userEvent.setup().click(screen.getByText('How is counted lateness calculated?'))
    expect(screen.getByText(/minus the grace period your organization sets/)).toBeVisible()
  })

  it('filters guides by topic with real article counts', async () => {
    renderWithProviders(<HelpPage />)
    const user = userEvent.setup()
    const reports = screen.getByRole('button', { name: /Reports.*3 articles/ })

    await user.click(reports)

    expect(reports).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('heading', { name: 'Articles in Reports' })).toBeInTheDocument()
    expect(screen.getByText('Exporting to CSV')).toBeInTheDocument()
    expect(screen.queryByText('How is counted lateness calculated?')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Show all topics' }))
    expect(screen.getByRole('heading', { name: 'Most read' })).toBeInTheDocument()
  })

  it('searches questions and answers', async () => {
    renderWithProviders(<HelpPage />)
    const user = userEvent.setup()
    const search = screen.getByRole('searchbox', { name: 'Search the help center' })

    await user.type(search, 'seat')
    expect(screen.getByRole('heading', { name: 'Results for “seat”' })).toBeInTheDocument()
    expect(screen.getByText('How seats are counted')).toBeInTheDocument()

    await user.clear(search)
    await user.type(search, 'zzz')
    expect(screen.getByText(/No guide matches “zzz”/)).toBeInTheDocument()
  })
})
