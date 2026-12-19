import { zodResolver } from '@hookform/resolvers/zod'
import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Icon, type IconName } from '@/components/ui/Icon'
import { COUNTRIES, DEFAULT_COUNTRY } from '@/features/auth/constants/countries'
import { applyServerErrors, errorMessage } from '@/features/auth/utils/serverErrors'
import { ApiError } from '@/lib/api/client'
import { cn } from '@/lib/utils/cn'
import { Container, PageHero } from '../components/blocks'
import { usePageTitle } from '../hooks/usePageTitle'
import { useSendContact } from '../hooks/useSendContact'
import { contactSchema, TEAM_SIZES, type ContactForm } from '../schemas'

const FIELDS = ['name', 'organization', 'phone', 'email', 'team_size', 'message'] as const

const EMPTY: ContactForm = {
  name: '',
  organization: '',
  country_code: DEFAULT_COUNTRY,
  phone: '',
  email: '',
  team_size: undefined as unknown as ContactForm['team_size'],
  message: '',
  website: '',
}

const fieldClass = (invalid: boolean) =>
  cn(
    'w-full rounded-md border bg-site-card px-3 text-sm text-site-ink placeholder:text-site-muted focus:outline-none focus:ring-2 focus:ring-brand-purple/30',
    invalid ? 'border-red-500' : 'border-site-line focus:border-brand-purple',
  )

