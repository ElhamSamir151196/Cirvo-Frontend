import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ApiError } from '@/lib/api/client'

/**
 * Puts API validation errors (422 `errors`) onto the matching form fields.
 * Returns true when at least one field error was applied (so the caller can skip a generic alert).
 */
export function applyServerErrors<T extends FieldValues>(error: unknown, setError: UseFormSetError<T>, fields: readonly Path<T>[]): boolean {
  if (!(error instanceof ApiError) || error.code !== 'validation_error') return false

  let applied = false
  for (const field of fields) {
    const message = error.errors[field]?.[0]
    if (message) {
      setError(field, { type: 'server', message })
      applied = true
    }
  }
  return applied
}

export const errorMessage = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback)

/** First 422 message of one field (also matches nested keys such as `room_id` for `room_id.0`). */
export function validationMessage(error: unknown, field: string): string | undefined {
  if (!(error instanceof ApiError) || error.code !== 'validation_error') return undefined
  const key = Object.keys(error.errors).find((name) => name === field || name.startsWith(`${field}.`))
  return key ? error.errors[key]?.[0] : undefined
}
