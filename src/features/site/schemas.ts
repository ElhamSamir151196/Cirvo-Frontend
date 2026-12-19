import { z } from 'zod'

/** Contact page form. Messages are i18n keys from the "site" namespace; the API validates again. */
export const TEAM_SIZES = ['1-15', '16-50', '51-200', '200+'] as const

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'contact.errors.name').max(120),
  organization: z.string().trim().max(150),
  country_code: z.string().length(2),
  phone: z
    .string()
    .trim()
    .regex(/^([+\d][\d\s-]{6,19})?$/, 'contact.errors.phone'),
  email: z.string().trim().email('contact.errors.email').max(190),
  team_size: z.enum(TEAM_SIZES, { message: 'contact.errors.teamSize' }),
  message: z.string().trim().min(10, 'contact.errors.message').max(3000),
  // Honeypot: hidden from people, bots fill it and the API drops the message.
  website: z.string(),
})
export type ContactForm = z.infer<typeof contactSchema>
