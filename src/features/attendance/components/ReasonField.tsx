import { useTranslation } from 'react-i18next'

/** Required reason of a correction or an edit request (kept in the audit log). */
export function ReasonField({ id, value, onChange, error, label }: { id: string; value: string; onChange: (value: string) => void; error?: string; label?: string }) {
  const { t } = useTranslation('attendance')

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-semibold text-slate-800">
        {label ?? t('adjust.reason')}
      </label>
      <textarea
        id={id}
        rows={3}
        maxLength={500}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-md border border-field-border px-3 py-2 text-sm focus:border-brand-purple focus:outline-none focus:ring-2 focus:ring-brand-purple/30 aria-invalid:border-red-500"
      />
      {error && (
        <p id={`${id}-error`} className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  )
}
