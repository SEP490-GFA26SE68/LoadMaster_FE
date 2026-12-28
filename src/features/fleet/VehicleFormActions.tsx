import { MoreHorizontal, Save, Trash2 } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/DropdownMenu'
import type { VehicleConfig } from '@/domain/models'
import { useFormat, useT } from '@/lib/i18n'
import { MockDbError } from '@/lib/mock-db'
import { useDeleteVehicleMutation } from './useVehiclesQuery'

/**
 * Hàng nút của form xe trên dải trời: việc của xe (`children`, bảo dưỡng), menu "Thao tác" chứa Xoá xe — tách khỏi Lưu để không bấm
 * nhầm —, và Lưu (nút submit của form, nút chính duy nhất). Xe đang có mà chưa sửa gì thì Lưu mờ kèm lý do; xe mới lưu được ngay.
 */
export function VehicleFormActions({ vehicle, dirty, saving, onDeleted, children }: {
  vehicle?: VehicleConfig
  dirty: boolean
  saving: boolean
  onDeleted: () => void
  children?: ReactNode
}) {
  const t = useT()
  const format = useFormat()
  const reasonId = useId()
  const remove = useDeleteVehicleMutation()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const unchanged = vehicle !== undefined && !dirty

  function handleDelete() {
    if (!vehicle) return
    remove.mutate(vehicle.id, {
      onSuccess: (outcome) => {
        setConfirmDelete(false)
        toast.success(t(outcome === 'RETIRED' ? 'fleet.detail.retiredInstead' : 'fleet.detail.deleted', { name: vehicle.name }))
        onDeleted()
      },
      onError: (error) => {
        setConfirmDelete(false)
        toast.error(
          error instanceof MockDbError && error.code === 'VEHICLE_IN_USE'
            ? t('fleet.detail.inUse', { trips: format.list(error.params.tripIds) })
            : t('fleet.detail.deleteFailed'),
        )
      },
    })
  }

  return (
    <>
      {unchanged ? <span id={reasonId} className="text-small text-sky-text-3">{t('fleet.detail.unchanged')}</span> : null}
      {children}
      {vehicle ? (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="glass">
              <MoreHorizontal strokeWidth={1.5} />
              {t('fleet.detail.actions')}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem tone="danger" onSelect={() => setConfirmDelete(true)}>
              <Trash2 strokeWidth={1.5} aria-hidden />
              {t('fleet.detail.delete')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      <Button type="submit" variant="primary" loading={saving} disabled={unchanged} aria-describedby={unchanged ? reasonId : undefined}>
        <Save strokeWidth={1.5} />
        {t('fleet.detail.save')}
      </Button>
      {vehicle ? (
        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title={t('fleet.remove.title', { name: vehicle.name })}
          description={t('fleet.remove.description')}
          cancelLabel={t('fleet.remove.cancel')}
          confirmLabel={t('fleet.remove.confirm')}
          danger
          pending={remove.isPending}
          onConfirm={handleDelete}
        />
      ) : null}
    </>
  )
}
