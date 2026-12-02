import { toast } from 'sonner'

import { useT } from '@/lib/i18n'

import type { DispatcherPayrollSummary } from './dispatcher-payroll-api'
import { PayrollPenaltyDialog } from './DriverPenaltyDialog'
import { useSetDispatcherPenaltyMutation } from './useDispatcherPayrollQueries'

/** Hộp nhập tiền phạt của một điều phối viên trong bảng lương nháp (quản lý công ty). */
export function DispatcherPenaltyDialog({ period, dispatcher, onClose }: {
  period: string
  dispatcher: DispatcherPayrollSummary
  onClose: () => void
}) {
  const t = useT()
  const mutation = useSetDispatcherPenaltyMutation(period)
  return (
    <PayrollPenaltyDialog
      period={period}
      name={dispatcher.dispatcherName}
      penaltyVnd={dispatcher.penaltyVnd ?? 0}
      penaltyNote={dispatcher.penaltyNote ?? null}
      pending={mutation.isPending}
      error={mutation.error}
      onClose={onClose}
      onSave={(input) => mutation.mutate(
        { dispatcherId: dispatcher.dispatcherId, input },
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
