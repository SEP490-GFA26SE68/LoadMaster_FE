import { toast } from 'sonner'

import { useT } from '@/lib/i18n'

import type { WarehousePayrollSummary } from './warehouse-payroll-api'
import { PayrollPenaltyDialog } from './DriverPenaltyDialog'
import { useSetWarehousePenaltyMutation } from './useWarehousePayrollQueries'

/** Hộp nhập tiền phạt của một nhân viên kho trong bảng lương nháp (quản lý công ty). */
export function WarehousePenaltyDialog({ period, worker, onClose }: {
  period: string
  worker: WarehousePayrollSummary
  onClose: () => void
}) {
  const t = useT()
  const mutation = useSetWarehousePenaltyMutation(period)
  return (
    <PayrollPenaltyDialog
      period={period}
      name={worker.workerName}
      penaltyVnd={worker.penaltyVnd ?? 0}
      penaltyNote={worker.penaltyNote ?? null}
      pending={mutation.isPending}
      error={mutation.error}
      onClose={onClose}
      onSave={(input) => mutation.mutate(
        { workerId: worker.workerId, input },
        {
          onSuccess: () => {
            toast.success(t('payroll.penalty.saved'))
            onClose()
          },
        },
      )}
    />
  )
}
