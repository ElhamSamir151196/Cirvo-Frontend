import { forwardRef, useState, type InputHTMLAttributes } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'

interface PasswordInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  invalid?: boolean
}

/** Password input with an eye button that shows / hides it. */
export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(function PasswordInput(props, ref) {
  const { t } = useTranslation('auth')
  const [visible, setVisible] = useState(false)

  const label = visible ? t('actions.hidePassword') : t('actions.showPassword')

  return (
    <div className="relative">
      <Input ref={ref} type={visible ? 'text' : 'password'} className="pe-11" {...props} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute inset-y-0 end-0 flex items-center px-3 text-slate-500 hover:text-slate-800"
        aria-label={label}
        title={label}
      >
        <Icon name={visible ? 'eye-off' : 'eye'} className="size-5" />
      </button>
    </div>
  )
})
