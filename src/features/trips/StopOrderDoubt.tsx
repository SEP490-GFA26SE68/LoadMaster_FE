import { Banner } from '@/components/Banner'
import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'
import type { StopOrder } from './useStopOrder'

/**
 * Lệnh chốt không có câu trả lời: điều vừa đọc được từ chuyến — đã chốt, chưa chốt, hay chưa biết. Nút chỉ **đọc** lại chuyến; gửi lại
 * lệnh luôn là việc của người bấm "Chốt thứ tự".
 */
export function StopOrderDoubt({ doubt, routed }: {
  doubt: NonNullable<StopOrder['doubt']>
  /** Thứ tự đang lưu đã có tuyến. */
  routed: boolean
}) {
  const t = useT()
  const { state, recalculate } = doubt
  const arrived = recalculate && state === 'saved' && !routed ? 'notSaved' : state
  const settled = arrived === 'saved' || arrived === 'reading'
  return (
    <Banner
      tone={settled ? 'info' : 'warning'}
      action={settled ? null : <Button variant="secondary" size="sm" onClick={doubt.readAgain}>{t('stopOrder.doubt.readAgain')}</Button>}
    >
      <p>{t(`stopOrder.doubt.${recalculate ? 'recalculate' : 'confirm'}.${arrived}`)}</p>
      {doubt.plansStale ? <p>{t('stopOrder.plansStale')}</p> : null}
    </Banner>
  )
}
