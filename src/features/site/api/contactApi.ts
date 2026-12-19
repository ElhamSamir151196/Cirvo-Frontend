import { apiClient } from '@/lib/api/client'
import type { ApiResponse } from '@/lib/api/types'
import type { ContactForm } from '../schemas'

/** POST /api/v1/contact (public). Returns the envelope: its message is the confirmation to show. */
export const contactApi = {
  send: async (input: ContactForm) => (await apiClient.post<ApiResponse<null>>('/contact', input)).data,
}
