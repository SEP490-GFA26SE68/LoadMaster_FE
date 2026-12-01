import { Clipboard, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { LEARNING_DAYS, type LearningNotice } from './assistant-learning'
import { EvalCasesDialog } from './EvalCasesDialog'
import { useDraftMutation, useEvalCasesMutation, useIsDrafting, useSingleFlight } from './useAssistantLearning'

/**
 * Hai nút ở đầu màn.
 *
 * **Lumo soạn nháp từ câu yếu**: mô hình chạy lâu (client chờ tới 95 giây), nên nút tắt cả lúc chờ, **không tự gửi lại**, và bấm đúp chỉ gửi
 * một lượt (`useSingleFlight` đặt cờ ngay trong lần bấm; `useIsDrafting` giữ nút tắt cả khi màn mở lại giữa chừng). Xong thì báo số nháp mới và
 * đưa người dùng tới tab Nháp. Hai nút có hai khoá riêng: chép ca kiểm tra vẫn bấm được trong lúc Lumo soạn nháp.
 *
 * **Chép ca eval**: lấy `GET /eval-cases`, chép JSON vào bộ nhớ tạm; trình duyệt từ chối thì hiện JSON trong ô chỉ đọc để chép tay.
 */
export function LearningActions({ onNotice, onShowDrafts }: { onNotice: (notice: LearningNotice) => void; onShowDrafts: () => void }) {
  const t = useT()
  const draft = useDraftMutation()
  const drafting = useIsDrafting()
  const evalCases = useEvalCasesMutation()
  // Mỗi nút một khoá: dùng chung thì bấm "Chép ca eval" khi Lumo đang soạn nháp bị bỏ im lặng dù nút trông còn bấm được
  const draftFlight = useSingleFlight()
  const evalFlight = useSingleFlight()
  const [manual, setManual] = useState<{ json: string; count: number } | null>(null)

  async function handleDraft() {
    await draftFlight(async () => {
      try {
        const created = await draft.mutateAsync()
        if (created.length === 0) onNotice({ tone: 'info', text: t('assistantLearning.notice.draftNone', { days: LEARNING_DAYS }) })
        else {
          onShowDrafts()
          onNotice({ tone: 'info', text: t('assistantLearning.notice.draftDone', { count: created.length }) })
        }
      } catch (cause) {
        onNotice({ tone: 'danger', text: t('assistantLearning.notice.draftFailed', { reason: dataErrorMessage(cause, t) }) })
      }
    })
  }

  async function handleEval() {
    await evalFlight(async () => {
      let cases
      try {
        cases = await evalCases.mutateAsync()
      } catch (cause) {
        onNotice({ tone: 'danger', text: t('assistantLearning.notice.evalFailed', { reason: dataErrorMessage(cause, t) }) })
        return
      }
      if (cases.length === 0) {
        onNotice({ tone: 'info', text: t('assistantLearning.notice.evalNone') })
        return
      }
      const json = JSON.stringify(cases, null, 2)
      try {
        await navigator.clipboard.writeText(json)
        onNotice({ tone: 'info', text: t('assistantLearning.notice.evalCopied', { count: cases.length }) })
      } catch {
        setManual({ json, count: cases.length })
      }
    })
  }

  return (
    <>
      <Button type="button" variant="glass" loading={evalCases.isPending} onClick={() => void handleEval()}>
        <Clipboard strokeWidth={1.5} aria-hidden />
        {t('assistantLearning.actions.evalCopy')}
      </Button>
      <Button type="button" variant="primary" loading={drafting} onClick={() => void handleDraft()}>
        <Sparkles strokeWidth={1.5} aria-hidden />
        {t('assistantLearning.actions.draft')}
      </Button>
      {manual === null ? null : <EvalCasesDialog json={manual.json} count={manual.count} onClose={() => setManual(null)} />}
    </>
  )
}
