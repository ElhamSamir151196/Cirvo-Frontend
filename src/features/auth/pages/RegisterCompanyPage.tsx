import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Input, inputClasses } from '@/components/ui/Input'
import { cn } from '@/lib/utils/cn'
import { BackLink } from '../components/BackLink'
import { PasswordInput } from '../components/PasswordInput'
import { PhoneField } from '../components/PhoneField'
import { SuccessState } from '../components/SuccessState'
import { DEFAULT_COUNTRY } from '../constants/countries'
import { useRegisterCompany } from '../hooks/useAuth'
import { EXPECTED_STUDENTS, registerCompanySchema, type RegisterCompanyForm } from '../schemas'
import { applyServerErrors, errorMessage } from '../utils/serverErrors'

const FIELDS = ['company_name', 'name', 'phone', 'password', 'password_confirmation', 'expected_students', 'accept_terms'] as const

/** Design: "authantication 2". */
export function RegisterCompanyPage() {
  const { t } = useTranslation('auth')
  const registerCompany = useRegisterCompany()

  const {
    register,
    handleSubmit,
    setError,
    getValues,
    formState: { errors },
  } = useForm<RegisterCompanyForm>({
    resolver: zodResolver(registerCompanySchema),
    defaultValues: {
      company_name: '',
      name: '',
      country_code: DEFAULT_COUNTRY,
      phone: '',
      password: '',
      password_confirmation: '',
      expected_students: undefined,
      accept_terms: false,
    },
  })

  const onSubmit = handleSubmit((values) =>
    registerCompany.mutate(values, {
      onError: (error) => applyServerErrors(error, setError, FIELDS),
    }),
  )

  const message = (key?: string) => (key ? t(key, { length: 4 }) : undefined)

  if (registerCompany.isSuccess) {
    return (
      <SuccessState title={t('register.sentTitle')} body={registerCompany.data.message ?? ''}>
        <p className="text-xs text-slate-500">
          {t('register.sentBody', { phone: getValues('phone'), company: registerCompany.data.data.name })}
        </p>
        <Link to="/login" className="mt-6 flex h-10 w-full items-center justify-center rounded-md bg-brand-gradient text-sm font-medium text-white">
          {t('actions.backToSignIn')}
        </Link>
      </SuccessState>
    )
  }

  const genericError =
    registerCompany.isError && !(registerCompany.error as { code?: string }).code?.startsWith('validation')
      ? errorMessage(registerCompany.error, t('errors.generic'))
      : null

  return (
    <div>
      <BackLink to="/login">{t('actions.backToSignIn')}</BackLink>
      <h1 className="mt-3 text-2xl font-bold text-slate-900">{t('register.title')}</h1>
      <p className="mt-2 text-sm text-slate-500">{t('register.subtitle')}</p>

      <form noValidate onSubmit={onSubmit} className="mt-6 space-y-4">
        <FormField id="company_name" label={t('fields.companyName')} error={message(errors.company_name?.message)}>
          <Input id="company_name" placeholder={t('placeholders.companyName')} invalid={!!errors.company_name} {...register('company_name')} />
        </FormField>

        <FormField id="name" label={t('fields.fullName')} error={message(errors.name?.message)}>
          <Input id="name" autoComplete="name" placeholder={t('placeholders.fullName')} invalid={!!errors.name} {...register('name')} />
        </FormField>

        <PhoneField id="phone" country={register('country_code')} phone={register('phone')} placeholder="111 222 3334" error={message(errors.phone?.message)} />

        <FormField id="password" label={t('fields.password')} error={message(errors.password?.message)}>
          <PasswordInput id="password" autoComplete="new-password" invalid={!!errors.password} {...register('password')} />
        </FormField>

        <FormField id="password_confirmation" label={t('fields.confirmPassword')} error={message(errors.password_confirmation?.message)}>
          <PasswordInput
            id="password_confirmation"
            autoComplete="new-password"
            invalid={!!errors.password_confirmation}
            {...register('password_confirmation')}
          />
        </FormField>

        <FormField id="expected_students" label={t('fields.students')} error={message(errors.expected_students?.message)}>
          <select
            id="expected_students"
            aria-invalid={!!errors.expected_students || undefined}
            className={cn(inputClasses, errors.expected_students ? 'border-red-500' : 'border-field-border')}
            defaultValue=""
            {...register('expected_students')}
          >
            <option value="" disabled>
              {t('placeholders.students')}
            </option>
            {EXPECTED_STUDENTS.map((range) => (
              <option key={range} value={range}>
                {range.replace('-', '–')}
              </option>
            ))}
          </select>
        </FormField>

        <div className="space-y-1.5">
          <label className="flex items-center gap-2 text-xs text-slate-500">
            <input type="checkbox" className="size-4 accent-brand-purple" {...register('accept_terms')} />
            {t('register.terms')}
          </label>
          {errors.accept_terms && (
            <p role="alert" className="text-xs text-red-600">
              {message(errors.accept_terms.message)}
            </p>
          )}
        </div>

        {genericError && <Alert>{genericError}</Alert>}

        <Button type="submit" fullWidth loading={registerCompany.isPending}>
          {t('actions.sendRequest')}
        </Button>
      </form>
    </div>
  )
}
