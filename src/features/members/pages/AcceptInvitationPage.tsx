import { useMutation, useQuery } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Spinner } from '@/components/ui/Spinner'
import { ApiError } from '@/lib/api/client'
import { describeDevice } from '@/features/auth/api/authApi'
import { PasswordInput } from '@/features/auth/components/PasswordInput'
import { useAuthStore } from '@/features/auth/store/authStore'
import { applyServerErrors, errorMessage } from '@/features/auth/utils/serverErrors'
import { useOrganizationStore } from '@/features/organization/store/organizationStore'
import { invitationLinkApi } from '../api/membersApi'

interface AcceptForm {
  name: string
  password: string
  password_confirmation: string
}

/**
 * Page behind the SMS link `/invite/{token}`.
 * New phone → create the account (name + password). Existing account → its password.
 * On success the person is signed in and lands in the new organization.
 */
export function AcceptInvitationPage() {
  const { t } = useTranslation(['members', 'auth'])
  const { token = '' } = useParams()
  const navigate = useNavigate()
  const signIn = useAuthStore((s) => s.signIn)
  const selectOrganization = useOrganizationStore((s) => s.select)

  const preview = useQuery({ queryKey: ['invitation-link', token], queryFn: () => invitationLinkApi.preview(token), retry: false })
  const accept = useMutation({
    mutationFn: (values: AcceptForm) =>
      invitationLinkApi.accept(
        token,
        preview.data?.has_account
          ? { password: values.password, device_name: describeDevice() }
          : { ...values, device_name: describeDevice() },
      ),
  })

  const {
    register,
    handleSubmit,
    setError,
    getValues,
    formState: { errors },
  } = useForm<AcceptForm>({ defaultValues: { name: '', password: '', password_confirmation: '' } })

  if (preview.isPending) {
    return (
      <div className="flex justify-center py-10">
        <Spinner className="size-6 text-brand-600" />
      </div>
    )
  }

  if (preview.isError) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">{t('accept.invalidTitle')}</h1>
        <Alert>{errorMessage(preview.error, '')}</Alert>
        <Link to="/login" className="text-sm font-medium text-brand-600 hover:underline">
          {t('auth:actions.signIn')}
        </Link>
      </div>
    )
  }

  const invitation = preview.data
  const onSubmit = handleSubmit((values) =>
    accept.mutate(values, {
      onSuccess: (response) => {
        signIn(response.data)
        selectOrganization(invitation.organization.slug)
        void navigate('/app', { replace: true })
      },
      onError: (error) => applyServerErrors(error, setError, ['name', 'password']),
    }),
  )
  const serverError = accept.error instanceof ApiError && accept.error.code !== 'validation_error' ? accept.error : null

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900">{t('accept.title', { organization: invitation.organization.name })}</h1>
      <p className="mt-2 text-sm text-slate-500">{t('accept.subtitle', { role: t(`roles.${invitation.role}`) })}</p>
      <p className="mt-1 text-sm font-medium text-slate-700" dir="ltr">
        {invitation.phone}
      </p>
      <p className="mt-4 text-sm text-slate-600">{invitation.has_account ? t('accept.existingAccount') : t('accept.newAccount')}</p>

      <form noValidate onSubmit={onSubmit} className="mt-6 space-y-4">
        {!invitation.has_account && (
          <FormField id="name" label={t('accept.name')} error={errors.name?.message}>
            <Input
              id="name"
              autoComplete="name"
              invalid={!!errors.name}
              {...register('name', { required: t('auth:validation.required'), minLength: { value: 2, message: t('auth:validation.required') } })}
            />
          </FormField>
        )}

        <FormField id="password" label={t('accept.password')} error={errors.password?.message}>
          <PasswordInput
            id="password"
            autoComplete={invitation.has_account ? 'current-password' : 'new-password'}
            invalid={!!errors.password}
            {...register('password', {
              required: t('auth:validation.required'),
              ...(invitation.has_account ? {} : { minLength: { value: 8, message: t('auth:validation.passwordMin') } }),
            })}
          />
        </FormField>

        {!invitation.has_account && (
          <FormField id="password_confirmation" label={t('accept.confirmPassword')} error={errors.password_confirmation?.message}>
            <PasswordInput
              id="password_confirmation"
              autoComplete="new-password"
              invalid={!!errors.password_confirmation}
              {...register('password_confirmation', {
                validate: (value) => value === getValues('password') || t('auth:validation.passwordMatch'),
              })}
            />
          </FormField>
        )}

        {serverError && <Alert>{errorMessage(serverError, '')}</Alert>}

        <Button type="submit" fullWidth loading={accept.isPending}>
          {t('accept.submit')}
        </Button>

        {invitation.has_account && (
          <div className="text-center">
            <Link to="/forgot-password" className="text-xs font-medium text-brand-600 hover:underline">
              {t('accept.forgot')}
            </Link>
          </div>
        )}
      </form>
    </div>
  )
}
