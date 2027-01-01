import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { LumoPose } from '@/components/brand/Lumo'
import { EmptyState } from '@/components/EmptyState'
import { TouchTopBar } from '@/components/TouchTopBar'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ExitIconButton } from '@/features/auth/ExitControl'
import { TouchAssistant } from '@/features/marketing/assistant/TouchAssistant'
import { useT } from '@/lib/i18n'
import { DRIVER_TRIP_SCREEN } from './DriverStopHeader'

/**
 * Chuyến mở bằng URL mà không giao được (LM-087): chưa có bản duyệt, còn lập kế hoạch (kể cả chuyến tạm dừng vì quay về Đã lập kế
 * hoạch), đã huỷ, không phải chuyến của tài xế này, hoặc không tải được.
 * Nói rõ lý do, có lối về danh sách chuyến 56px nhìn thấy được (mục 10). Không dựng phương án giả.
 */
/** `mascot` (LM-105): tài xế chờ việc (mặc định) hoặc `error` (lỗi tải, chuyến đã huỷ). */
export function DriverNotice({ mascot = 'driverWaiting', illustration, title, description, action }: {
  mascot?: LumoPose
  /** Hình thay Lumo chờ việc: chuyến vừa giao xong (`LumoDone`). */
  illustration?: ReactNode
  title: string
  description: string
  action?: ReactNode
}) {
  const t = useT()
  return (
    <div className="flex h-dvh flex-col bg-app text-body-lg">
      <TouchTopBar
        leading={<ExitIconButton tone="sky" screenHome={DRIVER_TRIP_SCREEN} contextual="/tai-xe" label={t('driver.toTrips')} iconClassName="size-7" />}
        assistant={<TouchAssistant />}
      />
      <div className="flex flex-1 flex-col justify-center p-4">
        {/* Lumo trong card trắng (V2.3 đợt 6) */}
        <Card>
          <EmptyState
            mascot={illustration ? undefined : mascot}
            illustration={illustration}
            // Mô tả của EmptyState là 14px; màn tài xế chạy trên điện thoại nên nâng mọi chữ lên 16px (mục 10)
            className="[&_span]:text-body-lg"
            title={title}
            description={description}
            action={action ?? (
              <Button asChild variant="primary" size="touch">
                <Link to="/tai-xe">{t('driver.toTrips')}</Link>
              </Button>
            )}
          />
        </Card>
      </div>
    </div>
  )
}
