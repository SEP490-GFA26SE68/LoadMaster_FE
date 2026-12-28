
import { useState } from 'react'
import { Plus, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { EmptyState } from '@/components/EmptyState'
import { PageHero } from '@/components/PageHero'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { dataErrorMessage, useT } from '@/lib/i18n'
import type { CompanyWarehouse } from './company-warehouses-api'
import { CompanyWarehouseCard } from './CompanyWarehouseCard'
import { CompanyWarehouseFormDialog } from './CompanyWarehouseFormDialog'
import {
  useCompanyWarehousesQuery,
  useSetDefaultCompanyWarehouseMutation,
  useSetCompanyWarehouseActiveMutation,
} from './useCompanyWarehousesQuery'

export function CompanyWarehousesPage() {
  const t = useT()
  const warehousesQuery = useCompanyWarehousesQuery()
  const setDefault = useSetDefaultCompanyWarehouseMutation()
  const setActive = useSetCompanyWarehouseActiveMutation()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] =
    useState<CompanyWarehouse | null>(null)
  const warehouses = warehousesQuery.data ?? []
  const busy = setDefault.isPending || setActive.isPending
  function openCreate() {
    setEditing(null)
    setFormOpen(true)
  }
  function openEdit(warehouse: CompanyWarehouse) {
    setEditing(warehouse)
    setFormOpen(true)
  }
  async function handleSetDefault(warehouse: CompanyWarehouse) {
    if (warehouse.isDefault || busy) return
    try {
      await setDefault.mutateAsync(warehouse.id)
      toast.success(t('companyWarehouses.defaultUpdated'))
    } catch (error) {
      toast.error(dataErrorMessage(error, t))
    }
  }
  async function handleSetActive(warehouse: CompanyWarehouse) {
    if (busy) return

    const nextActive = !warehouse.isActive

    try {
      await setActive.mutateAsync({
        warehouseId: warehouse.id,
        active: nextActive,
      })

      toast.success(
        t(
          nextActive
            ? 'companyWarehouses.activated'
            : 'companyWarehouses.deactivated',
        ),
      )
    } catch (error) {
      toast.error(dataErrorMessage(error, t))
    }
  }

  const addButton = (variant: 'primary' | 'secondary') => (
    <Button type="button" variant={variant} onClick={openCreate}>
      <Plus className="size-4" aria-hidden />
      {t('companyWarehouses.add')}
    </Button>
  )
  const retryButton = (
    <Button type="button" variant="secondary" onClick={() => void warehousesQuery.refetch()}>
      <RefreshCw className="size-4" aria-hidden />
      {t('companyWarehouses.retry')}
    </Button>
  )

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHero title={t('companyWarehouses.title')} description={t('companyWarehouses.pageDescription')} actions={addButton('primary')} />
      <div className="min-h-0 flex-1 overflow-auto px-shell py-6">
        {warehousesQuery.isPending ? (
          <div className="grid min-h-64 place-items-center" role="status">
            <Spinner />
          </div>
        ) : warehousesQuery.isError ? (
          <Card>
            <EmptyState mascot="error" title={dataErrorMessage(warehousesQuery.error, t)} action={retryButton} />
          </Card>
        ) : warehouses.length === 0 ? (
          <Card>
            <EmptyState mascot="empty" title={t('companyWarehouses.empty')} action={addButton('secondary')} />
          </Card>
        ) : (
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {warehouses.map((warehouse) => (
              <CompanyWarehouseCard
                key={warehouse.id}
                warehouse={warehouse}
                busy={busy}
                onEdit={() => openEdit(warehouse)}
                onSetDefault={() => void handleSetDefault(warehouse)}
                onToggleActive={() => void handleSetActive(warehouse)}
              />
            ))}
          </div>
        )}
      </div>

      <CompanyWarehouseFormDialog open={formOpen} onOpenChange={setFormOpen} warehouse={editing} />
    </div>
  )
}
