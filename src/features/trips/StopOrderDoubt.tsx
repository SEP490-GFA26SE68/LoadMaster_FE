import { Banner } from '@/components/Banner'
import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'
import type { StopOrder } from './useStopOrder'

/**
 * Lệnh chốt không có câu trả lời: điều vừa đọc được từ chuyến — đã chốt, chưa chốt, không còn chốt được nữa (kèm lý do), hay chưa biết.
 * Nút chỉ **đọc** lại chuyến; gửi lại lệnh luôn là việc của người bấm "Chốt thứ tự".
 */
export function StopOrderDoubt({ doubt, routed }: {
  doubt: NonNullable<StopOrder['doubt']>
  /** Thứ tự đang lưu đã có tuyến. */
  routed: boolean
}) {
  const t = useT()
  const { state, recalculate } = doubt
  const arrived = recalculate && state === 'saved' && !routed ? 'notSaved' : state
  const settled = arrived === 'saved' || arrived === 'reading' || arrived === 'closed'
  return (
    <Banner
      tone={settled ? 'info' : 'warning'}
      action={settled ? null : <Button variant="secondary" size="sm" onClick={doubt.readAgain}>{t('stopOrder.doubt.readAgain')}</Button>}
    >
      <p>{t(arrived === 'closed' ? `stopOrder.doubt.closed.${doubt.lock}` : `stopOrder.doubt.${recalculate ? 'recalculate' : 'confirm'}.${arrived}`)}</p>
      {doubt.plansStale && arrived !== 'closed' ? <p>{t('stopOrder.plansStale')}</p> : null}
    </Banner>
  )
}
