import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'
import { StartButton } from './ServerWarehouseTripCard'
import type { ServerWarehouseTrip } from './warehouse-server-api'
import { WarehouseEmpty } from './WarehouseEmpty'

/**
 * Mở thẳng `/kho?chuyen=<mã số>` của chuyến chưa có phiên xếp: danh sách việc của kho nói vì sao (chưa bắt đầu, chờ tối ưu lại, không phải
 * việc của kho) nên không đọc phiên ở máy chủ — lượt đọc đó chắc chắn hỏng. Chuyến chờ xếp thì bắt đầu được ngay tại đây.
 */
export function ServerSessionNotOpen({ tripId, row }: { tripId: string; row: ServerWarehouseTrip | undefined }) {
  const t = useT()
  if (row === undefined) {
    return <WarehouseEmpty tripId={tripId} label="" title={t('serverWarehouse.notOpen.absentTitle')} description={t('serverWarehouse.notOpen.absent')} />
  }
  if (row.stage === 'stale') {
    return (
      <WarehouseEmpty
        tripId={tripId}
        label={row.code}
        title={t('serverWarehouse.groups.stale')}
        description={t(`serverWarehouse.replan.${row.replanReason ?? 'unknown'}`)}
      />
    )
  }
  return (
    <WarehouseEmpty
      tripId={tripId}
      label={row.code}
      title={t('serverWarehouse.notOpen.waitingTitle')}
      description={t('serverWarehouse.notOpen.waiting')}
      action={
        <div className="flex flex-col gap-3">
          <StartButton tripId={tripId} primary />
          <Button asChild variant="secondary" size="touch"><Link to="/kho">{t('warehouse.backToList')}</Link></Button>
        </div>
      }
    />
  )
}
