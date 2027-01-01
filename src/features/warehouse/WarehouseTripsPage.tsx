import { PageHero } from '@/components/PageHero'
import { useId } from 'react'
import { EmptyState } from '@/components/EmptyState'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'
import { TripGroupHeading } from './TripGroupHeading'
import { useWarehouseTripsQuery } from './useWarehouseQueries'
import { warehouseGroups, type WarehouseStage, type WarehouseTripRow } from './warehouse-trips'
import { WarehouseTripCard } from './WarehouseTripCard'

/**
 * Màn chính của nhân viên kho (LM-086, D-46). Chuyến chia nhóm theo trạng thái và dòng phụ (FE-6-01): Đang xếp hàng (tiến độ) · Chờ
 * soạn (Đã lập kế hoạch, phương án đã duyệt còn hiệu lực) · Xếp xong — chờ xuất phát · Chờ điều phối tối ưu lại (bản duyệt lỗi thời,
 * không bắt đầu được). Máy tính bảng: thẻ cỡ cảm ứng, nút 56px, chữ ≥ 16px (mục 10). Điều hướng, thông báo và menu tài khoản dùng AppShell chung.
 */
export function WarehouseTripsPage() {
  const t = useT()
  const format = useFormat()
  // Cùng khoá truy vấn với danh sách bên dưới: không thêm lần đọc kho nào
  const query = useWarehouseTripsQuery()
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-app text-body-lg">
      {/* Dải trời với điều khiển đặc (V2.3 đợt 6): kính chưa đo ở thiết bị kho */}
      <PageHero title={t('warehouse.list.title')}
        description={query.data ? t('warehouse.list.summary', { count: query.data.length, date: format.date(new Date()) }) : undefined} />
      <main className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
        <TripList />
      </main>
    </div>
  )
}

/** Trạng thái rỗng nằm trong card trắng, chữ 16px như phần còn lại của màn tablet (mô tả của `EmptyState` mặc định 14px). */
const TOUCH_EMPTY = 'mx-auto w-full max-w-160 [&_span+span]:text-body-lg'

function TripList() {
  const t = useT()
  const query = useWarehouseTripsQuery()
  if (query.isPending) {
    return <div role="status" aria-label={t('warehouse.loading')} className="grid h-full place-items-center"><Spinner /></div>
  }
  if (query.isError) {
    return (
      <Card className={TOUCH_EMPTY}>
        <EmptyState
          mascot="error"
          title={t('warehouse.loadErrorTitle')}
          description={dataErrorMessage(query.error, t)}
          action={<Button variant="secondary" size="touch" onClick={() => void query.refetch()}>{t('warehouse.retry')}</Button>}
        />
      </Card>
    )
  }
  if (query.data.length === 0) {
    return (
      <Card className={TOUCH_EMPTY}>
        <EmptyState mascot="warehouseWaiting" title={t('warehouse.list.emptyTitle')} description={t('warehouse.list.emptyDescription')} />
      </Card>
    )
  }
  // Một nút primary mỗi màn (mục 5): chuyến nên làm trước — đang xếp dở, không thì chuyến chờ soạn sớm nhất
  const primaryId = query.data.find((row) => row.stage === 'loading' || row.stage === 'waiting')?.id
  return (
    <div className="mx-auto flex w-full max-w-(--shell-max) flex-col gap-6">
      {warehouseGroups(query.data).map((group) => <TripGroup key={group.stage} stage={group.stage} rows={group.rows} primaryId={primaryId} />)}
    </div>
  )
}

/** Một nhóm chuyến theo trạng thái: tiêu đề nhóm và danh sách thẻ mang cùng tên. */
function TripGroup({ stage, rows, primaryId }: { stage: WarehouseStage; rows: readonly WarehouseTripRow[]; primaryId: string | undefined }) {
  const t = useT()
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <TripGroupHeading id={id} title={t(`warehouse.list.groups.${stage}`)} count={rows.length} />
      <ul aria-labelledby={id} className="m-0 flex list-none flex-col gap-3 p-0">
        {rows.map((row) => <WarehouseTripCard key={row.id} row={row} primary={row.id === primaryId} />)}
      </ul>
    </section>
  )
}
