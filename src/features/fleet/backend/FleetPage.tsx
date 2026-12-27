import { Container, Plus, RotateCcw } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router'
import { DataTable } from '@/components/DataTable'
import { EmptyState } from '@/components/EmptyState'
import { FilterBar } from '@/components/FilterBar'
import { PageHero } from '@/components/PageHero'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { useListUrlState } from '@/components/useListUrlState'
import { useCan } from '@/features/auth/useCan'
import { useT } from '@/lib/i18n'
import { createFleetColumns } from './fleet-columns'
import { FleetHeroSummary } from './FleetHeroSummary'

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
 * Máy chủ chưa trả số đếm theo trạng thái nên không có ô số; tổng số xe nằm ở dòng dưới tiêu đề.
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

  // Đang lọc theo loại thì mọi dòng cùng một loại: tên loại lấy từ dòng đầu
  const filteredTypeName = list.filters[TYPE_FILTER] ? vehicles[0]?.vehicleTypeName : undefined

  const statusOptions = VEHICLE_STATUSES.map((status) => ({
    value: VEHICLE_STATUS_SLUGS[status],
    label: t(`fleet.status.${status}`),
  }))

  const isPending = vehiclesQuery.isFetching
  const isError = vehiclesQuery.isError

  function handleRetry() {
    void vehiclesQuery.refetch()
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHero
        title={t('fleet.title')}
        description={
          vehiclesQuery.isSuccess && !isPending
            ? (
              <FleetHeroSummary
                vehicles={vehicles}
                totalElements={vehiclesQuery.data?.totalElements}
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
            {vehicles.length > 0 && canEdit ? (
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
        <section className="relative flex-none overflow-hidden rounded-lg border border-border bg-bg">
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
            <p className="px-4 py-2 text-small text-ink-3">{t('fleet.columns.vehicleType')}: {filteredTypeName}</p>
          ) : null}
          {isPending ? (
            <div className="flex items-center justify-center py-16" role="status" aria-label={t('fleet.loading')}><Spinner /></div>
          ) : isError ? (
            <EmptyState mascot="error" title={t('fleet.error.title')} description={t('fleet.error.description')}
              action={<Button variant="secondary" onClick={handleRetry} loading={vehiclesQuery.isFetching}><RotateCcw strokeWidth={1.5} />{t('fleet.error.retry')}</Button>} />
          ) : vehicles.length === 0 && !list.isFiltering ? (
            <EmptyState mascot="empty" title={t('fleet.empty.title')} description={t('fleet.empty.description')}
              action={canEdit ? <Button variant="primary" asChild><Link to="/doi-xe/moi"><Plus strokeWidth={1.5} />{t('fleet.empty.action')}</Link></Button> : undefined} />
          ) : <DataTable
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
          />}
        </section>
      </div>
    </div>
  )
}
