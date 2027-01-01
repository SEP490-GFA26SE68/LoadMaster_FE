import { Truck } from 'lucide-react'
import { useRef } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { useStartDeliveryMutation } from './useDriverQueries'

/**
 * "Xuất phát" ở thẻ chuyến Đang xếp hàng khi màn tài xế đọc backend (`departFromList`): bật khi máy chủ báo kho đã xếp xong
 * (`loadingCompleted`), không thì mờ kèm lý do ngay trên nút (`blockedBy` — mã của dòng lý do). Máy chủ vẫn từ chối thì toast nói lý do,
 * không đổi gì; xong thì mở điểm giao đầu tiên.
 */
export function DepartButton({ tripId, href, primary, blockedBy }: { tripId: string; href: string; primary: boolean; blockedBy?: string }) {
  const t = useT()
  const navigate = useNavigate()
  const start = useStartDeliveryMutation(tripId)
  // Khoá đồng bộ: `isPending` chỉ có ở lần vẽ sau, hai cú bấm cùng một nhịp đều lọt qua nó
  const sent = useRef(false)
  function handleDepart() {
    if (sent.current) return
    sent.current = true
    start.mutate(undefined, {
      onSuccess: () => void navigate(href),
      onError: (error) => toast.error(dataErrorMessage(error, t)),
      onSettled: () => { sent.current = false },
    })
  }
  return (
    <Button variant={primary ? 'primary' : 'secondary'} size="touch" block loading={start.isPending} disabled={blockedBy !== undefined}
      aria-describedby={blockedBy} onClick={handleDepart}>
      {start.isPending ? null : <Truck strokeWidth={1.75} />}
      {t('driver.backend.depart')}
    </Button>
  )
}
