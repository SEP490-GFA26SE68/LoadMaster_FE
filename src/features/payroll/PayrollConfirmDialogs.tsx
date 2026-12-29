import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/ConfirmDialog'
import { useFormat, useT } from '@/lib/i18n'

import type { PayrollVersionStatus } from './payroll-version-row'

/** Việc đang chờ người dùng xác nhận ở một tab của Bảng lương: xoá / chốt bản nháp của kỳ đang xem, chốt / mở chốt một phiên bản đã lưu. */
export type PayrollConfirm = {
  readonly kind: 'delete' | 'lock' | 'lockVersion' | 'unlockVersion'
  readonly period: string
}

type PeriodMutation = {
  readonly isPending: boolean
  readonly mutate: (period: string, options: { onSuccess: () => void }) => void
  readonly mutateAsync: (period: string) => Promise<unknown>
}

type Mutations = Readonly<Record<'calculate' | 'lock' | 'unlock' | 'deleteDraft', PeriodMutation>>

/** Bốn hộp xác nhận dùng chung cho ba tab Tài xế, Điều phối và Kho. */
export function PayrollConfirmDialogs({ confirm, rates, mutations, onClose, onDone }: {
  confirm: PayrollConfirm | null
  rates: readonly { readonly effectiveFrom: string; readonly periodStatus?: PayrollVersionStatus }[]
  mutations: Mutations
  onClose: () => void
  onDone: (done: PayrollConfirm) => void
}) {
  const t = useT()
  const format = useFormat()
  const { calculate, lock, unlock, deleteDraft } = mutations
  const period = confirm?.period ?? ''
  const month = format.monthYear(period)
  const openFor = (kind: PayrollConfirm['kind']) => confirm?.kind === kind
  const onOpenChange = (open: boolean) => { if (!open) onClose() }

  function finish(message: string) {
    if (!confirm) return
    toast.success(message)
    onDone(confirm)
    onClose()
  }

  function lockVersion() {
    const rate = rates.find((item) => item.effectiveFrom.startsWith(period))
    // Phiên bản chưa có bảng lương thì tính trước rồi mới chốt
    const run = rate?.periodStatus === 'DRAFT' || rate?.periodStatus === 'LOCKED' ? Promise.resolve() : calculate.mutateAsync(period)
    void run
      .then(() => lock.mutateAsync(period))
      .then(() => finish(t('payroll.locked')))
      // Lỗi đã hiện ở dòng báo lỗi của tab (trạng thái lỗi của mutation)
      .catch(() => undefined)
  }

  return (
    <>
      <ConfirmDialog
        open={openFor('delete')}
        onOpenChange={onOpenChange}
        title={t('payroll.deleteConfirmTitle', { period: month })}
        description={t('payroll.deleteConfirmDescription')}
        danger
        pending={deleteDraft.isPending}
        confirmLabel={t('payroll.deleteDraft')}
        cancelLabel={t('payroll.cancel')}
        onConfirm={() => deleteDraft.mutate(period, { onSuccess: () => finish(t('payroll.deleted')) })}
      />
      <ConfirmDialog
        open={openFor('lock')}
        onOpenChange={onOpenChange}
        title={t('payroll.lockConfirmTitle', { period: month })}
        description={t('payroll.lockConfirmDescription')}
        danger
        pending={lock.isPending}
        confirmLabel={t('payroll.lockPeriod')}
        cancelLabel={t('payroll.cancel')}
        onConfirm={() => lock.mutate(period, { onSuccess: () => finish(t('payroll.locked')) })}
      />
      <ConfirmDialog
        open={openFor('lockVersion')}
        onOpenChange={onOpenChange}
        title={t('payroll.lockVersionConfirmTitle', { period: month })}
        description={t('payroll.lockVersionConfirmDescription')}
        pending={calculate.isPending || lock.isPending}
        confirmLabel={t('payroll.rate.lockVersion')}
        cancelLabel={t('payroll.cancel')}
        onConfirm={lockVersion}
      />
      <ConfirmDialog
        open={openFor('unlockVersion')}
        onOpenChange={onOpenChange}
        title={t('payroll.unlockVersionConfirmTitle', { period: month })}
        description={t('payroll.unlockVersionConfirmDescription')}
        danger
        pending={unlock.isPending}
        confirmLabel={t('payroll.rate.unlockVersion')}
        cancelLabel={t('payroll.cancel')}
        onConfirm={() => unlock.mutate(period, { onSuccess: () => finish(t('payroll.unlocked')) })}
      />
    </>
  )
}
