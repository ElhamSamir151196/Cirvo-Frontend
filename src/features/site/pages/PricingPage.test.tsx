import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '@/test/render'
import { seatPrice } from '../plans'
import { PricingPage } from './PricingPage'

describe('PricingPage', () => {
  it('switches the cards to yearly prices (two months free)', async () => {
    renderWithProviders(<PricingPage />)
    const academy = screen.getByRole('article', { name: 'Academy' })
    expect(within(academy).getByText('$8')).toBeInTheDocument()

    await userEvent.setup().click(screen.getByRole('radio', { name: 'Yearly · 2 months free' }))

    expect(within(academy).getByText('$6.67')).toBeInTheDocument()
    expect(within(screen.getByRole('article', { name: 'Institution' })).getByText('$11.67')).toBeInTheDocument()
    expect(within(screen.getByRole('article', { name: 'Starter' })).getByText('$0')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Yearly · 2 months free' })).toBeChecked()
  })

  it('compares plans in a real table', () => {
    renderWithProviders(<PricingPage />)
    const table = screen.getByRole('table')
    const row = within(table).getByRole('row', { name: /Google Drive recordings/ })

    expect(within(row).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['Not listed', 'Included', 'Included'])
    expect(within(table).getByRole('columnheader', { name: /Academy/ })).toBeInTheDocument()
  })

  it('prices yearly billing as ten months over twelve', () => {
    expect(seatPrice(8, false)).toBe('$8')
    expect(seatPrice(8, true)).toBe('$6.67')
    expect(seatPrice(0, true)).toBe('$0')
  })
})
