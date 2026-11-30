import { Button } from '@/components/ui/Button'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { useFormat, useT } from '@/lib/i18n'
import { canTry, type KnowledgeItem, type KnowledgeStatus } from './assistant-learning'

const STATUS_TONE: Record<KnowledgeStatus, BadgeTone> = { DRAFT: 'warning', APPROVED: 'success', REJECTED: 'neutral', RETIRED: 'neutral' }

export type KnowledgeActions = {
  readonly onEdit: (item: KnowledgeItem) => void
  readonly onTry: (item: KnowledgeItem) => void
  readonly onApprove: (item: KnowledgeItem) => void
  readonly onReject: (item: KnowledgeItem) => void
  readonly onRetire: (item: KnowledgeItem) => void
}

/**
 * Một mục kiến thức: trạng thái, đối tượng, tiêu đề, nội dung, câu hỏi eval, và nút theo trạng thái — nháp: Sửa · Hỏi thử · Duyệt · Bỏ; đã duyệt:
 * Sửa · Hỏi thử · Gỡ; đã bỏ hay đã gỡ: chỉ Sửa (sửa thì mục về Nháp). Tiêu đề và nội dung là chữ của máy chủ: vẽ thành chữ thường, giữ xuống dòng,
 * không bao giờ là HTML hay Markdown có liên kết.
 */
export function KnowledgeCard({ item, busy, actions }: { item: KnowledgeItem; busy: boolean; actions: KnowledgeActions }) {
  const t = useT()
  const format = useFormat()
  const updatedAt = Date.parse(item.updatedAt)
  const headingId = `knowledge-${item.id}`
  return (
    <article aria-labelledby={headingId} className="flex flex-col gap-3 px-4 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={STATUS_TONE[item.status]} dot>{t(`assistantLearning.knowledge.status.${item.status}`)}</Badge>
        <Badge tone="cyan">{t(`assistantLearning.knowledge.audience.${item.audience}`)}</Badge>
        {item.sourceCount > 0 ? <span className="text-small text-ink-3">{t('assistantLearning.knowledge.sources', { count: item.sourceCount })}</span> : null}
        {Number.isNaN(updatedAt) ? null : (
          <span className="ml-auto font-mono text-caption text-ink-3">
            {t('assistantLearning.knowledge.updated', { date: format.date(new Date(updatedAt)), time: format.time(new Date(updatedAt)) })}
          </span>
        )}
      </div>
      <h3 id={headingId} className="font-display text-h3 font-bold break-words text-ink-strong">{item.title}</h3>
      <p className="text-body whitespace-pre-wrap break-words text-ink-1">{item.body}</p>
      {item.evalQuestion === null ? null : (
        <dl className="flex flex-col gap-1 rounded-md bg-n-50 px-3 py-2 text-small">
          <div className="flex gap-2">
            <dt className="flex-none font-semibold text-ink-2">{t('assistantLearning.knowledge.evalQuestion')}</dt>
            <dd className="whitespace-pre-wrap break-words text-ink-1">{item.evalQuestion}</dd>
          </div>
          {item.evalExpect === null ? null : (
            <div className="flex gap-2">
              <dt className="flex-none font-semibold text-ink-2">{t('assistantLearning.knowledge.evalExpect')}</dt>
              <dd className="whitespace-pre-wrap break-words text-ink-1">{item.evalExpect}</dd>
            </div>
          )}
        </dl>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => actions.onEdit(item)}>{t('assistantLearning.knowledge.edit')}</Button>
        {canTry(item) ? (
          <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => actions.onTry(item)}>{t('assistantLearning.knowledge.try')}</Button>
        ) : null}
        {item.status === 'DRAFT' ? (
          <>
            <Button type="button" size="sm" variant="primary" disabled={busy} onClick={() => actions.onApprove(item)}>{t('assistantLearning.knowledge.approve')}</Button>
            <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => actions.onReject(item)}>{t('assistantLearning.knowledge.reject')}</Button>
          </>
        ) : null}
        {item.status === 'APPROVED' ? (
          <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => actions.onRetire(item)}>{t('assistantLearning.knowledge.retire')}</Button>
        ) : null}
      </div>
    </article>
  )
}
