import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Tabs, TabCount, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { KNOWLEDGE_READ_LIMIT, KNOWLEDGE_TABS, itemsOfTab, type KnowledgeItem, type KnowledgeLists, type KnowledgeTab, type LearningNotice } from './assistant-learning'
import { ApproveKnowledgeDialog, RetireKnowledgeDialog } from './KnowledgeConfirmDialogs'
import { KnowledgeCard, type KnowledgeActions } from './KnowledgeCard'
import { KnowledgeFormDialog } from './KnowledgeFormDialog'
import { KnowledgeTryDialog } from './KnowledgeTryDialog'
import { useRejectKnowledgeMutation, useSingleFlight } from './useAssistantLearning'

/** Hộp thoại đang mở: mỗi hộp thoại giữ **bản chốt lúc bấm** của mục (không đổi khi danh sách tải lại sau lưng). */
type Open =
  | { readonly kind: 'form'; readonly item: KnowledgeItem | null }
  | { readonly kind: 'try' | 'approve' | 'retire'; readonly item: KnowledgeItem }

/**
 * Danh sách kiến thức của Lumo: ba tab Nháp · Đã duyệt · Đã gỡ (tab Đã gỡ gồm cả mục đã bỏ), cộng nút Thêm mục. Duyệt và Gỡ có bước xác nhận;
 * Sửa, Hỏi thử và Bỏ thì không. Việc nào xong cũng báo bằng một thông báo ở đầu màn (`onNotice`) và đưa người dùng tới tab có mục đó. Tab mà máy
 * chủ đã trả đủ 200 mục có một câu nói chỉ liệt kê 200 mục mới nhất.
 */
export function KnowledgeSection({ lists, tab, onTabChange, onNotice }: {
  lists: KnowledgeLists
  tab: KnowledgeTab
  onTabChange: (tab: KnowledgeTab) => void
  onNotice: (notice: LearningNotice) => void
}) {
  const t = useT()
  const { items, capped } = lists
  const reject = useRejectKnowledgeMutation()
  const singleFlight = useSingleFlight()
  const [open, setOpen] = useState<Open | null>(null)
  const close = () => setOpen(null)

  async function handleReject(item: KnowledgeItem) {
    await singleFlight(async () => {
      try {
        await reject.mutateAsync(item.id)
        onNotice({ tone: 'info', text: t('assistantLearning.notice.rejected', { title: item.title }) })
      } catch (cause) {
        onNotice({ tone: 'danger', text: t('assistantLearning.notice.rejectFailed', { title: item.title, reason: dataErrorMessage(cause, t) }) })
      }
    })
  }

  const actions: KnowledgeActions = {
    onEdit: (item) => setOpen({ kind: 'form', item }),
    onTry: (item) => setOpen({ kind: 'try', item }),
    onApprove: (item) => setOpen({ kind: 'approve', item }),
    onReject: (item) => void handleReject(item),
    onRetire: (item) => setOpen({ kind: 'retire', item }),
  }

  return (
    <section aria-labelledby="assistant-learning-knowledge" className="relative flex-none overflow-hidden rounded-lg border border-border bg-bg">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-4 py-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="assistant-learning-knowledge" className="font-display text-h3 font-bold text-ink-strong">{t('assistantLearning.knowledge.title')}</h2>
          <p className="text-small text-ink-3">{t('assistantLearning.knowledge.description')}</p>
        </div>
        <Button type="button" size="sm" variant="secondary" onClick={() => setOpen({ kind: 'form', item: null })}>
          <Plus strokeWidth={1.5} aria-hidden />
          {t('assistantLearning.knowledge.add')}
        </Button>
      </div>
      <Tabs value={tab} onValueChange={(value) => onTabChange(value as KnowledgeTab)}>
        <TabsList aria-label={t('assistantLearning.knowledge.tabsLabel')}>
          {KNOWLEDGE_TABS.map((id) => (
            <TabsTrigger key={id} value={id}>
              {t(`assistantLearning.knowledge.tabs.${id}`)}
              <TabCount>{itemsOfTab(items, id).length}</TabCount>
            </TabsTrigger>
          ))}
        </TabsList>
        {KNOWLEDGE_TABS.map((id) => {
          const rows = itemsOfTab(items, id)
          return (
            <TabsContent key={id} value={id} className="outline-none">
              {capped.includes(id) ? (
                <p className="border-b border-border px-4 py-2 text-small text-ink-3">{t('assistantLearning.knowledge.capped', { max: KNOWLEDGE_READ_LIMIT })}</p>
              ) : null}
              {rows.length === 0 ? (
                <p className="px-4 py-8 text-center text-body text-ink-3">{t(`assistantLearning.knowledge.empty.${id}`)}</p>
              ) : (
                <ul className="divide-y divide-border">
                  {rows.map((item) => (
                    <li key={item.id}><KnowledgeCard item={item} busy={reject.isPending} actions={actions} /></li>
                  ))}
                </ul>
              )}
            </TabsContent>
          )
        })}
      </Tabs>

      {open?.kind === 'form' ? (
        <KnowledgeFormDialog
          item={open.item}
          onClose={close}
          onSaved={({ title, backToDraft }) => {
            close()
            onTabChange('draft')
            onNotice({ tone: 'info', text: t(backToDraft ? 'assistantLearning.notice.savedBack' : 'assistantLearning.notice.saved', { title }) })
          }}
        />
      ) : null}
      {open?.kind === 'try' ? <KnowledgeTryDialog item={open.item} onClose={close} /> : null}
      {open?.kind === 'approve' ? (
        <ApproveKnowledgeDialog
          item={open.item}
          onClose={close}
          onApproved={(item) => {
            close()
            onTabChange('approved')
            onNotice({ tone: 'info', text: t('assistantLearning.notice.approved', { title: item.title }) })
          }}
          onChanged={() => {
            close()
            onNotice({ tone: 'warning', text: t('assistantLearning.notice.approveChanged') })
          }}
        />
      ) : null}
      {open?.kind === 'retire' ? (
        <RetireKnowledgeDialog
          item={open.item}
          onClose={close}
          onRetired={(item) => {
            close()
            onTabChange('removed')
            onNotice({ tone: 'info', text: t('assistantLearning.notice.retired', { title: item.title }) })
          }}
          onChanged={() => {
            close()
            onNotice({ tone: 'warning', text: t('apiErrors.ASSISTANT_KNOWLEDGE_STATE') })
          }}
        />
      ) : null}
    </section>
  )
}
