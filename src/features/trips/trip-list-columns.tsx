import { createColumnHelper } from '@tanstack/react-table'
import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import type { BaseTableFeatures, ColumnMeta } from '@/components/DataTable'
import { StatusBadge, TripSubStatusTag } from '@/components/StatusBadge'
import { ProgressBar } from '@/components/ui/ProgressBar'
import type { Formatter } from '@/lib/format'
import type { TFunction } from '@/lib/i18n'
import { initialsOf } from '@/types/user'
import { splitVehicleName, type TripRow } from './trip-list'

const helper = createColumnHelper<BaseTableFeatures, TripRow>()
const mono = 'font-mono text-caption'

/**
 * Cột theo nguồn dữ liệu (`TripsCapabilities`): backend chưa trả tên các điểm giao và phương án xếp hàng. `detailSort`: sắp được theo
 * xe, tài xế, số kiện — `GET /api/trips` chỉ sắp theo ngày, tên, mã, trạng thái nên bản máy chủ không có nút sắp ở ba cột đó.
 */
export type TripColumnOptions = { readonly routeNames: boolean; readonly plans: boolean; readonly detailSort: boolean }

/** `hidden`: cột chỉ để sắp xếp — ngày chạy là dòng nhóm của bảng chứ không phải một cột (V2.3). */
export type TripColumnMeta = ColumnMeta & { hidden?: boolean }

/**
 * Cột danh sách chuyến V2.3 (`ChuyenHang.jpg`): Tuyến (tên chuyến + "N điểm"), mã, xe (tên + biển số), tài xế, kiện, lấp đầy,
 * trạng thái, mũi tên mở. Ngày chạy là cột ẩn để sắp xếp; bảng nhóm dòng theo nó. Cột sắp xếp được khai `enableSorting`. Mã chuyến
 * là liên kết để mở chi tiết bằng bàn phím; bấm cả dòng cũng mở.
 */
export function createTripColumns(t: TFunction, format: Formatter, { routeNames, plans, detailSort }: TripColumnOptions) {
  return helper.columns([
    helper.accessor('scheduledDate', {
      header: t('trips.list.date'),
      enableSorting: true,
      sortDescFirst: true,
      meta: { hidden: true } satisfies TripColumnMeta,
    }),
    helper.accessor('name', {
      header: t('trips.list.route'),
      enableSorting: true,
      cell: (info) => {
        const row = info.row.original
        const stops = t('trips.list.stopsShort', { count: row.stopCount })
        // Tên các điểm không vừa ô ở bề rộng nào nên chỉ ở tooltip (kho mẫu; máy chủ không trả). Chuyến đã chốt thứ tự mà chưa có
        // tuyến là điều khác thường; có tuyến rồi thì không nhắc ở mỗi dòng
        const unrouted = row.status === 'PLANNED' && row.hasActiveRoutePlan === false
        const line = unrouted ? t('trips.list.routeLine', { stops, route: t('trips.list.routeNotOptimized') }) : stops
        return (
          <span className="flex min-w-0 flex-col gap-0.75">
            <span className="truncate font-semibold text-ink-strong" title={info.getValue()}>{info.getValue()}</span>
            <span className="truncate text-fine text-ink-3" title={routeNames ? row.route : undefined}>{line}</span>
          </span>
        )
      },
    }),
    helper.accessor('id', {
      header: t('trips.list.id'),
      enableSorting: true,
      meta: { width: '136px' } satisfies TripColumnMeta,
      cell: (info) => {
        const trip = info.row.original

        return (
          <Link
            to={`/chuyen/${trip.id}`}
            onClick={(event) => event.stopPropagation()}
            className="rounded-sm font-mono text-caption text-ink-2 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {trip.tripCode ?? trip.id}
          </Link>
        )
      },
    }),
    helper.accessor('vehicleName', {
      header: t('trips.list.vehicle'),
      enableSorting: detailSort,
      meta: { width: '13%' } satisfies TripColumnMeta,
      cell: (info) => {
        const { model, plate } = splitVehicleName(info.getValue())
        return (
          <span className="flex min-w-0 flex-col gap-1">
            <span className="truncate font-medium text-ink-1">{model}</span>
            {plate ? <span className="font-mono text-caption leading-none text-ink-3">{plate}</span> : null}
          </span>
        )
      },
    }),
    helper.accessor('driverName', {
      header: t('trips.list.driver'),
      enableSorting: detailSort,
      meta: { width: '15%' } satisfies TripColumnMeta,
      cell: (info) => {
        const name = info.getValue()
        if (name === null) return <span className="text-body text-ink-3">{t('trips.list.unassignedDriver')}</span>
        return (
          <span className="flex min-w-0 items-center gap-2.25">
            {/* Ô vuông bo góc, không tròn (AGENTS mục 5, bảng dữ liệu); tên ngay bên cạnh nên ô ẩn khỏi trình đọc màn hình */}
            <span aria-hidden className="grid size-6.5 flex-none place-items-center rounded-sm bg-cyan-50 text-micro font-semibold text-cyan-800 shadow-[inset_0_0_0_1px_var(--cyan-100)]">
              {initialsOf(name)}
            </span>
            <span className="truncate">{name}</span>
          </span>
        )
      },
    }),
    helper.accessor('packageCount', {
      header: t('trips.list.packages'),
      enableSorting: detailSort,
      meta: { align: 'right', width: '100px' } satisfies TripColumnMeta,
      cell: (info) => <span className="font-mono text-body font-semibold text-ink-strong tabular-nums">{format.integer(info.getValue())}</span>,
    }),
    // Không có phương án thì không có lấp đầy: bỏ cả cột thay vì ghi "Chưa tối ưu" cho mọi chuyến
    ...(plans ? [helper.accessor('volumePercent', {
      header: t('trips.list.volume'),
      enableSorting: true,
      meta: { width: '136px' } satisfies TripColumnMeta,
      cell: (info) => {
        const value = info.getValue()
        if (value === null) return <span className="text-body text-ink-3">{t('trips.list.notOptimized')}</span>
        return (
          <span className="flex items-center gap-2.5">
            <ProgressBar value={value} className="w-16 flex-none" />
            <span className={mono}>{format.percent(value)}</span>
          </span>
        )
      },
    })] : []),
    helper.accessor('status', {
      header: t('trips.list.statusColumn'),
      meta: { width: '184px' } satisfies TripColumnMeta,
      // Dòng phụ (LM-104) nằm dưới chip: tiến độ kho hoặc phương án lỗi thời — hai dòng vừa hàng 56 px
      cell: (info) => (
        <span className="flex flex-col items-start gap-1">
          <StatusBadge status={info.getValue()} />
          <TripSubStatusTag sub={info.row.original.sub} />
          <TripSubStatusTag sub={info.row.original.extraSub} />
        </span>
      ),
    }),
    helper.display({
      id: 'open',
      header: () => null,
      meta: { align: 'right', width: '48px' } satisfies TripColumnMeta,
      cell: () => <ChevronRight aria-hidden className="ml-auto size-4.5 text-n-500" strokeWidth={1.5} />,
    }),
  ])
}
