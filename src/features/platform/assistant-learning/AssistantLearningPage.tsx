import { useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router'
import { Banner } from '@/components/Banner'
import { EmptyState } from '@/components/EmptyState'
import { PageHero } from '@/components/PageHero'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { useAuth } from '@/features/auth/AuthProvider'
import { landingPath } from '@/features/auth/landing'
import { isLearningUnavailable } from '@/features/marketing/assistant/assistant-api'
import { dataErrorMessage, useT } from '@/lib/i18n'
import type { KnowledgeTab, LearningNotice } from './assistant-learning'
import { ASSISTANT_LEARNING_ON_BACKEND } from './assistant-learning-api'
import { KnowledgeSection } from './KnowledgeSection'
import { LearningActions } from './LearningActions'
import { LearningKpis, WeakAnswers } from './LearningSignals'
import { useIsDrafting, useKnowledgeQuery, useLearningSignalsQuery } from './useAssistantLearning'

/**
 * Lumo học `/nen-tang/lumo-hoc` (`assistantLearning.manage`: quản trị hệ thống, hỗ trợ khách hàng): nhân viên xem câu Lumo trả lời yếu, cho Lumo
 * soạn nháp kiến thức từ đó, sửa, hỏi thử và duyệt. Chỉ có khi nhóm `assistant` nối máy chủ — kho mẫu không có bảng học (D-20): không có mục điều
 * hướng, mở thẳng đường dẫn thì về màn chính của vai trò, như số đếm xu hướng.
 */
export function AssistantLearningPage() {
  const { user } = useAuth()
  if (!ASSISTANT_LEARNING_ON_BACKEND) return <Navigate to={user ? landingPath(user.role) : '/'} replace />
  return <AssistantLearningScreen />
}

function AssistantLearningScreen() {
  const t = useT()
  const signals = useLearningSignalsQuery()
  const knowledge = useKnowledgeQuery()
  const drafting = useIsDrafting()
  const [tab, setTab] = useState<KnowledgeTab>('draft')
  const [notice, setNotice] = useState<LearningNotice | null>(null)
  const noticeRef = useRef<HTMLDivElement>(null)
  // Máy chủ chưa chạy V63: mọi endpoint trả cùng mã — một câu cho cả màn thay vì ba khung lỗi
  const unavailable = isLearningUnavailable(signals.error) || isLearningUnavailable(knowledge.error)

  // Duyệt, bỏ, gỡ làm nút vừa bấm biến mất (mục sang tab khác, hộp thoại đóng): đưa focus tới kết quả thay vì để rơi về body
  useEffect(() => {
    if (notice?.focus) noticeRef.current?.focus()
  }, [notice])

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHero
        title={t('assistantLearning.title')}
        description={t('pageHero.assistantLearning')}
        actions={unavailable ? null : <LearningActions onNotice={setNotice} onShowDrafts={() => setTab('draft')} />}
      />
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-shell py-6">
        {unavailable ? (
          <EmptyState mascot="empty" title={t('assistantLearning.unavailableTitle')} description={t('assistantLearning.unavailableDescription')} wide />
        ) : (
          <>
            <p className="flex-none text-small text-ink-3">{t('assistantLearning.privacy')}</p>
            {drafting ? <Banner tone="info">{t('assistantLearning.actions.drafting')}</Banner> : null}
            {notice === null ? null : (
              <div ref={noticeRef} tabIndex={-1} className="rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2">
                <Banner
                  tone={notice.tone}
                  role={notice.tone === 'info' ? 'status' : 'alert'}
                  action={<button type="button" className="rounded-sm underline focus-visible:outline-2 focus-visible:outline-offset-2" onClick={() => setNotice(null)}>{t('assistantLearning.dismiss')}</button>}
                >
                  {notice.text}
                </Banner>
              </div>
            )}
            <SignalsPart signals={signals} />
            <KnowledgePart knowledge={knowledge} tab={tab} onTabChange={setTab} onNotice={(next) => setNotice({ ...next, focus: true })} />
          </>
        )}
      </div>
    </div>
  )
}

type SignalsQuery = ReturnType<typeof useLearningSignalsQuery>
type KnowledgeQuery = ReturnType<typeof useKnowledgeQuery>

function Loading() {
  const t = useT()
  return <div role="status" aria-label={t('assistantLearning.loading')} className="flex h-24 flex-none items-center justify-center"><Spinner /></div>
}

function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const t = useT()
  return (
    <EmptyState
      mascot="error"
      compact
      title={t('assistantLearning.errorTitle')}
      description={dataErrorMessage(error, t)}
      action={<Button variant="secondary" onClick={onRetry}>{t('assistantLearning.retry')}</Button>}
    />
  )
}

/** Số liệu và câu yếu; lỗi hay chờ của phần này không chặn phần kiến thức bên dưới. */
function SignalsPart({ signals }: { signals: SignalsQuery }) {
  if (signals.isPending) return <Loading />
  if (signals.isError) return <LoadError error={signals.error} onRetry={() => void signals.refetch()} />
  return (
    <>
      <LearningKpis signals={signals.data} />
      <WeakAnswers signals={signals.data} />
    </>
  )
}

function KnowledgePart({ knowledge, tab, onTabChange, onNotice }: {
  knowledge: KnowledgeQuery
  tab: KnowledgeTab
  onTabChange: (tab: KnowledgeTab) => void
  onNotice: (notice: LearningNotice) => void
}) {
  if (knowledge.isPending) return <Loading />
  if (knowledge.isError) return <LoadError error={knowledge.error} onRetry={() => void knowledge.refetch()} />
  return <KnowledgeSection lists={knowledge.data} tab={tab} onTabChange={onTabChange} onNotice={onNotice} />
}
