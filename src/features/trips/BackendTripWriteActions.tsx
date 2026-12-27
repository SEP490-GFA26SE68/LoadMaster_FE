import { Unlink } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { isBackendTripEditable } from './backend-trip-edit'
import type { TripDetailApiResponse } from './trips-api'
import { useRemoveAllBackendRequirementsMutation, useRemoveBackendRequirementMutation } from './useTripEditBackendQuery'

type Status = TripDetailApiResponse['status']

/**
 * Máy chủ chỉ sửa chuyến Nháp / Đã lập kế hoạch (`TRIP_NOT_EDITABLE`), huỷ thêm được chuyến Đang xếp hàng và Đang vận chuyển — chuyến
 * đang chạy chỉ khi có sự cố chưa xử lý, hộp huỷ tự xét (`TRIP_NOT_CANCELLABLE`, `TRIP_CANCEL_NEEDS_OPEN_EXCEPTION`).
 */
export const isEditableStatus = isBackendTripEditable
export const isCancellableStatus = (status: Status) => isEditableStatus(status) || status === 'LOADING' || status === 'IN_TRANSIT'

/** Gỡ một yêu cầu giao khỏi chuyến (`DELETE …/delivery-requirements/{id}`), hỏi lại trước khi gửi. */
export function RemoveRequirementButton({
  tripId,
  requirementId,
  disabled,
}: {
  tripId: string
  requirementId: string
  disabled?: boolean
}) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const remove = useRemoveBackendRequirementMutation(tripId)
  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="shrink-0"
        disabled={disabled || remove.isPending}
        aria-label={t('trips.assign.unassignNamed', { id: requirementId })}
        onClick={() => setOpen(true)}
      >
        <Unlink className="size-4" aria-hidden />
        {t('trips.assign.unassign')}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        danger
        title={t('serverPlans.removeRequirement.title', { id: requirementId })}
        description={t('serverPlans.removeRequirement.description')}
        cancelLabel={t('serverPlans.removeRequirement.keep')}
        confirmLabel={t('serverPlans.removeRequirement.confirm')}
        pending={remove.isPending}
        onConfirm={() => remove.mutate(requirementId, {
          onSuccess: () => {
            toast.success(t('serverPlans.removeRequirement.done', { id: requirementId }))
            setOpen(false)
          },
          onError: (error) => toast.error(dataErrorMessage(error, t)),
        })}
      />
    </>
  )
}

/** Gỡ mọi yêu cầu giao khỏi chuyến Nháp / Đã lập kế hoạch. */
export function RemoveAllRequirementsButton({ tripId }: { tripId: string }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const remove = useRemoveAllBackendRequirementsMutation(tripId)
  return (
    <>
      <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <Unlink className="size-4" aria-hidden />{t('serverPlans.removeRequirement.allOpen')}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        danger
        title={t('serverPlans.removeRequirement.allTitle')}
        description={t('serverPlans.removeRequirement.allDescription')}
        cancelLabel={t('serverPlans.removeRequirement.keep')}
        confirmLabel={t('serverPlans.removeRequirement.allConfirm')}
        pending={remove.isPending}
        onConfirm={() => remove.mutate(undefined, {
          onSuccess: () => {
            toast.success(t('serverPlans.removeRequirement.allDone'))
            setOpen(false)
          },
          onError: (error) => toast.error(dataErrorMessage(error, t)),
        })}
      />
    </>
  )
}
