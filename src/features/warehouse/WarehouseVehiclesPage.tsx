import { Server } from 'lucide-react'
import { useState } from 'react'
import { EmptyState } from '@/components/EmptyState'
import { PageHero } from '@/components/PageHero'
import { useT } from '@/lib/i18n'
import { WarehouseVehicleCheckIn } from './WarehouseVehicleCheckIn'
import { useWarehouseCapabilities } from './useServerWarehouseQuery'

/**
 * Xe trong kho (`/kho/xe`): màn trong khung ứng dụng của nhân viên kho — thanh điều hướng, dải tiêu đề có nút về "Chuyến cần xếp" và
 * nút Làm mới (thẻ xe đặt vào, chỉ khi đã chọn kho). Máy bàn dùng chuột giữ điều khiển 40 px; máy tính bảng ở kho lên 56 px
 * (`pointer-coarse`). Chỉ có ở bản máy chủ; kho mẫu nói màn cần kết nối máy chủ.
 */
export function WarehouseVehiclesPage() {
  const t = useT()
  const caps = useWarehouseCapabilities()
  const [actionsHost, setActionsHost] = useState<HTMLElement | null>(null)
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHero
        title={t('warehouse.presence.pageTitle')}
        description={t('pageHero.warehouseVehicles')}
        back={{ to: '/kho', label: t('warehouse.presence.backToTrips') }}
        actions={caps.backend ? <span ref={setActionsHost} className="contents" /> : undefined}
      />
      <main aria-label={t('warehouse.presence.pageTitle')} className="min-h-0 flex-1 overflow-auto px-shell py-6">
        {caps.backend ? (
          <WarehouseVehicleCheckIn actionsHost={actionsHost} />
        ) : (
          <EmptyState icon={Server} title={t('warehouse.presence.backendOnlyTitle')} description={t('warehouse.presence.backendOnly')} />
        )}
      </main>
    </div>
  )
}
