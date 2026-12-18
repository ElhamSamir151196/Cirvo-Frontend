import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'

/** Read-only link with a Copy button. */
export function CopyField({ value, label }: { value: string; label: string }) {
  const { t } = useTranslation('links')
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="flex gap-2">
      <Input aria-label={label} value={value} readOnly dir="ltr" onFocus={(event) => event.target.select()} />
      <Button variant="outline" onClick={() => void copy()}>
        {copied ? t('copied') : t('copy')}
      </Button>
    </div>
  )
}
