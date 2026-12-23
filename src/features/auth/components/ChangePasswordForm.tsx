import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { ApiError } from '@/lib/api/client'
import { useChangePassword } from '../hooks/useAuth'
import { changePasswordSchema, type ChangePasswordForm as Values } from '../schemas'
import { applyServerErrors, errorMessage } from '../utils/serverErrors'
import { PasswordInput } from './PasswordInput'

const FIELDS = ['current_password', 'password', 'password_confirmation'] as const

/** Current password + the new one twice. Used in "My account" and at the first sign-in. */
export function ChangePasswordForm({ currentLabel, submitLabel, onDone }: { currentLabel?: string; submitLabel: string; onDone: () => void }) {
  const { t } = useTranslation('auth')
  const change = useChangePassword()
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(changePasswordSchema), defaultValues: { current_password: '', password: '', password_confirmation: '' } })

  const labels = { current_password: currentLabel ?? t('fields.currentPassword'), password: t('fields.newPassword'), password_confirmation: t('fields.confirmPassword') }
  const onSubmit = handleSubmit((values) =>
    change.mutate(values, {
      onSuccess: () => {
        reset()
        onDone()
      },
      onError: (error) => applyServerErrors(error, setError, FIELDS),
    }),
  )
  const failed = change.error && !(change.error instanceof ApiError && change.error.code === 'validation_error')

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-4">
      {FIELDS.map((name) => {
        const message = errors[name]?.message
        return (
          <FormField key={name} id={name} label={labels[name]} error={message && t(message, { defaultValue: message })}>
            <PasswordInput
              id={name}
              autoComplete={name === 'current_password' ? 'current-password' : 'new-password'}
              placeholder={name === 'password' ? t('placeholders.newPassword') : undefined}
              invalid={!!message}
              aria-describedby={message ? `${name}-error` : undefined}
              {...register(name)}
            />
          </FormField>
        )
      })}
      {failed && <Alert>{errorMessage(change.error, t('errors.generic'))}</Alert>}
      <Button type="submit" loading={change.isPending}>
        {submitLabel}
      </Button>
    </form>
  )
}
