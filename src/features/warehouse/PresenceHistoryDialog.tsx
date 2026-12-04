import type { UseQueryResult } from '@tanstack/react-query'
import { History } from 'lucide-react'
import { Banner } from '@/components/Banner'
import { TOUCH_CONTROL } from '@/components/touch-control'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/Dialog'
import { Spinner } from '@/components/ui/Spinner'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'
import { isoFromBackendOrNull } from '@/lib/backend-time'
import type { PresenceEvent, PresenceVehicle } from './vehicle-presence-api'

/**
 * Lịch sử xác nhận hiện diện của một xe (đọc khi người dùng bấm "Lịch sử xác nhận", không ghi gì): mỗi lần xe đến / xuất phát, kho
 * nào (tên từ danh sách kho được phân công; mã không có tên thì bỏ) và lúc nào. Máy chủ chỉ trả mã người làm nên không có dòng người làm.
 */
export function PresenceHistoryDialog({
  open,
  vehicle,
  events,
  warehouseNames,
  onClose,
}: {
  open: boolean
  /** Xe đang xem lịch sử, khi còn trong trang danh sách đang hiện (mô tả của hộp). */
  vehicle: PresenceVehicle | undefined
  events: UseQueryResult<PresenceEvent[]>
  warehouseNames: ReadonlyMap<number, string>
  onClose: () => void
}) {
  const t = useT()
  const format = useFormat()
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose() }}>
      <DialogContent className="w-140" sheet>
        <DialogHeader
          icon={History}
          title={t('warehouse.presence.historyTitle')}
          description={vehicle ? `${vehicle.license_plate} · ${vehicle.name}` : undefined}
          className="pb-5"
        />
        <div className="max-h-[50dvh] overflow-y-auto px-7 pb-5">
          {events.isPending ? (
            <div className="flex justify-center py-8"><Spinner label={t('warehouse.presence.loading')} /></div>
          ) : events.isError ? (
            <Banner tone="danger" role="alert">{dataErrorMessage(events.error, t)}</Banner>
          ) : events.data.length === 0 ? (
            <p className="py-4 text-body text-ink-3 pointer-coarse:text-body-lg">{t('warehouse.presence.historyEmpty')}</p>
          ) : (
            <ol className="divide-y divide-line-soft">
              {events.data.map((event) => {
                const at = isoFromBackendOrNull(event.recordedAt)
                const where = warehouseNames.get(event.warehouseId)
                const checkIn = event.eventType === 'CHECK_IN'
                return (
                  <li key={event.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 pointer-coarse:text-body-lg">
                    <Badge tone={checkIn ? 'success' : 'azure'} dot="solid">{t(checkIn ? 'warehouse.presence.in' : 'warehouse.presence.out')}</Badge>
                    {where ? <span className="text-body text-ink-1">{where}</span> : null}
                    {at ? <span className="ml-auto font-mono text-caption text-ink-2 tabular-nums">{`${format.time(at)} ${format.date(at)}`}</span> : null}
                  </li>
                )
              })}
            </ol>
          )}
        </div>
        <DialogFooter className="sticky bottom-0">
          <Button variant="secondary" className={TOUCH_CONTROL} onClick={onClose}>{t('warehouse.presence.historyClose')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
