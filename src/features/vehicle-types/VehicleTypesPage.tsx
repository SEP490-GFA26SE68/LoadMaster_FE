import { Plus, RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { DataTable } from '@/components/DataTable'
import { TableScroll } from '@/components/TableScroll'
import { EmptyState } from '@/components/EmptyState'
import { PageHero } from '@/components/PageHero'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { useCan } from '@/features/auth/useCan'
import { dataErrorMessage, useT } from '@/lib/i18n'
import type { VehicleTypeInput } from '@/lib/mock-db'
import type { VehicleTypeRow } from './vehicle-types-api'
import { createTypeColumns, VehicleTypesTableContext, type VehicleTypesTableValue } from './vehicle-types-table'
import { VehicleTypeDialog } from './VehicleTypeDialog'
import {
  useDeleteVehicleTypeMutation,
  useSaveVehicleTypeMutation,
  useVehicleTypesQuery,
} from './useVehicleTypesQuery'
import { VehicleTypesPage as BackendVehicleTypesPage } from './backend/VehicleTypesPage'
import { usesBackend } from '@/lib/backend-config'

/**
 * Loại xe `/doi-xe/loai-xe` (LM-104). Bảng loại xe (tên, lòng thùng D × R × C cm, tải trọng kg, xe đang dùng). Người có
 * `vehicleTypes.edit` thêm / sửa / xoá loại (loại còn gắn xe không xoá được: mục Xoá mờ kèm lý do); người chỉ có `fleet.view` xem. Gắn
 * loại cho một xe là ô "Loại xe" của form xe.
 */
function StoreVehicleTypesPage() {
  const t = useT()
  const canEdit = useCan()('vehicleTypes.edit')
  const typesQuery = useVehicleTypesQuery()
  const save = useSaveVehicleTypeMutation()
  const remove = useDeleteVehicleTypeMutation()
  const [editing, setEditing] = useState<{ row: VehicleTypeRow | null } | null>(null)
  const [deleting, setDeleting] = useState<VehicleTypeRow | null>(null)

  const types = useMemo(() => typesQuery.data ?? [], [typesQuery.data])
  const assigned = types.reduce((sum, row) => sum + row.vehicleIds.length, 0)
  const typeColumns = useMemo(() => createTypeColumns(t), [t])

  function showError(error: unknown) {
    toast.error(dataErrorMessage(error, t))
  }

  function handleSave(input: VehicleTypeInput) {
    const id = editing?.row?.type.id
    save.mutate({ input, id }, {
      onSuccess: (type) => {
        setEditing(null)
        toast.success(t(id === undefined ? 'vehicleTypes.created' : 'vehicleTypes.saved', { name: type.name }))
      },
      onError: showError,
    })
  }

  function handleDelete() {
    if (!deleting) return
    const { id, name } = deleting.type
    remove.mutate(id, {
      onSuccess: () => {
        setDeleting(null)
        toast.success(t('vehicleTypes.deleted', { name }))
      },
      onError: showError,
    })
  }

  // Giá trị đổi chỉ làm ô render lại, không gỡ ô: cột dựng một lần theo ngôn ngữ
  const context: VehicleTypesTableValue = {
    canEdit,
    onEdit: (row) => setEditing({ row }),
    onDelete: setDeleting,
  }

  const addButton = canEdit ? (
    <Button variant="primary" onClick={() => setEditing({ row: null })}>
      <Plus strokeWidth={1.5} />
      {t('vehicleTypes.add')}
    </Button>
  ) : null

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHero
        title={t('vehicleTypes.title')}
        meta={typesQuery.isSuccess ? t('vehicleTypes.count', { count: types.length, assigned }) : undefined}
        description={t('pageHero.vehicleTypes')}
        back={{ to: '/doi-xe', label: t('vehicleTypes.toFleet') }}
        actions={types.length > 0 ? addButton : null}
      />
      <div className="min-h-0 flex-1 overflow-auto px-shell py-6">
        {typesQuery.isPending ? (
          <div role="status" aria-label={t('vehicleTypes.loading')} className="flex justify-center py-16"><Spinner /></div>
        ) : typesQuery.isError ? (
          <EmptyState
            mascot="error"
            title={dataErrorMessage(typesQuery.error, t)}
            action={<Button variant="secondary" onClick={() => void typesQuery.refetch()}><RotateCcw strokeWidth={1.5} />{t('tripReport.retry')}</Button>}
          />
        ) : types.length === 0 ? (
          <EmptyState
            mascot="empty"
            title={t('vehicleTypes.empty')}
            description={t('vehicleTypes.emptyDescription')}
            action={addButton ?? undefined}
          />
        ) : (
          <VehicleTypesTableContext value={context}>
            <Card className="relative flex-none overflow-hidden">
              <TableScroll className="[&>table]:min-w-310">
                <DataTable data={types} columns={typeColumns} getRowId={(row) => row.type.id} density="spacious" appearance="paper" />
              </TableScroll>
            </Card>
          </VehicleTypesTableContext>
        )}
      </div>

      <VehicleTypeDialog
        open={editing !== null}
        onOpenChange={(open) => { if (!open) setEditing(null) }}
        type={editing?.row?.type ?? null}
        pending={save.isPending}
        onSubmit={handleSave}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => { if (!open) setDeleting(null) }}
        title={deleting ? t('vehicleTypes.deleteDialog.title', { name: deleting.type.name }) : ''}
        description={deleting ? t('vehicleTypes.deleteDialog.description', { id: deleting.type.id }) : ''}
        cancelLabel={t('vehicleTypes.deleteDialog.cancel')}
        confirmLabel={t('vehicleTypes.deleteDialog.confirm')}
        danger
        pending={remove.isPending}
        onConfirm={handleDelete}
      />
    </div>
  )
}

/** Nhóm `fleet` nối backend thì màn là bản của nhóm phát triển (`./backend`), đọc ghi máy chủ; không thì là kho mẫu. */
export function VehicleTypesPage() {
  return usesBackend('fleet') ? <BackendVehicleTypesPage /> : <StoreVehicleTypesPage />
}
