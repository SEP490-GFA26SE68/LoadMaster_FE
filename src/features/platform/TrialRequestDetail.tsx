import { ClipboardList } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { DialogClose, DialogFooter, DialogHeader } from '@/components/ui/Dialog'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import { useT } from '@/lib/i18n'
import { FactSection, Facts, useWhen } from './company-facts'
import type { TrialRequest } from './trial-requests-api'
import { TrialStatusBadge } from './trial-requests-table'

const person = (name: string, email: string | null) => (email ? `${name} (${email})` : name)

/** Bước xem của hộp yêu cầu dùng thử: thông tin, kết quả rà soát và nút duyệt / tạo tài khoản / từ chối theo vai trò. */
export function TrialRequestDetail({
  request,
  onApprove,
  onReject,
  onManagerApprove,
  pending,
}: {
  request: TrialRequest
  onApprove: () => void
  onReject: () => void
  onManagerApprove: () => void
  pending: boolean
}) {
  const t = useT()
  const when = useWhen()
  const auth = useAuthSafe()
  const missing = <span className="text-ink-3">{t('platform.trialRequests.detail.missing')}</span>

  const role = auth?.user?.role
  const isManager = role === 'systemManager'
  const isAdmin = role === 'systemAdmin'
  const isUnspecified = !role && (request.status === 'PENDING' || request.status === 'PENDING_ADMIN_CREATION')

  const canManagerReview = isManager && request.status === 'PENDING'
  const canAdminProvision = isAdmin && (request.status === 'PENDING_ADMIN_CREATION' || request.status === 'PENDING')
  const canReject = (isManager && request.status === 'PENDING') || (isAdmin && (request.status === 'PENDING_ADMIN_CREATION' || request.status === 'PENDING')) || isUnspecified

  return (
    <>
      <DialogHeader
        icon={ClipboardList}
        title={request.fullName}
        description={t('platform.trialRequests.detail.sentAt', { when: when(request.createdAt) })}
      />
      <div className="flex max-h-[62vh] flex-col gap-5 overflow-y-auto px-7 py-5">
        <FactSection title={t('platform.trialRequests.detail.applicant')}>
          <Facts
            items={[
              [t('platform.trialRequests.detail.fullName'), request.fullName],
              [t('platform.trialRequests.detail.email'), <span key="fact-email" className="break-all">{request.email}</span>],
              [t('platform.trialRequests.detail.phone'), request.phoneNumber ? <span key="fact-phone" className="font-mono">{request.phoneNumber}</span> : missing],
              [t('platform.trialRequests.detail.expectedRole'), t('platform.trialRequests.detail.expectedRoleValue')],
            ]}
          />
        </FactSection>

        <FactSection title={t('platform.trialRequests.detail.company')}>
          <Facts
            items={[
              [t('platform.trialRequests.detail.companyName'), request.companyName ?? missing],
              [
                t('platform.trialRequests.detail.companyCode'),
                request.companyCode ? <span key="fact-code" className="font-mono font-bold text-ink-1">{request.companyCode}</span> : missing,
              ],
              [t('platform.trialRequests.detail.taxCode'), request.taxCode ? <span key="fact-tax" className="font-mono">{request.taxCode}</span> : missing],
              [t('platform.trialRequests.detail.companyAddress'), request.companyAddress ? <span key="fact-addr">{request.companyAddress}</span> : missing],
            ]}
          />
        </FactSection>

        <FactSection title={t('platform.trialRequests.detail.quotaSection')}>
          <Facts
            items={[
              [t('platform.trialRequests.detail.plan'), request.interestedPlanName ?? t('platform.trialRequests.noPlan')],
              [
                t('platform.trialRequests.detail.trialDays'),
                request.trialDays
                  ? t('platform.trialRequests.detail.trialDaysValue', { days: request.trialDays })
                  : t('platform.trialRequests.detail.trialDaysValue', { days: 14 }),
              ],
              [
                t('platform.trialRequests.detail.trialCredits'),
                request.trialCredits !== null && request.trialCredits !== undefined
                  ? t('platform.trialRequests.detail.trialCreditsValue', { credits: request.trialCredits })
                  : t('platform.trialRequests.detail.trialCreditsValue', { credits: 1000 }),
              ],
              ...(request.note ? [[t('platform.trialRequests.detail.note'), <span key="fact-note" className="whitespace-pre-wrap">{request.note}</span>] as const] : []),
            ]}
          />
        </FactSection>

        {/* Thẩm định tự động sơ bộ (AI Pre-validation) */}
        <FactSection title={t('platform.trialRequests.detail.aiPrecheck')}>
          <Facts
            items={[
              [
                t('platform.trialRequests.detail.aiResult'),
                request.aiPrecheckStatus === 'PASSED' ? (
                  t('platform.trialRequests.detail.aiPass')
                ) : request.aiPrecheckStatus === 'FAILED' ? (
                  <Badge key="ai-fail" tone="danger" dot="solid">{t('platform.trialRequests.detail.aiFail')}</Badge>
                ) : (
                  <span key="ai-none" className="text-ink-3">—</span>
                ),
              ],
              ...(request.aiPrecheckReason ? [[t('platform.trialRequests.detail.aiReason'), <span key="ai-reason" className="text-body text-ink-2">{request.aiPrecheckReason}</span>] as const] : []),
              ...(request.handledByName ? [[t('platform.trialRequests.detail.handledBy'), <span key="handler" className="text-ink-1">{request.handledByName}</span>] as const] : []),
            ]}
          />
        </FactSection>

        <FactSection title={t('platform.trialRequests.detail.result')}>
          <Facts
            items={[
              [t('platform.trialRequests.detail.status'), <TrialStatusBadge key="fact-status" status={request.status} />],
              ...(request.managerReviewedByName
                ? [[t('platform.trialRequests.detail.managerReviewedBy'), person(request.managerReviewedByName, request.managerReviewedByEmail)] as const]
                : []),
              ...(request.managerNote ? [[t('platform.trialRequests.detail.managerNote'), <span key="fact-mgr-note" className="whitespace-pre-wrap font-medium text-ink-1">{request.managerNote}</span>] as const] : []),
              ...(request.approvedByName
                ? [[t('platform.trialRequests.detail.resolvedBy'), person(request.approvedByName, request.approvedByEmail)] as const]
                : []),
              ...(request.resolvedAt ? [[t('platform.trialRequests.detail.resolvedAt'), when(request.resolvedAt)] as const] : []),
              ...(request.createdCompanyName ? [[t('platform.trialRequests.detail.createdCompany'), request.createdCompanyName] as const] : []),
              ...(request.rejectionReason ? [[t('platform.trialRequests.detail.rejectionReason'), <span key="fact-rej" className="text-danger font-medium">{request.rejectionReason}</span>] as const] : []),
            ]}
          />
        </FactSection>
      </div>

      <DialogFooter>
        <DialogClose asChild>
          <Button variant="ghost">{t('platform.trialRequests.detail.close')}</Button>
        </DialogClose>

        {/* Nút Từ chối */}
        {canReject ? (
          <Button variant="secondary" onClick={onReject} disabled={pending}>
            {t('platform.trialRequests.detail.reject')}
          </Button>
        ) : null}

        {/* Nút Thẩm định của System Manager */}
        {canManagerReview ? (
          <Button variant="primary" onClick={onManagerApprove} disabled={pending}>
            {t('platform.trialRequests.detail.managerApprove')}
          </Button>
        ) : null}

        {/* Nút Tạo tài khoản của System Admin */}
        {canAdminProvision ? (
          <Button variant="primary" onClick={onApprove} disabled={pending}>
            {t('platform.trialRequests.detail.adminApprove')}
          </Button>
        ) : null}

        {/* Nút Duyệt mặc định khi chưa rõ role (fallback / unit test) */}
        {isUnspecified ? (
          <Button variant="primary" onClick={onApprove} disabled={pending}>
            {t('platform.trialRequests.detail.approve')}
          </Button>
        ) : null}
      </DialogFooter>
    </>
  )
}
