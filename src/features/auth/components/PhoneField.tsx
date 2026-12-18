import type { UseFormRegisterReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { FormField } from '@/components/ui/FormField'
import { Input, inputClasses } from '@/components/ui/Input'
import { cn } from '@/lib/utils/cn'
import { COUNTRIES } from '../constants/countries'

interface PhoneFieldProps {
  id: string
  country: UseFormRegisterReturn
  phone: UseFormRegisterReturn
  error?: string
  placeholder?: string
}

/** Country dial code + number (design: "+20 🇪🇬 | XXX XXX XXXX"). Always left-to-right, even in Arabic. */
export function PhoneField({ id, country, phone, error, placeholder = 'XXX XXX XXXX' }: PhoneFieldProps) {
  const { t } = useTranslation('auth')

  return (
    <FormField id={id} label={t('fields.phone')} error={error}>
      <div dir="ltr" className="flex gap-2">
        <select
          aria-label={t('fields.country')}
          className={cn(inputClasses, 'w-24 shrink-0 border-field-border px-2')}
          {...country}
        >
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.dial} {c.flag}
            </option>
          ))}
        </select>
        <Input
          id={id}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder={placeholder}
          invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          {...phone}
        />
      </div>
    </FormField>
  )
}
