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

/** Where the bearer token comes from (set by the auth store). */
let tokenResolver: () => string | null = () => null
export const setTokenResolver = (resolver: () => string | null) => {
  tokenResolver = resolver
}

/** Called when the API answers 401 (token expired or revoked from another device). */
let unauthorizedHandler: () => void = () => {}
export const setUnauthorizedHandler = (handler: () => void) => {
  unauthorizedHandler = handler
}

/** Selected organization for tenant endpoints (X-Organization header), set by the organization switcher. */
let organizationResolver: () => string | null = () => null
export const setOrganizationResolver = (resolver: () => string | null) => {
  organizationResolver = resolver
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

  const organization = organizationResolver()
  // A call that names its own organization keeps it (e.g. an upload started before switching).
  if (organization && !config.headers.has('X-Organization')) config.headers.set('X-Organization', organization)

  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorBody>) => {
    if (error.response) {
      if (error.response.status === 401) unauthorizedHandler()
      return Promise.reject(new ApiError(error.response.status, error.response.data ?? {}))
    }
    return Promise.reject(new ApiError(0, { message: error.message, code: 'network_error' }))
  },
)
