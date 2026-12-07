import { useState } from 'react'
import { useLocale, useT } from '@/lib/i18n'
import type { PackageImportRowApi } from './package-import-api'

const FIELDS = ['quantity', 'orientation', 'uprightOnly', 'stackable', 'maxTopLoadKg', 'fragilityLevel',
  'topLoadCapacityKgM2', 'maxLayers', 'minSupportRatio', 'priority', 'mustLoad', 'packingGroup'] as const

/** Only expands local preview data; never fetches packages or applies type defaults. */
export function PackageImportPackingDetails({ row }: { row: PackageImportRowApi }) {
  const t = useT()
  const { locale } = useLocale()
  const [open, setOpen] = useState(false)
  const number = new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits: 4 })
  function valueOf(field: (typeof FIELDS)[number]) {
    const value = row[field]
    if (value === undefined || value === null || value === '') return t('sourcing.server.import.packingUnset')
    if (typeof value === 'boolean') return t(value ? 'common.yes' : 'common.no')
    if (field !== 'orientation' && field !== 'packingGroup' && Number.isFinite(Number(value))) return number.format(Number(value))
    return String(value)
  }
  return (
    <details className="mt-1 max-w-md text-caption" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer text-ink-2">{t('sourcing.server.import.packingDetails')}</summary>
      {open ? <dl className="mt-2 grid grid-cols-1 gap-x-3 gap-y-1 sm:grid-cols-2">
        {FIELDS.map((field) => <div key={field} className="min-w-0">
          <dt className="text-ink-3">{t(`sourcing.server.import.fields.${field}`)}</dt>
          <dd className="wrap-anywhere font-mono text-ink-1">{valueOf(field)}</dd>
        </div>)}
      </dl> : null}
    </details>
  )
}
