import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { routes } from '@/app/router'
import { useAuthStore } from '@/features/auth/store/authStore'
import i18n from '@/i18n'
import { tokenFixture } from '@/test/fixtures/auth'
import { renderRoutes } from '@/test/render'
import { useSiteTheme } from '../store/themeStore'

describe('Public website', () => {
  afterEach(async () => {
    await act(() => i18n.changeLanguage('en'))
    useSiteTheme.setState({ theme: 'light' })
  })

  it('opens the website at / for guests, with sign in and start free', () => {
    renderRoutes(routes, '/')

    expect(screen.getByRole('heading', { level: 1, name: /The office your team walks into/ })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Sign in' })[0]).toHaveAttribute('href', '/login')
    expect(screen.getAllByRole('link', { name: 'Start free' })[0]).toHaveAttribute('href', '/register')
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
    expect(document.title).toBe('Cirvo')
  })

  it('offers "Open app" to signed-in users instead of sign in', () => {
    useAuthStore.getState().signIn(tokenFixture())
    renderRoutes(routes, '/pricing')

    expect(screen.getByRole('link', { name: 'Open app' })).toHaveAttribute('href', '/app')
    expect(screen.queryByRole('link', { name: 'Sign in' })).not.toBeInTheDocument()
    expect(document.title).toBe('Pricing · Cirvo')
  })

  it('moves between pages from the header', async () => {
    renderRoutes(routes, '/')
    const user = userEvent.setup()

    const nav = () => within(screen.getByRole('navigation', { name: 'Main' }))

    await user.click(nav().getByRole('link', { name: 'Security' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Your data stays yours' })).toBeInTheDocument()

    await user.click(nav().getByRole('link', { name: 'About' }))
    expect(screen.getByRole('heading', { level: 1, name: /Built so remote teams feel/ })).toBeInTheDocument()
  })

  it('switches to Arabic (right to left) and to dark mode', async () => {
    const { container } = renderRoutes(routes, '/features')
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Switch to Arabic' }))
    expect(document.documentElement.dir).toBe('rtl')
    expect(screen.getByRole('heading', { level: 1, name: 'كل ما يحتاجه فريقك للعمل معًا، في مكان واحد' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'الوضع الداكن' }))
    expect(container.querySelector('.site')).toHaveClass('dark')
    expect(screen.getByRole('button', { name: 'الوضع الفاتح' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('lets the values on About be picked one at a time', async () => {
    renderRoutes(routes, '/about')

    await userEvent.setup().click(screen.getByRole('button', { name: /Privacy first/ }))

    expect(screen.getByRole('button', { name: /Privacy first/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Your organization’s data is never visible to another one.')).toBeInTheDocument()
  })
})
