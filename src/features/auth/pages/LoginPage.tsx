import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { ApiError } from '@/lib/api/client'
import { PasswordInput } from '../components/PasswordInput'
import { PhoneField } from '../components/PhoneField'
import { DEFAULT_COUNTRY } from '../constants/countries'
import { useLogin } from '../hooks/useAuth'
import { loginSchema, type LoginForm } from '../schemas'
import { applyServerErrors } from '../utils/serverErrors'

/** Design: "authantication 1" (+ status alerts in 4 and 5). */
export function LoginPage() {
  const { t } = useTranslation('auth')
  const navigate = useNavigate()
  const location = useLocation()
  const login = useLogin()

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { country_code: DEFAULT_COUNTRY, phone: '', password: '' },
  })

  const onSubmit = handleSubmit((values) =>
    login.mutate(values, {
      onSuccess: () => {
        const from = (location.state as { from?: string } | null)?.from
        void navigate(from ?? '/app', { replace: true })
      },
      onError: (error) => applyServerErrors(error, setError, ['phone', 'password']),
    }),
  )

  const serverError = login.error instanceof ApiError && login.error.code !== 'validation_error' ? login.error : null

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900">{t('login.title')}</h1>
      <p className="mt-2 text-sm text-slate-500">{t('login.subtitle')}</p>

      <form noValidate onSubmit={onSubmit} className="mt-6 space-y-4">
        <PhoneField
          id="phone"
          country={register('country_code')}
          phone={register('phone')}
          error={errors.phone?.message && t(errors.phone.message)}
        />

        <FormField id="password" label={t('fields.password')} error={errors.password?.message && t(errors.password.message)}>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            placeholder={t('placeholders.password')}
            invalid={!!errors.password}
            {...register('password')}
          />
        </FormField>

        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-xs font-medium text-brand-600 hover:underline">
            {t('actions.forgot')}
          </Link>
        </div>

        {serverError && (
          <Alert tone={serverError.code === 'organization_pending' ? 'warning' : 'error'}>
            <span data-testid="login-error" data-code={serverError.code}>
              {serverError.code === 'network_error' ? t('errors.network') : serverError.message}
            </span>
          </Alert>
        )}

        <Button type="submit" fullWidth loading={login.isPending}>
          {login.isPending ? t('actions.signingIn') : t('actions.signIn')}
        </Button>
      </form>

      <div className="my-4 flex items-center gap-3 text-xs text-slate-400">
        <span className="h-px flex-1 bg-slate-200" />
        {t('login.or')}
        <span className="h-px flex-1 bg-slate-200" />
      </div>

      <Link
        to="/register"
        className="flex h-10 w-full items-center justify-center rounded-md border border-field-border text-sm text-slate-600 transition hover:bg-white"
      >
        {t('actions.register')}
      </Link>

      <p className="mt-6 text-xs leading-relaxed text-slate-400">{t('login.studentsNote')}</p>
    </div>
  )
}
