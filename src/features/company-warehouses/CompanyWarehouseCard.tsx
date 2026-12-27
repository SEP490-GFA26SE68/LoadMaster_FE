import { MapPin, Pencil, Power, Star } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardActions, CardBody, CardHeader, CardTitle } from '@/components/ui/Card'
import { useT } from '@/lib/i18n'
import type { CompanyWarehouse } from './company-warehouses-api'
import { WarehouseStaffAssignments } from './WarehouseStaffAssignments'

/** Một kho của công ty: vùng lương là chữ; chip chỉ cho kho mặc định và điều khác thường (ngừng hoạt động, thiếu vùng hoặc toạ độ). */
export function CompanyWarehouseCard({ warehouse, busy, onEdit, onSetDefault, onToggleActive }: {
  warehouse: CompanyWarehouse
  busy: boolean
  onEdit: () => void
  onSetDefault: () => void
  onToggleActive: () => void
}) {
  const t = useT()
  const located = warehouse.latitude !== null && warehouse.longitude !== null
  return (
    <Card>
      <CardHeader>
        <CardTitle>{warehouse.warehouseName}</CardTitle>
        {warehouse.isDefault && <Badge tone="cyan" shape="tag">{t('companyWarehouses.default')}</Badge>}
        {!warehouse.isActive && <Badge tone="neutral">{t('companyWarehouses.inactive')}</Badge>}
        <CardActions>
          <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={onEdit}>
            <Pencil className="size-4" aria-hidden />
            {t('companyWarehouses.edit')}
          </Button>
        </CardActions>
      </CardHeader>
      <CardBody className="flex flex-col gap-3">
        <p className="flex items-start gap-2 text-body text-text-2">
          <MapPin className="mt-0.5 size-4 shrink-0 text-text-3" aria-hidden />
          <span className="min-w-0 break-words">{warehouse.address}</span>
        </p>
        {warehouse.region && <p className="text-body text-text-2">{t('companyWarehouses.region', { region: warehouse.region })}</p>}
        {(!warehouse.region || !located) && (
          <div className="flex flex-wrap gap-2">
            {!warehouse.region && <Badge tone="warning">{t('companyWarehouses.regionMissing')}</Badge>}
            {!located && <Badge tone="warning">{t('companyWarehouses.locationMissing')}</Badge>}
          </div>
        )}
        {!warehouse.isDefault && (
          <div className="flex flex-wrap gap-2">
            {warehouse.isActive && (
              <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={onSetDefault}>
                <Star className="size-4" aria-hidden />
                {t('companyWarehouses.setDefault')}
              </Button>
            )}
            <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={onToggleActive}>
              <Power className="size-4" aria-hidden />
              {t(warehouse.isActive ? 'companyWarehouses.deactivate' : 'companyWarehouses.activate')}
            </Button>
          </div>
        )}
        <WarehouseStaffAssignments warehouse={warehouse} />
      </CardBody>
    </Card>
  )
}
