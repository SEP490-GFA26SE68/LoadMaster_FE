
import { createColumnHelper } from '@tanstack/react-table'
import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import type {
  BaseTableFeatures,
  ColumnMeta,
} from '@/components/DataTable'
import type { TFunction } from '@/lib/i18n'
import {
  statusRank,
  type VehicleRow,
} from './vehicle-status'
import { CargoSpaceCell } from './CargoSpaceCell'
import { VehicleStatusCell } from './VehicleStatusBadge'

const helper =
  createColumnHelper<BaseTableFeatures, VehicleRow>()

const NoHeader = () => null

/**
 * Bảng danh sách xe lấy từ BE thật.
 *
 * Vehicle chỉ chứa tên xe, biển số, loại xe và công ty; lòng thùng và tải trọng lấy từ loại xe đang gắn (`FleetTypesContext`). Người xem Đội xe luôn thuộc một công ty nên không có cột Công ty;
 * mã số của máy chủ không hiện ra — liên kết ở tên xe đã trỏ tới nó.
 */
export function createFleetColumns(t: TFunction) {
  return helper.columns([
    helper.accessor('name', {
      header: t('fleet.columns.name'),
      enableSorting: true,

      cell: (info) => {
        const vehicle = info.row.original

        return (
          <Link
            to={`/doi-xe/${vehicle.id}`}
            onClick={(event) => event.stopPropagation()}
            className="line-clamp-2 rounded-sm font-semibold text-ink-strong hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {vehicle.name}
          </Link>
        )
      },
    }),

    helper.accessor('licensePlate', {
      header: t('fleet.columns.licensePlate'),
      enableSorting: true,
      meta: {
        width: '160px',
      } satisfies ColumnMeta,

      cell: (info) => (
        <span className="font-mono font-semibold text-ink-strong">
          {info.getValue()}
        </span>
      ),
    }),

    helper.accessor('vehicleTypeName', {
      header: t('fleet.columns.vehicleType'),
      enableSorting: true,
      meta: {
        width: '200px',
      } satisfies ColumnMeta,

      cell: (info) => (
        <div
          className="min-w-0 max-w-full break-words text-body leading-relaxed text-ink-1"
          title={info.getValue()}
        >
          {info.getValue()}
        </div>
      ),
    }),

    helper.display({
      id: 'cargoSpace',
      header: t('fleet.columns.cargoSpace'),
      meta: {
        width: '330px',
      } satisfies ColumnMeta,
      cell: (info) => <CargoSpaceCell typeId={info.row.original.vehicleTypeId} />,
    }),

    helper.accessor(
      (vehicle) => statusRank(vehicle.status),
      {
        id: 'status',
        header: t('fleet.columns.status'),
        enableSorting: true,
        sortDescFirst: false,
        meta: {
          width: '200px',
        } satisfies ColumnMeta,
        cell: (info) => (
          <VehicleStatusCell vehicle={info.row.original} />
        ),
      },
    ),

    helper.display({
      id: 'open',
      header: NoHeader,
      meta: {
        align: 'right',
        width: '48px',
      } satisfies ColumnMeta,

      cell: () => (
        <ChevronRight
          aria-hidden
          className="ml-auto size-4 text-ink-3"
          strokeWidth={1.5}
        />
      ),
    }),
  ])
}
