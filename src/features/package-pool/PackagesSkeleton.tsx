import { TableSkeleton, type TableSkeletonColumn } from '@/components/TableSkeleton'
import { useT } from '@/lib/i18n'

/** Gần đúng bề rộng cột của bảng kho kiện hai nguồn: mã kiện, kích thước, khối lượng, điểm đến, trạng thái, yêu cầu giao. */
const COLUMNS: readonly TableSkeletonColumn[] = [
  { width: '200px', kind: 'lines' },
  { width: '166px', kind: 'line' },
  { width: '128px', kind: 'number' },
  { width: 'minmax(0, 1fr)', kind: 'lines' },
  { width: '150px', kind: 'chip' },
  { width: '168px', kind: 'line' },
]

/** Bảng kho kiện đang tải; `toolbar` khi màn chưa dựng thanh tìm và lọc. */
export function PackagesSkeleton({ toolbar = false }: { toolbar?: boolean }) {
  const t = useT()
  return <TableSkeleton label={t('sourcing.packages.loading')} columns={COLUMNS} toolbar={toolbar} />
}
