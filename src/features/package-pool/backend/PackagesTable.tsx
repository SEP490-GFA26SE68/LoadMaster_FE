import { useCallback, useEffect, useId, useMemo, useRef, type KeyboardEvent } from 'react'

import { Banner } from '@/components/Banner'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { DataTable } from '@/components/DataTable'
import { FilterBar, type FilterField } from '@/components/FilterBar'
import type { ListUrlState } from '@/components/useListUrlState'
import { HANDLING_CLASSES } from '@/domain/models'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { createColumnHelper } from '@tanstack/react-table'
import type { BaseTableFeatures } from '@/components/DataTable'
import { useCan } from '@/features/auth/useCan'
import { PackageSelectionBar } from '../PackageSelectionBar'
import { packageColumns, packageOpenButtonId, PackageTableContext, type PackageTableState } from './package-columns'
import { PackageSelectionContext, selectionColumn, type PackageSelectionState } from './package-selection'
import { PackageDetailPanel } from './PackageDetailPanel'
import { CLASS_FILTER, HANDLING_CLASS_SLUGS, STATUS_FILTER, type CargoPackageRow } from './packages-list'

type CargoFilterName = typeof STATUS_FILTER | typeof CLASS_FILTER

type Props = {
  /** Lần đọc đầu: chưa có dòng nào để hiện. */
  pending: boolean
  /** Đang đọc trang khác: dòng trên bảng là của lần đọc trước. */
  isRefreshing: boolean
  error: Error | null
  onRetry: () => void
  rows: readonly CargoPackageRow[]
  list: ListUrlState<CargoFilterName>
  totalElements: number
  tabbed: boolean
  openId: string | null
  onOpenChange: (id: string | null) => void

  selectedIds: ReadonlySet<string>
  onSelectionChange: (ids: Set<string>) => void
}

/**
 * Bảng CargoPackage từ BE.
 * Hỗ trợ phân trang server-side và panel chi tiết kiện.
 *
 * Search, handling class, status and sorting are applied server-side before paging.
 */
const helper = createColumnHelper<BaseTableFeatures, CargoPackageRow>()

export function PackagesTable({
  rows,
  pending,
  isRefreshing,
  error,
  onRetry,
  list,
  totalElements,
  tabbed,
  openId,
  onOpenChange,
  selectedIds,
  onSelectionChange,
}: Props) {
  const t = useT()
  const canPrint = useCan()('labels.print')
  const panelId = useId()

  const open = openId !== null && rows.some((row) => row.id === openId) ? openId : null

  const focusAfterClose = useRef<string | null>(null)

  useEffect(() => {
    if (open !== null || focusAfterClose.current === null) return
    document.getElementById(packageOpenButtonId(focusAfterClose.current))?.focus()
    focusAfterClose.current = null
  }, [open])

  const close = useCallback(
    (id: string) => {
      focusAfterClose.current = id
      onOpenChange(null)
    },
    [onOpenChange],
  )

  const toggleOpen = useCallback(
    (id: string) => {
      if (id === open) close(id)
      else onOpenChange(id)
    },
    [open, close, onOpenChange],
  )

  const panelOpen = open !== null
  const pageIds = rows.map((row) => row.id)
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id))
  const somePageSelected = pageIds.some((id) => selectedIds.has(id))

  const toggle = useCallback(
    (id: string, checked: boolean) => {
      const next = new Set(selectedIds)
      if (checked) next.add(id)
      else next.delete(id)
      onSelectionChange(next)
    },
    [selectedIds, onSelectionChange],
  )

  const togglePage = useCallback(
    (checked: boolean) => {
      const next = new Set(selectedIds)
      for (const row of rows) {
        if (checked) next.add(row.id)
        else next.delete(row.id)
      }
      onSelectionChange(next)
    },
    [rows, selectedIds, onSelectionChange],
  )

  const selection = useMemo<PackageSelectionState>(
    () => ({ selectedIds, allPageSelected, somePageSelected, toggle, togglePage }),
    [selectedIds, allPageSelected, somePageSelected, toggle, togglePage],
  )

  // Cột chỉ dựng lại khi đổi ngôn ngữ hay mở / đóng panel (đổi tập cột); tập đã chọn đi qua context
  const columns = useMemo(() => helper.columns([...(canPrint ? [selectionColumn] : []), ...packageColumns(t, { panelOpen })]), [t, canPrint, panelOpen])
  const data = useMemo(() => [...rows], [rows])

  const state = useMemo<PackageTableState>(() => ({ openId: open, onOpen: toggleOpen, panelId }), [open, toggleOpen, panelId])

  const fields: FilterField<CargoFilterName>[] = [
    {
      kind: 'select',
      name: CLASS_FILTER,
      secondary: panelOpen,
      label: t('sourcing.packages.filters.handlingClass'),
      allLabel: t('sourcing.packages.filters.allClasses'),
      options: HANDLING_CLASSES.map((value) => ({
        value: HANDLING_CLASS_SLUGS[value],
        label: t(`common.handlingClasses.${value}`),
      })),
    },
  ]

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Escape' || event.defaultPrevented || open === null) return
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return
    close(open)
  }

  return (
    <div onKeyDown={handleKeyDown} className={cn('grid flex-none items-start gap-5', panelOpen && 'xl:grid-cols-[minmax(0,1fr)_340px]')}>
      <section className="relative min-w-0 overflow-hidden rounded-lg border border-border bg-bg shadow-card">
        <FilterBar
          layout="toolbar"
          className="min-h-14 border-b border-border px-4 py-2"
          query={list.query}
          onQueryChange={list.setQuery}
          searchLabel={t('sourcing.packages.searchBackend')}
          fields={fields}
          values={list.filters}
          onValueChange={list.setFilter}
          onClear={list.clearAll}
        />

        {canPrint && selectedIds.size > 0 ? <PackageSelectionBar selected={[...selectedIds]} onClear={() => onSelectionChange(new Set())} /> : null}

        <div className="relative overflow-x-auto">
          <div className={panelOpen ? 'min-w-200' : 'min-w-280'}>
            <PackageTableContext value={state}>
              <PackageSelectionContext value={selection}>
                {pending ? (
                  <div role="status" className="flex justify-center py-16">
                    <Spinner />
                  </div>
                ) : error ? (
                  <div className="p-4">
                    <Banner tone="danger" role="alert" action={<Button size="sm" variant="secondary" onClick={onRetry}>{t('sourcing.server.retry')}</Button>}>
                      {dataErrorMessage(error, t)}
                    </Banner>
                  </div>
                ) : (
                  <DataTable
                    data={data}
                    columns={columns}
                    getRowId={(row) => row.id}
                    isRefreshing={isRefreshing}
                    density="roomy"
                    appearance="paper"
                    serverPagination
                    serverSorting
                    totalRows={totalElements}
                    sorting={list.sorting}
                    onSortingChange={list.setSorting}
                    pagination={{
                      pageIndex: list.pageIndex,
                      pageSize: list.pageSize,
                      onPageChange: list.setPage,
                      onPageSizeChange: list.setPageSize,
                    }}
                    isFiltering={list.isFiltering || tabbed}
                    onClearFilters={list.clearAll}
                    isRowSelected={(row) => row.id === open}
                    onRowClick={(row) => toggleOpen(row.id)}
                  />
                )}
              </PackageSelectionContext>
            </PackageTableContext>
          </div>
        </div>
      </section>

      {open !== null ? <PackageDetailPanel id={panelId} packageId={open} onClose={() => close(open)} /> : null}
    </div>
  )
}
