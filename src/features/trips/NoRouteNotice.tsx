import { MapPinOff } from 'lucide-react'
import { Link } from 'react-router'
import { useCan } from '@/features/auth/useCan'
import { useFormat, useT } from '@/lib/i18n'
import type { StopOrderNotice } from './stop-order-api'

/**
 * Thứ tự đã chốt mà chưa có quãng đường và giờ đến: vì sao, và làm tiếp thế nào. `warnings` chỉ có ngay sau lần chốt; tải lại trang thì
 * còn điểm hay kho xuất phát thiếu toạ độ là tự thấy được, lý do khác nói bằng một câu chung. Không số nào ở đây: chưa tính được thì không vẽ.
 */
export function NoRouteNotice({ warnings, missing, depotMissing = false, canEdit }: {
  warnings: readonly StopOrderNotice[]
  /** Tên các điểm chưa có toạ độ. */
  missing: readonly string[]
  /** Kho xuất phát chưa có toạ độ. */
  depotMissing?: boolean
  canEdit: boolean
}) {
  const t = useT()
  const format = useFormat()
  const can = useCan()
  const service = warnings.includes('ROUTE_SERVICE_UNAVAILABLE')
  const other = warnings.includes('OTHER') || (missing.length === 0 && !depotMissing && !service)
  return (
    <div className="flex items-start gap-2.5 rounded-md bg-tint-amber px-3 py-2.5 text-small text-ink-1">
      <MapPinOff aria-hidden className="mt-px size-4 flex-none text-tint-amber-fg" strokeWidth={1.5} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="font-semibold text-ink-strong">{t('stopOrder.noRoute.title')}</p>
        {missing.length > 0 ? <p>{t(canEdit ? 'stopOrder.noRoute.missing' : 'stopOrder.noRoute.missingView', { count: missing.length, names: format.list(missing) })}</p> : null}
        {depotMissing ? <p>{t(canEdit ? 'stopOrder.noRoute.depot' : 'stopOrder.noRoute.depotView')}</p> : null}
        {canEdit && service ? <p>{t('stopOrder.noRoute.service')}</p> : null}
        {canEdit && other ? <p>{t('stopOrder.noRoute.other')}</p> : null}
        {canEdit ? <p>{t('stopOrder.noRoute.saved')}</p> : null}
      </div>
      {canEdit && missing.length > 0 && can('requirements.view') ? (
        <Link to="/yeu-cau-giao" className="flex-none font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          {t('stopOrder.noRoute.openRequirements')}
        </Link>
      ) : null}
    </div>
  )
}
