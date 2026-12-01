import { CircleCheck, CircleX, LifeBuoy, MessagesSquare, ThumbsDown, ThumbsUp, TriangleAlert } from 'lucide-react'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { KpiTile } from '@/components/KpiTile'
import { useFormat, useT } from '@/lib/i18n'
import type { LearningSignals as Signals, WeakKind, WeakSignal } from './assistant-learning'

const KIND_TONE: Record<WeakKind, BadgeTone> = { DOWN: 'warning', FAILURE: 'danger', HANDOFF: 'info' }

/**
 * Bảy ô số của 14 ngày gần nhất. Số đọc thẳng từ máy chủ; chỉ là số lượt, không có chữ khách gõ.
 */
export function LearningKpis({ signals }: { signals: Signals }) {
  const t = useT()
  const format = useFormat()
  return (
    <section aria-labelledby="assistant-learning-signals" className="flex flex-none flex-col gap-3">
      <h2 id="assistant-learning-signals" className="font-display text-h3 font-bold text-ink-strong">{t('assistantLearning.signals.title', { days: signals.days })}</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile icon={MessagesSquare} tone="blue" label={t('assistantLearning.signals.turns')} value={format.integer(signals.turns)} />
        <KpiTile icon={ThumbsUp} tone="green" label={t('assistantLearning.signals.up')} value={format.integer(signals.up)} />
        <KpiTile icon={ThumbsDown} tone="amber" label={t('assistantLearning.signals.down')} value={format.integer(signals.down)} />
        <KpiTile icon={TriangleAlert} tone="amber" label={t('assistantLearning.signals.failures')} value={format.integer(signals.failures)} />
        <KpiTile icon={LifeBuoy} tone="azure" label={t('assistantLearning.signals.handoffs')} value={format.integer(signals.handoffs)} />
        <KpiTile icon={CircleCheck} tone="green" label={t('assistantLearning.signals.cardsConfirmed')} value={format.integer(signals.cardsConfirmed)} />
        <KpiTile icon={CircleX} tone="slate" label={t('assistantLearning.signals.cardsDismissed')} value={format.integer(signals.cardsDismissed)} />
      </div>
    </section>
  )
}

/**
 * Câu yếu gần nhất (tối đa 50, mới nhất trước). Mỗi dòng: loại, lý do, kênh, giờ, câu hỏi và — chỉ khi máy chủ có chữ trả lời (kênh công khai) — câu
 * Lumo đã trả lời. Câu hỏi trong ứng dụng chỉ có câu hỏi. Chữ là chữ thường, giữ xuống dòng, không HTML hay liên kết.
 */
export function WeakAnswers({ signals }: { signals: Signals }) {
  const t = useT()
  return (
    <section aria-labelledby="assistant-learning-weak" className="relative flex-none overflow-hidden rounded-lg border border-border bg-bg">
      <div className="flex flex-col gap-1 border-b border-border px-4 py-3">
        <h2 id="assistant-learning-weak" className="font-display text-h3 font-bold text-ink-strong">{t('assistantLearning.weak.title')}</h2>
        <p className="text-small text-ink-3">{t('assistantLearning.weak.description')}</p>
      </div>
      {signals.weak.length === 0 ? (
        <p className="px-4 py-8 text-center text-body text-ink-3">{t('assistantLearning.weak.empty', { days: signals.days })}</p>
      ) : (
        <ul className="divide-y divide-border">
          {signals.weak.map((row, index) => (
            <li key={`${row.at}-${index}`}><WeakRow row={row} /></li>
          ))}
        </ul>
      )}
    </section>
  )
}

function WeakRow({ row }: { row: WeakSignal }) {
  const t = useT()
  const format = useFormat()
  const at = Date.parse(row.at)
  return (
    <div className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={row.kind === null ? 'neutral' : KIND_TONE[row.kind]} dot>
          {t(`assistantLearning.weak.kinds.${row.kind ?? 'unknown'}`)}
        </Badge>
        {row.reason === null ? null : (
          <span className="text-small text-ink-2">{t('assistantLearning.weak.reason', { reason: t(`assistant.feedback.reasons.${row.reason}`) })}</span>
        )}
        <Badge tone="cyan">{t(`assistantLearning.weak.channels.${row.channel}`)}</Badge>
        {Number.isNaN(at) ? null : (
          <span className="ml-auto font-mono text-caption text-ink-3">
            {t('assistantLearning.weak.at', { date: format.date(new Date(at)), time: format.time(new Date(at)) })}
          </span>
        )}
      </div>
      <p className="text-body whitespace-pre-wrap break-words text-ink-1">
        <span className="font-semibold text-ink-2">{t('assistantLearning.weak.question')}: </span>
        {row.question}
      </p>
      {row.reply === null ? null : (
        <p className="text-body whitespace-pre-wrap break-words text-ink-2">
          <span className="font-semibold">{t('assistantLearning.weak.reply')}: </span>
          {row.reply}
        </p>
      )}
    </div>
  )
}
