import { z } from 'zod'

/**
 * Client-side validation (fast feedback). The API validates everything again and its errors are
 * mapped back onto the same fields. Messages are i18n keys from the "auth" namespace.
 */

const phone = z
  .string()
  .trim()
  .min(1, 'validation.required')
  .regex(/^[+\d][\d\s-]{6,19}$/, 'validation.phone')

const countryCode = z.string().length(2)

const password = z.string().min(8, 'validation.passwordMin').max(128, 'validation.passwordMax')

export const loginSchema = z.object({
  country_code: countryCode,
  phone,
  password: z.string().min(1, 'validation.required'),
})
export type LoginForm = z.infer<typeof loginSchema>

export const EXPECTED_STUDENTS = ['1-20', '21-50', '51-100', '101-250', '251-500', '500+'] as const

export const registerCompanySchema = z
  .object({
    company_name: z.string().trim().min(2, 'validation.required').max(150),
    name: z.string().trim().min(2, 'validation.required').max(120),
    country_code: countryCode,
    phone,
    password,
    password_confirmation: z.string().min(1, 'validation.required'),
    expected_students: z.enum(EXPECTED_STUDENTS, { message: 'validation.required' }),
    accept_terms: z.boolean().refine((value) => value, 'validation.terms'),
  })
  .refine((data) => data.password === data.password_confirmation, {
    path: ['password_confirmation'],
    message: 'validation.passwordMatch',
    // Check the match even while other fields are still invalid, so all errors show at once.
    when: ({ value }) => {
      const v = value as { password?: unknown; password_confirmation?: unknown }
      return typeof v.password === 'string' && typeof v.password_confirmation === 'string' && v.password_confirmation !== ''
    },
  })
export type RegisterCompanyForm = z.infer<typeof registerCompanySchema>

export const forgotPasswordSchema = z.object({ country_code: countryCode, phone })
export type ForgotPasswordForm = z.infer<typeof forgotPasswordSchema>

export const OTP_LENGTH = 4

export const resetPasswordSchema = z.object({
  code: z.string().regex(new RegExp(`^\\d{${OTP_LENGTH}}$`), 'validation.code'),
  password,
})
export type ResetPasswordForm = z.infer<typeof resetPasswordSchema>

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, 'validation.required'),
    password,
    password_confirmation: z.string().min(1, 'validation.required'),
  })
  .refine((data) => data.password === data.password_confirmation, { path: ['password_confirmation'], message: 'validation.passwordMatch' })
  .refine((data) => data.password !== data.current_password, { path: ['password'], message: 'validation.passwordSame' })
export type ChangePasswordForm = z.infer<typeof changePasswordSchema>

/** "Add member": an account made by an admin. */
export const addMemberSchema = z
  .object({
    name: z.string().trim().min(2, 'validation.required').max(120),
    country_code: countryCode,
    phone,
    password,
    password_confirmation: z.string().min(1, 'validation.required'),
    role: z.enum(['student', 'mentor']),
    team_id: z.string(),
  })
  .refine((data) => data.password === data.password_confirmation, { path: ['password_confirmation'], message: 'validation.passwordMatch' })
export type AddMemberForm = z.infer<typeof addMemberSchema>
