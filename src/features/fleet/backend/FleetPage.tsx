import { Container, Plus, RotateCcw, X } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router'
import { DataTable } from '@/components/DataTable'
import { TableScroll } from '@/components/TableScroll'
import { EmptyState } from '@/components/EmptyState'
import { FilterBar } from '@/components/FilterBar'
import { PageHero } from '@/components/PageHero'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { useListUrlState } from '@/components/useListUrlState'
import { useCan } from '@/features/auth/useCan'
import { useVehicleTypeCatalogQuery } from '@/features/vehicle-types/backend/useVehicleTypesQuery'
import { useT } from '@/lib/i18n'
import { TopViewKey } from '../FleetCells'
import { createFleetColumns } from './fleet-columns'
import { FleetHeroSummary } from './FleetHeroSummary'
import { FleetTypesContext } from './FleetTypesContext'

import { useVehiclesQuery } from './useVehiclesQuery'
import {
  statusFromSlug,
  VEHICLE_STATUSES,
  VEHICLE_STATUS_SLUGS,
} from './vehicle-status'

const STATUS_FILTER = 'trang-thai'
const TYPE_FILTER = 'loai-xe'

/**
 * Đội xe — danh sách xe và trạng thái (LM-040, LM-089) đọc server-side qua TanStack Query: một thẻ gồm thanh tìm/lọc và bảng.
 * Máy chủ chưa trả số đếm theo trạng thái nên không có ô số; tổng số xe nằm ở dòng dưới tiêu đề và đứng yên khi đổi trang.
 * Tìm, lọc trạng thái, sắp xếp, phân trang ở máy chủ; trạng thái lọc giữ trên URL (`?q=…&trang-thai=bao-duong`, D-52).
 * Bấm một dòng mở trang cấu hình xe.
 */
