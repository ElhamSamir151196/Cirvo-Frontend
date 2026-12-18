import { forwardRef, type SelectHTMLAttributes } from 'react'
import { cn } from '@/lib/utils/cn'

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean
  options: { value: string; label: string }[]
  placeholder?: string
}

const CHEVRON =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2'%3E%3Cpath d='M8 10l4 4 4-4'/%3E%3C/svg%3E\")"

/** Native select styled like the design's dropdowns (keyboard and screen-reader friendly for free). */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { invalid, options, placeholder, className, style, ...props },
  ref,
) {
  return (
    <select
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(
        'h-10 w-full appearance-none rounded-md border bg-white bg-size-[16px] bg-position-[right_0.75rem_center] bg-no-repeat pe-9 ps-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-purple/30 rtl:bg-position-[left_0.75rem_center]',
        invalid ? 'border-red-500' : 'border-field-border focus:border-brand-purple',
        className,
      )}
      style={{ backgroundImage: CHEVRON, ...style }}
      {...props}
    >
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  )
})
