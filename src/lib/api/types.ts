/**
 * Shapes shared with the Laravel API (see Backend README → "API conventions").
 * Every successful response is wrapped in `ApiResponse`, every error in `ApiErrorBody`.
 */
export interface Pagination {
  current_page: number
  per_page: number
  total: number
  last_page: number
}

export interface ApiResponse<T> {
  success: true
  message: string | null
  data: T
  meta?: { pagination?: Pagination } & Record<string, unknown>
}

export interface ApiErrorBody {
  success: false
  message: string
  code: string
  errors?: Record<string, string[]>
}