/** Design: Web / "Contact". Sends to POST /api/v1/contact. */
export function ContactPage() {
  const { t } = useTranslation('site')
  usePageTitle('contact')
  const send = useSendContact()

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<ContactForm>({ resolver: zodResolver(contactSchema), defaultValues: EMPTY })

  const onSubmit = handleSubmit((values) =>
    send.mutate(values, {
      onSuccess: () => reset(EMPTY),
      onError: (error) => applyServerErrors(error, setError, FIELDS),
    }),
  )

  const message = (key?: string) => (key ? t(key, { defaultValue: key }) : undefined)
  const genericError = send.isError && !(send.error instanceof ApiError && send.error.code === 'validation_error')

  const info: { icon: IconName; label: string; value: ReactNode }[] = [
    { icon: 'mail', label: t('contact.info.email'), value: <a href="mailto:hello@cirvo.app">hello@cirvo.app</a> },
    { icon: 'phone', label: t('contact.info.phone'), value: <a href="tel:+201000001234" dir="ltr">+20 10 0000 1234</a> },
    { icon: 'clock', label: t('contact.info.hours'), value: t('contact.info.hoursValue') },
    { icon: 'globe', label: t('contact.info.office'), value: t('contact.info.officeValue') },
  ]

  return (
    <PageHero badge={t('contact.badge')} title={t('contact.title')} subtitle={t('contact.subtitle')}>
      <Container className="mt-10 grid max-w-5xl gap-5 px-0 text-start md:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="contact-form-title" className="rounded-2xl border border-site-line bg-site-card p-6 shadow-sm">
          <h2 id="contact-form-title" className="text-lg font-bold text-site-ink">
            {t('contact.form.title')}
          </h2>

          {send.isSuccess ? (
            <div className="py-10 text-center" role="status">
              <span className="mx-auto inline-flex size-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <Icon name="check" className="size-6" strokeWidth={2.5} />
              </span>
              <p className="mt-4 font-semibold text-site-ink">{t('contact.form.sentTitle')}</p>
              <p className="mx-auto mt-2 max-w-sm text-sm text-site-body">{send.data.message}</p>
              <Button variant="outline" className="mt-6 border-site-line text-site-ink" onClick={() => send.reset()}>
                {t('contact.form.sendAnother')}
              </Button>
            </div>
          ) : (
            <form noValidate onSubmit={onSubmit} className="mt-5 space-y-4">
              {genericError && <Alert tone="error">{errorMessage(send.error, t('contact.form.error'))}</Alert>}

              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="contact-name" label={t('contact.form.name')} error={message(errors.name?.message)}>
                  <TextInput id="contact-name" autoComplete="name" invalid={!!errors.name} {...register('name')} />
                </Field>
                <Field id="contact-organization" label={t('contact.form.organization')} error={message(errors.organization?.message)}>
                  <TextInput id="contact-organization" autoComplete="organization" invalid={!!errors.organization} {...register('organization')} />
                </Field>
                <Field id="contact-phone" label={t('contact.form.phone')} error={message(errors.phone?.message)}>
                  <div dir="ltr" className="flex gap-2">
                    <select aria-label={t('contact.form.country')} className={cn(fieldClass(false), 'h-10 w-24 shrink-0 px-2')} {...register('country_code')}>
                      {COUNTRIES.map((country) => (
                        <option key={country.code} value={country.code}>
                          {country.dial} {country.flag}
                        </option>
                      ))}
                    </select>
                    <TextInput id="contact-phone" type="tel" inputMode="tel" autoComplete="tel-national" invalid={!!errors.phone} {...register('phone')} />
                  </div>
                </Field>
                <Field id="contact-email" label={t('contact.form.email')} error={message(errors.email?.message)}>
                  <TextInput id="contact-email" type="email" autoComplete="email" invalid={!!errors.email} {...register('email')} />
                </Field>
              </div>

              <Field id="contact-team" label={t('contact.form.teamSize')} error={message(errors.team_size?.message)}>
                <select
                  id="contact-team"
                  aria-invalid={!!errors.team_size || undefined}
                  aria-describedby={errors.team_size ? 'contact-team-error' : undefined}
                  className={cn(fieldClass(!!errors.team_size), 'h-10')}
                  defaultValue=""
                  {...register('team_size')}
                >
                  <option value="" disabled>
                    {t('contact.form.teamSizePlaceholder')}
                  </option>
                  {TEAM_SIZES.map((size) => (
                    <option key={size} value={size}>
                      {size.replace('-', '–')}
                    </option>
                  ))}
                </select>
              </Field>

              <Field id="contact-message" label={t('contact.form.message')} error={message(errors.message?.message)}>
                <textarea
                  id="contact-message"
                  rows={5}
                  placeholder={t('contact.form.messagePlaceholder')}
                  aria-invalid={!!errors.message || undefined}
                  aria-describedby={errors.message ? 'contact-message-error' : undefined}
                  className={cn(fieldClass(!!errors.message), 'resize-y py-2')}
                  {...register('message')}
                />
              </Field>

              {/* Honeypot: off screen and skipped by keyboard and screen readers. */}
              <div aria-hidden="true" className="absolute -start-[9999px] h-px w-px overflow-hidden">
                <label htmlFor="contact-website">{t('contact.form.website')}</label>
                <input id="contact-website" tabIndex={-1} autoComplete="off" {...register('website')} />
              </div>

              <Button type="submit" fullWidth loading={send.isPending}>
                {t('contact.form.send')}
              </Button>
            </form>
          )}
        </section>

        <ul className="space-y-3">
          {info.map((item) => (
            <li key={item.label} className="flex items-center gap-3 rounded-xl border border-site-line bg-site-card px-4 py-3">
              <span className="inline-flex size-9 items-center justify-center rounded-lg bg-site-soft text-brand-600">
                <Icon name={item.icon} />
              </span>
              <span>
                <span className="block text-[11px] text-site-muted">{item.label}</span>
                <span className="block text-sm font-semibold text-site-ink">{item.value}</span>
              </span>
            </li>
          ))}
        </ul>
      </Container>
    </PageHero>
  )
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-semibold text-site-ink">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  )
}

const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(function TextInput(
  { invalid = false, className, id, ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      id={id}
      aria-invalid={invalid || undefined}
      aria-describedby={invalid ? `${id}-error` : undefined}
      className={cn(fieldClass(invalid), 'h-10', className)}
      {...props}
    />
  )
})
