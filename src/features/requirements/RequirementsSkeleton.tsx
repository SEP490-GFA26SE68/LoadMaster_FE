import { TableSkeleton, type TableSkeletonColumn } from '@/components/TableSkeleton'
import { useT } from '@/lib/i18n'

/** Cùng bề rộng cột với bảng thật (`requirement-columns.tsx`): yêu cầu, điểm đến, hạn giao, ưu tiên, kiện, trạng thái, menu. */
const COLUMNS: readonly TableSkeletonColumn[] = [
  { width: '132px', kind: 'lines' },
  { width: 'minmax(0, 1fr)', kind: 'lines' },
  { width: '152px', kind: 'lines' },
  { width: '120px', kind: 'line' },
  { width: '110px', kind: 'number' },
  { width: '184px', kind: 'chip' },
  { width: '56px', kind: 'none' },
]

/** Bảng yêu cầu giao đang tải; `toolbar` khi màn chưa dựng thanh tìm và lọc. */
export function RequirementsSkeleton({ toolbar = false }: { toolbar?: boolean }) {
  const t = useT()
  return <TableSkeleton label={t('requirements.loading')} columns={COLUMNS} toolbar={toolbar} className="min-w-240" />
}
