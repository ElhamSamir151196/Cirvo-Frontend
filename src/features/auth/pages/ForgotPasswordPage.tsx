import { zodResolver } from '@hookform/resolvers/zod'
import { useState, type ReactNode } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { ApiError } from '@/lib/api/client'
import { BackLink } from '../components/BackLink'
import { OtpInput } from '../components/OtpInput'
import { PasswordInput } from '../components/PasswordInput'
import { PhoneField } from '../components/PhoneField'
import { SuccessState } from '../components/SuccessState'
import { DEFAULT_COUNTRY } from '../constants/countries'
import { useCountdown } from '../hooks/useCountdown'
import { useForgotPassword, useResetPassword } from '../hooks/useAuth'
import {
  forgotPasswordSchema,
  OTP_LENGTH,
  resetPasswordSchema,
  type ForgotPasswordForm,
  type ResetPasswordForm,
} from '../schemas'
import { applyServerErrors, errorMessage } from '../utils/serverErrors'

type Step = 'phone' | 'code' | 'done'

/** Designs: "authantication 6" (phone) → 7/8 (code + new password) → 9 (done). */
export function ForgotPasswordPage() {
  const { t } = useTranslation('auth')
  const [step, setStep] = useState<Step>('phone')
  const [target, setTarget] = useState<ForgotPasswordForm | null>(null)
  const countdown = useCountdown()
  const sendCode = useForgotPassword()

  const requestCode = (values: ForgotPasswordForm) =>
    sendCode.mutate(values, {
      onSuccess: ({ resend_in }) => {
        setTarget(values)
        countdown.start(resend_in)
        setStep('code')
      },
    })

  if (step === 'done') {
    return (
      <SuccessState title={t('reset.doneTitle')} body={t('reset.doneBody')}>
        <Link to="/login" className="flex h-10 w-full items-center justify-center rounded-md bg-brand-gradient text-sm font-medium text-white">
          {t('actions.backToSignIn')}
        </Link>
      </SuccessState>
    )
  }

  return step === 'phone' || target === null ? (
    <PhoneStep onSubmit={requestCode} pending={sendCode.isPending} error={sendCode.error} defaultValues={target} />
  ) : (
    <CodeStep
      target={target}
      resendIn={countdown.seconds}
      resending={sendCode.isPending}
      onResend={() => requestCode(target)}
      onChangeNumber={() => setStep('phone')}
      onDone={() => setStep('done')}
    />
  )
}

function Heading({ back }: { back: ReactNode }) {
  const { t } = useTranslation('auth')

  return (
    <>
      {back}
      <h1 className="mt-3 text-2xl font-bold text-slate-900">{t('reset.title')}</h1>
      <p className="mt-2 text-sm text-slate-500">{t('reset.subtitle', { length: OTP_LENGTH })}</p>
    </>
  )
}

function PhoneStep({
  onSubmit,
  pending,
  error,
  defaultValues,
}: {
  onSubmit: (values: ForgotPasswordForm) => void
  pending: boolean
  error: unknown
  defaultValues: ForgotPasswordForm | null
}) {
  const { t } = useTranslation('auth')
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordForm>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: defaultValues ?? { country_code: DEFAULT_COUNTRY, phone: '' },
  })

  return (
    <div>
      <Heading back={<BackLink to="/login">{t('actions.backToSignIn')}</BackLink>} />
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
        <PhoneField
          id="phone"
          country={register('country_code')}
          phone={register('phone')}
          placeholder="111 222 3334"
          error={errors.phone?.message && t(errors.phone.message)}
        />
        {error instanceof ApiError && <Alert>{error.code === 'network_error' ? t('errors.network') : error.message}</Alert>}
        <Button type="submit" fullWidth loading={pending}>
          {t('actions.sendCode')}
        </Button>
      </form>
    </div>
  )
}

function CodeStep({
  target,
  resendIn,
  resending,
  onResend,
  onChangeNumber,
  onDone,
}: {
  target: ForgotPasswordForm
  resendIn: number
  resending: boolean
  onResend: () => void
  onChangeNumber: () => void
  onDone: () => void
}) {
  const { t } = useTranslation('auth')
  const reset = useResetPassword()
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ResetPasswordForm>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { code: '', password: '' },
  })

  const onSubmit = handleSubmit((values) =>
    reset.mutate(
      { ...target, code: values.code, password: values.password, password_confirmation: values.password },
      {
        onSuccess: onDone,
        onError: (error) => applyServerErrors(error, setError, ['code', 'password']),
      },
    ),
  )

  const otpError = reset.error instanceof ApiError && reset.error.code === 'invalid_otp' ? reset.error.message : null
  const otherError =
    reset.isError && !otpError && !(reset.error instanceof ApiError && reset.error.code === 'validation_error')
      ? errorMessage(reset.error, t('errors.generic'))
      : null

  return (
    <div>
      <Heading back={<BackLink onClick={onChangeNumber}>{t('actions.changeNumber')}</BackLink>} />
      <form noValidate onSubmit={onSubmit} className="mt-6 space-y-4">
        <div className="space-y-1.5">
          <Controller
            control={control}
            name="code"
            render={({ field }) => (
              <OtpInput
                label={t('fields.code')}
                length={OTP_LENGTH}
                value={field.value}
                onChange={field.onChange}
                invalid={!!errors.code || !!otpError}
                success={reset.isPending}
              />
            )}
          />
          {(errors.code?.message || otpError) && (
            <p role="alert" className="text-xs text-red-600">
              {otpError ?? t(errors.code!.message!, { length: OTP_LENGTH })}
            </p>
          )}
        </div>

        <FormField id="new-password" label={t('fields.newPassword')} error={errors.password?.message && t(errors.password.message)}>
          <PasswordInput
            id="new-password"
            autoComplete="new-password"
            placeholder={t('placeholders.newPassword')}
            invalid={!!errors.password}
            {...register('password')}
          />
        </FormField>

        {otherError && <Alert>{otherError}</Alert>}

        <Button type="submit" fullWidth loading={reset.isPending}>
          {reset.isPending ? t('actions.verifying') : t('actions.verify')}
        </Button>

        <p className="text-xs text-slate-400" aria-live="polite">
          {resendIn > 0 ? (
            t('reset.resendIn', { seconds: resendIn })
          ) : (
            <>
              {t('reset.didntGet')}{' '}
              <button type="button" disabled={resending} onClick={onResend} className="font-medium text-brand-600 hover:underline">
                {t('actions.resend')}
              </button>
            </>
          )}
        </p>
      </form>
    </div>
  )
}
