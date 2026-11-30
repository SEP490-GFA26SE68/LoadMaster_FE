import { useState, type ReactNode } from 'react'
import { Banner } from '@/components/Banner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { isApiError } from '@/lib/api-client'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { NEEDS_WRITER_MARKER, type KnowledgeItem } from './assistant-learning'
import { useApproveKnowledgeMutation, useRetireKnowledgeMutation, useSingleFlight } from './useAssistantLearning'

const STATE_CHANGED = 'ASSISTANT_KNOWLEDGE_STATE'

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-small font-semibold text-ink-2">{label}</dt>
      <dd className="text-body whitespace-pre-wrap break-words text-ink-1">{children}</dd>
    </div>
  )
}

/**
 * Hộp thoại **xác nhận duyệt**: nói rõ đối tượng, tiêu đề đầy đủ và nội dung đầy đủ — đúng chữ người nhận sẽ đọc. `item` là bản chốt lúc bấm
 * Duyệt: chữ trên hộp thoại và `updatedAt` gửi đi là cùng một bản, danh sách tải lại sau lưng không đổi chúng. Máy chủ thấy bản đã đổi
 * (409 `ASSISTANT_KNOWLEDGE_STATE`) thì hộp thoại đóng (`onChanged`), danh sách tải lại và người duyệt đọc lại bản mới. Lỗi khác ở lại trong hộp thoại.
 */
export function ApproveKnowledgeDialog({ item, onClose, onApproved, onChanged }: {
  item: KnowledgeItem
  onClose: () => void
  onApproved: (item: KnowledgeItem) => void
  onChanged: () => void
}) {
  const t = useT()
  const approve = useApproveKnowledgeMutation()
  const singleFlight = useSingleFlight()
  const [error, setError] = useState<string | null>(null)

  async function handleConfirm() {
    await singleFlight(async () => {
      setError(null)
      try {
        await approve.mutateAsync({ id: item.id, updatedAt: item.updatedAt })
        onApproved(item)
      } catch (cause) {
        if (isApiError(cause) && cause.code === STATE_CHANGED) onChanged()
        else if (isApiError(cause) && cause.code === 'INVALID_INPUT') setError(t('assistantLearning.approve.invalid', { marker: NEEDS_WRITER_MARKER }))
        else setError(dataErrorMessage(cause, t))
      }
    })
  }

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => (open || approve.isPending ? undefined : onClose())}
      title={t('assistantLearning.approve.title')}
      description={t('assistantLearning.approve.description')}
      cancelLabel={t('assistantLearning.approve.cancel')}
      confirmLabel={t('assistantLearning.approve.confirm')}
      pending={approve.isPending}
      onConfirm={() => void handleConfirm()}
    >
      {/* Thân cuộn không có ô nhập nào để lấy focus: tabIndex cho bàn phím cuộn được, vùng có tên cho trình đọc màn hình */}
      <div
        role="region"
        aria-label={t('assistantLearning.approve.scrollLabel')}
        tabIndex={0}
        className="flex max-h-[50vh] flex-col gap-3 overflow-y-auto px-7 pb-5 focus-visible:outline-2 focus-visible:-outline-offset-2"
      >
        {error === null ? null : <Banner tone="danger" role="alert">{error}</Banner>}
        <dl className="flex flex-col gap-3">
          <Fact label={t('assistantLearning.approve.audience')}>{t(`assistantLearning.knowledge.audience.${item.audience}`)}</Fact>
          <Fact label={t('assistantLearning.approve.itemTitle')}>{item.title}</Fact>
          <Fact label={t('assistantLearning.approve.body')}>{item.body}</Fact>
        </dl>
      </div>
    </ConfirmDialog>
  )
}

/** Hộp thoại **xác nhận gỡ** một mục đã duyệt khỏi Lumo. Lỗi ở lại trong hộp thoại; mục đã đổi trạng thái (409) thì đóng và tải lại danh sách. */
export function RetireKnowledgeDialog({ item, onClose, onRetired, onChanged }: {
  item: KnowledgeItem
  onClose: () => void
  onRetired: (item: KnowledgeItem) => void
  onChanged: () => void
}) {
  const t = useT()
  const retire = useRetireKnowledgeMutation()
  const singleFlight = useSingleFlight()
  const [error, setError] = useState<string | null>(null)

  async function handleConfirm() {
    await singleFlight(async () => {
      setError(null)
      try {
        await retire.mutateAsync(item.id)
        onRetired(item)
      } catch (cause) {
        if (isApiError(cause) && cause.code === STATE_CHANGED) onChanged()
        else setError(dataErrorMessage(cause, t))
      }
    })
  }

  return (
    <ConfirmDialog
      open
      danger
      onOpenChange={(open) => (open || retire.isPending ? undefined : onClose())}
      title={t('assistantLearning.retire.title')}
      description={t('assistantLearning.retire.description')}
      cancelLabel={t('assistantLearning.retire.cancel')}
      confirmLabel={t('assistantLearning.retire.confirm')}
      pending={retire.isPending}
      onConfirm={() => void handleConfirm()}
    >
      <div className="flex flex-col gap-3 px-7 pb-5">
        {error === null ? null : <Banner tone="danger" role="alert">{error}</Banner>}
        <dl className="flex flex-col gap-3">
          <Fact label={t('assistantLearning.approve.audience')}>{t(`assistantLearning.knowledge.audience.${item.audience}`)}</Fact>
          <Fact label={t('assistantLearning.approve.itemTitle')}>{item.title}</Fact>
        </dl>
      </div>
    </ConfirmDialog>
  )
}
