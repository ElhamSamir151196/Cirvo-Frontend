import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react'
import { cn } from '@/lib/utils/cn'

interface OtpInputProps {
  value: string
  onChange: (value: string) => void
  length?: number
  invalid?: boolean
  success?: boolean
  disabled?: boolean
  label: string
}

/**
 * One box per digit (design: 4 boxes). Typing moves forward, Backspace moves back,
 * pasting "1234" fills every box. Boxes stay left-to-right in Arabic too.
 */
export function OtpInput({ value, onChange, length = 4, invalid, success, disabled, label }: OtpInputProps) {
  const refs = useRef<Array<HTMLInputElement | null>>([])
  const digits = Array.from({ length }, (_, i) => value[i] ?? '')

  const focus = (index: number) => refs.current[Math.max(0, Math.min(length - 1, index))]?.focus()

  const setDigit = (index: number, digit: string) => {
    const next = digits.slice()
    next[index] = digit
    onChange(next.join('').slice(0, length))
  }

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace' && !digits[index]) {
      event.preventDefault()
      setDigit(index - 1, '')
      focus(index - 1)
    } else if (event.key === 'ArrowLeft') {
      focus(index - 1)
    } else if (event.key === 'ArrowRight') {
      focus(index + 1)
    }
  }

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, length)
    if (!pasted) return
    event.preventDefault()
    onChange(pasted)
    focus(pasted.length)
  }

  return (
    <div role="group" aria-label={label} dir="ltr" className="flex gap-3">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            refs.current[index] = el
          }}
          value={digit}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          aria-label={`${label} ${index + 1}`}
          aria-invalid={invalid || undefined}
          onChange={(event) => {
            const digit = event.target.value.replace(/\D/g, '').slice(-1)
            setDigit(index, digit)
            if (digit) focus(index + 1)
          }}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onPaste={handlePaste}
          onFocus={(event) => event.target.select()}
          className={cn(
            'size-11 rounded-md border bg-white text-center text-base font-semibold text-slate-900 transition focus:outline-none focus:ring-2',
            success
              ? 'border-emerald-500 text-emerald-700 focus:ring-emerald-200'
              : invalid
                ? 'border-red-500 focus:ring-red-200'
                : digit
                  ? 'border-brand-purple bg-brand-50 focus:ring-brand-purple/30'
                  : 'border-field-border focus:border-brand-purple focus:ring-brand-purple/30',
          )}
        />
      ))}
    </div>
  )
}
