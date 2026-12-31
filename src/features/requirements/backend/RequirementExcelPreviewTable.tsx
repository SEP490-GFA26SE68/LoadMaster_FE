import { useEffect, useState } from 'react'
import { clampPageIndex, PaginationFooter } from '@/components/DataTablePagination'
import { useFormat, useT } from '@/lib/i18n'
import { addressBesideName } from '@/lib/stop-address'
import type { RequirementExcelPreview } from './requirement-writes-api'

const PAGE_SIZES = [10, 20, 50] as const

/** Địa chỉ dưới tên điểm giao; điểm lấy địa chỉ làm tên thì không in hai lần. */
function AddressLine({ name, address }: { name: string; address: string }) {
  const shown = addressBesideName(name, address)
  return shown === null ? null : <span className="text-caption text-ink-2">{shown}</span>
}

export function RequirementExcelPreviewTable({ preview }: { preview: RequirementExcelPreview }) {
  const t = useT()
  const format = useFormat()
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(10)
  const pageIndex = clampPageIndex(page, preview.packages.length, pageSize)
  const rows = preview.packages.slice(pageIndex * pageSize, pageIndex * pageSize + pageSize)

  useEffect(() => {
    setPage(0)
  }, [preview.packages, pageSize])

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">{t('requirements.excel.tableTitle')}</h3>
        <p className="text-small text-ink-2">
          {t('requirements.excel.summary', { packages: preview.expectedPackageCount, stops: preview.destinations.length })}
        </p>
      </div>
      <div className="relative overflow-x-auto rounded-md border border-border">
        <table className="w-full min-w-150 text-left text-small">
          <caption className="sr-only">{t('requirements.excel.tableTitle')}</caption>
          <thead className="bg-table-head text-caption font-semibold text-ink-2">
            <tr>
              <th scope="col" className="px-3 py-2">{t('requirements.excel.columns.code')}</th>
              <th scope="col" className="px-3 py-2">{t('requirements.excel.columns.name')}</th>
              <th scope="col" className="px-3 py-2">{t('requirements.excel.columns.measure')}</th>
              <th scope="col" className="px-3 py-2">{t('requirements.excel.columns.weight')}</th>
              <th scope="col" className="px-3 py-2">{t('requirements.excel.columns.quantity')}</th>
              <th scope="col" className="px-3 py-2">{t('requirements.excel.columns.stop')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={`${row.rowIndex}-${row.customerPackageCode}-${row.address}`} className="border-t border-line-soft align-top">
                <th scope="row" className="px-3 py-2 font-mono font-medium">{row.customerPackageCode}</th>
                <td className="px-3 py-2">{row.packageName ?? '—'}</td>
                <td className="px-3 py-2 font-mono tabular-nums">
                  {format.dimensions(Number(row.lengthCm), Number(row.widthCm), Number(row.heightCm))}
                </td>
                <td className="px-3 py-2 font-mono tabular-nums">{format.weight(Number(row.weightKg))}</td>
                <td className="px-3 py-2 font-mono tabular-nums">{row.quantity}</td>
                <td className="px-3 py-2">
                  <span className="flex flex-col">
                    <span>{row.stopName ?? row.address}</span>
                    <AddressLine name={row.stopName ?? row.address} address={row.address} />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <PaginationFooter
        pageIndex={pageIndex}
        pageSize={pageSize}
        rowCount={preview.packages.length}
        pageSizes={PAGE_SIZES}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        className="h-auto min-h-12 flex-wrap px-0 py-2"
      />
    </div>
  )
}