export function FleetPage() {
  const t = useT()
  const navigate = useNavigate()
  const canEdit = useCan()('fleet.edit')
  const list = useListUrlState({
    filters: [STATUS_FILTER, TYPE_FILTER],
    defaultSort: {
      id: 'name',
      desc: false,
    },
  })

  const vehiclesQuery = useVehiclesQuery(
    list.pageIndex,
    list.pageSize,
    list.query,
    list.filters[TYPE_FILTER] || undefined,
    { status: statusFromSlug(list.filters[STATUS_FILTER]) ?? undefined,
      sortBy: list.sorting[0]?.id ?? 'name',
      sortDir: list.sorting[0]?.desc ? 'DESC' : 'ASC' },
  )


  const columns = useMemo(
    () => createFleetColumns(t),
    [t],
  )

  const vehicles = useMemo(() => vehiclesQuery.data?.data ?? [], [vehiclesQuery.data])

  // Lòng thùng và tải trọng khai ở loại xe; danh mục đọc lỗi thì chỉ cột đó là "—", bảng vẫn dùng được
  const typesQuery = useVehicleTypeCatalogQuery()
  const types = useMemo(() => new Map((typesQuery.data ?? []).map((type) => [type.id, type])), [typesQuery.data])

  const typeFilter = list.filters[TYPE_FILTER]
  // Chưa có danh mục thì lấy từ dòng đầu: đang lọc theo loại nên mọi dòng cùng một loại (dòng cũ đang chờ trang mới thì không tính)
  const filteredTypeName = typeFilter
    ? types.get(typeFilter)?.name ?? (vehiclesQuery.isPlaceholderData ? undefined : vehicles[0]?.vehicleTypeName)
    : undefined

  const statusOptions = VEHICLE_STATUSES.map((status) => ({
    value: VEHICLE_STATUS_SLUGS[status],
    label: t(`fleet.status.${status}`),
  }))

  // Vòng quay chỉ ở lần đọc đầu; đổi trang hay lọc thì bảng giữ dòng cũ (`isRefreshing`)
  const isPending = vehiclesQuery.isPending
  const isError = vehiclesQuery.isError

  function handleRetry() {
    void vehiclesQuery.refetch()
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHero
        title={t('fleet.title')}
        description={
          vehiclesQuery.isSuccess
            ? (
              <FleetHeroSummary
                count={vehiclesQuery.data.totalElements}
              />
            )
            : t('pageHero.fleet')
        }
        actions={
          <>
            {canEdit ? <Button variant="glass" asChild><Link to="/doi-xe/dieu-chuyen">{t('transfers.title')}</Link></Button> : null}
            {/* Review 1 (LM-104): danh mục loại xe nằm dưới Đội xe, không thêm mục vào thanh điều hướng */}
            <Button variant="glass" asChild>
              <Link to="/doi-xe/loai-xe">
                <Container strokeWidth={1.5} />
                {t('vehicleTypes.title')}
              </Link>
            </Button>
            {canEdit && vehiclesQuery.isSuccess && (vehicles.length > 0 || list.isFiltering) ? (
              <Button variant="primary" asChild>
                <Link to="/doi-xe/moi">
                  <Plus strokeWidth={1.5} />
                  {t('fleet.add')}
                </Link>
              </Button>
            ) : null}
          </>
        }
      />

      <div className="min-h-0 flex-1 overflow-auto px-shell py-6">
        <section className="relative flex-none overflow-hidden rounded-lg border border-border bg-bg shadow-card">
          <FilterBar
            layout="toolbar"
            className="min-h-14 border-b border-border px-4 py-2"
            query={list.query}
            onQueryChange={list.setQuery}
            searchLabel={t('fleet.search')}
            fields={[{ kind: 'select', name: STATUS_FILTER, label: t('fleet.columns.status'), options: statusOptions }]}
            values={list.filters}
            onValueChange={list.setFilter}
            onClear={list.clearAll}
          />
          {filteredTypeName ? (
            <div className="flex flex-wrap items-center gap-x-3 border-b border-line-soft px-4 py-1.5 text-small text-ink-2">
              <span>{t('fleet.columns.vehicleType')}: {filteredTypeName}</span>
              <Button variant="ghost" size="sm" onClick={() => list.setFilter(TYPE_FILTER, '')}>
                <X strokeWidth={1.5} />
                {t('fleet.clearTypeFilter')}
              </Button>
            </div>
          ) : null}
          {isPending ? (
            <div className="flex items-center justify-center py-16" role="status" aria-label={t('fleet.loading')}><Spinner /></div>
          ) : isError ? (
            <EmptyState mascot="error" title={t('fleet.error.title')} description={t('fleet.error.description')}
              action={<Button variant="secondary" onClick={handleRetry} loading={vehiclesQuery.isFetching}><RotateCcw strokeWidth={1.5} />{t('fleet.error.retry')}</Button>} />
          ) : vehicles.length === 0 && !list.isFiltering ? (
            <EmptyState mascot="empty" title={t('fleet.empty.title')} description={t('fleet.empty.description')}
              action={canEdit ? <Button variant="primary" asChild><Link to="/doi-xe/moi"><Plus strokeWidth={1.5} />{t('fleet.empty.action')}</Link></Button> : undefined} />
          ) : <FleetTypesContext value={types}><TableScroll className="[&>table]:min-w-310"><DataTable
            isRefreshing={vehiclesQuery.isPlaceholderData}
            data={vehicles}
            columns={columns}
            getRowId={(row) => row.id}
            density="spacious"
            appearance="paper"
            serverPagination
            serverSorting
            totalRows={vehiclesQuery.data?.totalElements ?? 0}
            sorting={list.sorting}
            onSortingChange={list.setSorting}
            pagination={{
              pageIndex: list.pageIndex,
              pageSize: list.pageSize,
              onPageChange: list.setPage,
              onPageSizeChange: list.setPageSize,
            }}
            isFiltering={list.isFiltering}
            onClearFilters={list.clearAll}
            onRowClick={(vehicle) =>
              void navigate(`/doi-xe/${vehicle.id}`)
            }
          /></TableScroll></FleetTypesContext>}
          {vehicles.length > 0 && types.size > 0 ? (
            <footer className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 border-t border-line-soft bg-surface px-4 py-3 text-small text-ink-3">
              <p>{t('fleet.legend.scale')}</p>
              <TopViewKey />
            </footer>
          ) : null}
        </section>
      </div>
    </div>
  )
}
