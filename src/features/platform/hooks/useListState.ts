import { useDeferredValue } from 'react'
import { useSearchParams } from 'react-router'

/** Search, status and page of a platform list, kept in the URL so links and the back button work. */
export function useListState() {
  const [params, setParams] = useSearchParams()
  const search = params.get('search') ?? ''

  /** Changing a filter goes back to page 1. */
  const set = (key: string, value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value) next.set(key, value)
        else next.delete(key)
        if (key !== 'page') next.delete('page')
        return next
      },
      { replace: true },
    )

  return {
    search,
    deferredSearch: useDeferredValue(search.trim()),
    status: params.get('status') ?? '',
    organization: params.get('organization') ?? '',
    page: Math.max(1, Number(params.get('page')) || 1),
    set,
  }
}
