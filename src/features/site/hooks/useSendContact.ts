import { useMutation } from '@tanstack/react-query'
import { contactApi } from '../api/contactApi'
import type { ContactForm } from '../schemas'

export function useSendContact() {
  return useMutation({ mutationFn: (input: ContactForm) => contactApi.send(input) })
}
