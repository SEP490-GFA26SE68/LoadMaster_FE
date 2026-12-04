import { Badge, type BadgeDot, type BadgeTone } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { TOUCH_WRAP_BUTTON } from '@/components/touch-control'
import { isoFromBackendOrNull } from '@/lib/backend-time'
import { useFormat, useT } from '@/lib/i18n'
import type { Transfer, TransferStatus } from './vehicle-transfer-api'

/** Trạng thái điều chuyển theo ngữ pháp chấm V2.3: chờ xuất kho là chờ người kế tiếp (vòng rỗng), đang điều chuyển đang chạy. */
const STATUS_LOOK: Record<TransferStatus, { tone: BadgeTone; dot: BadgeDot }> = {
  REQUESTED: { tone: 'warning', dot: 'ring' },
  IN_TRANSIT: { tone: 'azure', dot: 'halo' },
  COMPLETED: { tone: 'success', dot: 'solid' },
  CANCELLED: { tone: 'danger', dot: 'solid' },
}

export type TransferRowAction = 'departure' | 'arrival' | 'cancel'

/**
 * Một yêu cầu điều chuyển: xe, kho nguồn → kho đích, trạng thái, lý do và các mốc giờ. Máy chủ chỉ trả mã người làm nên dòng không có
 * tên người làm (không in mã thô). `action`: nút xác nhận rời / đến kho (kho) hoặc huỷ yêu cầu (điều phối viên) khi dòng cho phép.
 */
export function TransferRow({ row, action, disabled, onAction }: {
  row: Transfer
  action: TransferRowAction | null
  disabled: boolean
  onAction: (kind: TransferRowAction) => void
}) {
  const t = useT()
  const format = useFormat()
  const look = STATUS_LOOK[row.status]
  const stamps = ([
    ['transfers.requestedAt', row.requested_at],
    ['transfers.departedAt', row.departed_at],
    ['transfers.arrivedAt', row.arrived_at],
    ['transfers.cancelledAt', row.cancelled_at],
  ] as const).flatMap(([key, value]) => {
    const at = isoFromBackendOrNull(value)
    return at ? [t(key, { time: `${format.time(at)} ${format.date(at)}` })] : []
  })
  return (
    <li className="flex min-w-0 flex-col gap-1.5 px-4.5 py-3.5 pointer-coarse:text-body-lg">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="min-w-0 font-semibold break-words text-ink-strong">{row.license_plate} · {row.vehicle_name}</span>
        <Badge tone={look.tone} dot={look.dot}>{t(`transfers.${row.status}`)}</Badge>
      </div>
      <p className="text-body text-ink-1 pointer-coarse:text-body-lg">{t('transfers.route', { source: row.source_name ?? '', destination: row.destination_name ?? '' })}</p>
      {row.reason ? <p className="text-small break-words text-ink-2 pointer-coarse:text-body">{t('transfers.reasonLine', { reason: row.reason })}</p> : null}
      {stamps.length ? <p className="text-caption text-ink-3 tabular-nums pointer-coarse:text-small">{stamps.join(' · ')}</p> : null}
      {action ? (
        <Button variant="secondary" className={`${TOUCH_WRAP_BUTTON} mt-1 self-start`} disabled={disabled} onClick={() => onAction(action)}>
          {t(`transfers.${action}`)}
        </Button>
      ) : null}
    </li>
  )
}
