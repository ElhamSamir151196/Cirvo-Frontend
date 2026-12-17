import axios, { AxiosError } from 'axios'
import { env } from '@/config/env'
import i18n from '@/i18n'
import type { ApiErrorBody } from './types'

/**
 * Normalised error thrown by every API call, so UI code never has to
 * dig into Axios internals.
 */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly errors: Record<string, string[]>

  constructor(status: number, body: Partial<ApiErrorBody>) {
    super(body.message ?? 'Request failed')
    this.name = 'ApiError'
    this.status = status
    this.code = body.code ?? 'unknown_error'
    this.errors = body.errors ?? {}
  }
}

/** Where the bearer token comes from (set by the auth feature in Phase 1). */
let tokenResolver: () => string | null = () => null
export const setTokenResolver = (resolver: () => string | null) => {
  tokenResolver = resolver
}

export const apiClient = axios.create({
  baseURL: env.apiUrl,
  adapter: 'fetch',
  headers: { Accept: 'application/json' },
  timeout: 20_000,
})

apiClient.interceptors.request.use((config) => {
  // The backend answers in the user's language (SetLocale middleware).
  config.headers.set('Accept-Language', i18n.resolvedLanguage ?? 'en')

  const token = tokenResolver()
  if (token) config.headers.set('Authorization', `Bearer ${token}`)

  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorBody>) => {
    if (error.response) {
      return Promise.reject(new ApiError(error.response.status, error.response.data ?? {}))
    }
    return Promise.reject(new ApiError(0, { message: error.message, code: 'network_error' }))
  },
)
