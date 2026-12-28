import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { ManagerApproveTrialForm } from './ManagerApproveTrialForm'
import type { TrialRequest } from './trial-requests-api'
import { TrialRequestDetail } from './TrialRequestDetail'
import { ApproveTrialForm, RejectTrialForm } from './TrialRequestForms'
import {
  useApproveTrialRequestMutation,
  useManagerApproveTrialRequestMutation,
  useManagerRejectTrialRequestMutation,
  useRejectTrialRequestMutation,
} from './useTrialRequestsQuery'

export type Step = 'detail' | 'managerApprove' | 'approve' | 'reject'

export type TrialRequestDialogProps = {
  request: TrialRequest | null
  initialStep?: Step
  onClose: () => void
}

/**
 * Một yêu cầu dùng thử: chi tiết, kết quả AI pre-check, phân quyền duyệt giữa System Manager và System Admin.
 */
export function TrialRequestDialog({ request, initialStep = 'detail', onClose }: TrialRequestDialogProps) {
  const t = useT()
  const [step, setStep] = useState<Step>(initialStep)

  useEffect(() => {
    setStep(initialStep)
  }, [request?.id, initialStep])

  const approve = useApproveTrialRequestMutation()
  const reject = useRejectTrialRequestMutation()
  const managerApprove = useManagerApproveTrialRequestMutation()
  const managerReject = useManagerRejectTrialRequestMutation()
  const pending = approve.isPending || reject.isPending || managerApprove.isPending || managerReject.isPending

  function close() {
    setStep('detail')
    onClose()
  }

  return (
    <Dialog open={request !== null} onOpenChange={(open) => (open || pending ? undefined : close())}>
      <DialogContent className="w-176 max-w-[92vw]">
        {request === null ? null : step === 'managerApprove' ? (
          <ManagerApproveTrialForm
            request={request}
            pending={managerApprove.isPending}
            onBack={() => setStep('detail')}
            onSubmit={(payload) =>
              managerApprove.mutate(
                { id: request.id, payload },
                {
                  onSuccess: () => {
                    toast.success(t('platform.trialRequests.detail.managerApprovedToast', { name: request.fullName }))
                    close()
                  },
                  onError: (error) => toast.error(dataErrorMessage(error, t)),
                },
              )
            }
          />
        ) : step === 'approve' ? (
          <ApproveTrialForm
            request={request}
            pending={approve.isPending}
            onBack={() => setStep('detail')}
            onSubmit={(approval) =>
              approve.mutate(
                { id: request.id, approval },
                {
                  onSuccess: () => {
                    toast.success(t('platform.trialRequests.approved', { name: request.fullName }))
                    close()
                  },
                  onError: (error) => toast.error(dataErrorMessage(error, t)),
                },
              )
            }
          />
        ) : step === 'reject' ? (
          <RejectTrialForm
            request={request}
            pending={reject.isPending || managerReject.isPending}
            onBack={() => setStep('detail')}
            onSubmit={(reason) => {
              const mutation = request.status === 'PENDING' ? managerReject : reject
              mutation.mutate(
                { id: request.id, reason },
                {
                  onSuccess: () => {
                    toast.success(t('platform.trialRequests.rejected', { name: request.fullName }))
                    close()
                  },
                  onError: (error) => toast.error(dataErrorMessage(error, t)),
                },
              )
            }}
          />
        ) : (
          <TrialRequestDetail
            request={request}
            onApprove={() => setStep('approve')}
            onReject={() => setStep('reject')}
            onManagerApprove={() => setStep('managerApprove')}
            pending={pending}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
