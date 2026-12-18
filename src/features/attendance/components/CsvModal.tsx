import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import type { AttendanceRecord } from '../types'
import { toCsv } from '../utils/csv'

/** "CSV ready": the visible rows as CSV text to copy into a spreadsheet. */
export function CsvModal({ records, onClose }: { records: AttendanceRecord[]; onClose: () => void }) {
  const { t } = useTranslation('attendance')
  const [copied, setCopied] = useState(false)
  const csv = toCsv(records)

  const copy = async () => {
    await navigator.clipboard.writeText(csv)
    setCopied(true)
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={t('csv.title')}
      description={t('csv.description')}
      className="max-w-2xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('csv.close')}
          </Button>
          <Button onClick={() => void copy()}>{copied ? t('csv.copied') : t('csv.copy')}</Button>
        </>
      }
    >
      <pre dir="ltr" aria-label={t('csv.content')} className="max-h-80 overflow-auto rounded-lg bg-slate-50 p-4 text-xs leading-relaxed text-slate-700" tabIndex={0}>
        {csv}
      </pre>
    </Modal>
  )
}
