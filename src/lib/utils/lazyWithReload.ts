import { lazy, type ComponentType } from 'react'

const RELOADED_AT = 'cirvo.reloaded-at'
const RETRY_AFTER_MS = 30_000

/** Reloads the page, unless it was just reloaded for the same reason (no endless loop). */
function reloadOnce(): boolean {
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT) ?? 0) < RETRY_AFTER_MS) return false
    sessionStorage.setItem(RELOADED_AT, String(Date.now()))
  } catch {
    // Without storage we can't tell whether we already tried: show the error page instead.
    return false
  }
  window.location.reload()
  return true
}

/**
 * `React.lazy` for a site that is redeployed while people have it open. A new version removes the old
 * version's files, so a tab opened before it can't load them: reload once to get the new version.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyWithReload<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(() =>
    load().catch((error: unknown) => {
      if (reloadOnce()) return new Promise<never>(() => {}) // Keep the loading state until the reload.
      throw error
    }),
  )
}
