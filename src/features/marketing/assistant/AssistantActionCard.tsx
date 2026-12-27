import { TriangleAlert } from 'lucide-react'
import { useId } from 'react'
import { useLocation } from 'react-router'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import { can } from '@/features/auth/permissions'
import { getBackendJobStatusKey } from '@/features/optimization/backend-job-status'
import { dataErrorMessage, useFormat, useT, type TFunction } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { resultUnknown, type ProposalRun } from './assistant-proposal'
import { CHAT_TOUCH } from './AssistantChips'
import { ACTION_KEY, CARD_PERMISSIONS, clipText, type ActionCard } from './cards/card-types'
import { CardDetails } from './cards/CardDetails'
import { CardButtons, CardFrame, CardProgressLink, CardStatus, CardTripLink } from './cards/CardFrame'
import { JobEndedError } from './cards/run-optimization'
import { RouteOrderPreview, useRouteOrder } from './cards/RouteOrderPreview'
import { onSetupScreen } from './cards/setup-screen'
import { useConfirmCard } from './cards/useConfirmCard'

/**
 * Dòng kết quả của thẻ đã xong. Kết quả **chưa biết** — mất mạng, hết giờ chờ, 502 / 503 / 504 không kèm mã nghiệp vụ (`resultUnknown`: lời gọi có thể đã chạy xong), hay việc chạy bị cắt trước khi có kết quả (đăng xuất giữa lúc
 * chờ) — thì thẻ nói thẳng điều đó; lỗi khác nói lý do bằng câu của app. Thẻ chạy tối ưu 3D thêm hai ca: lần chạy kết thúc không có phương án (`JobEndedError`) nói bằng chữ của trạng thái job, và ba kết thúc chưa biết
 * kết quả (`run.progress`: `long` · `pending` · `storage` mỗi cái một câu riêng, và `unknown` — lần tạo lần chạy chưa biết kết quả, kể cả phản hồi không có mã job, một lỗi thường chứ không phải `ApiError` — nói câu chung
 * `assistant.card.unknown`).
 */
function resultLine(card: ActionCard, run: ProposalRun, t: TFunction): string {
  const result = run.results[ACTION_KEY]
  if (result?.ok === true) return t(`assistant.card.done.${card.type}`, { trip: clipText(card.tripCode) })
  const phase = run.progress?.phase
  if (phase === 'unknown') return t('assistant.card.unknown')
  if (phase === 'long' || phase === 'pending' || phase === 'storage') return t(`assistant.card.run.${phase}`)
  if (result === undefined || resultUnknown(result.error)) return t('assistant.card.unknown')
  if (result.error instanceof JobEndedError) return t('assistant.card.failed', { message: t(getBackendJobStatusKey(result.error.status, result.error.failureCode)) })
  return t('assistant.card.failed', { message: dataErrorMessage(result.error, t) })
}

/**
 * Thẻ một việc của một câu trả lời (`AiAnswer`): tối ưu tuyến, duyệt tuyến, duyệt phương án xếp hàng, duyệt tài xế. Cùng khung với thẻ đưa yêu cầu vào chuyến (`CardFrame`): tiêu đề theo loại thẻ, dòng nhỏ
 * tên chuyến và "Soạn lúc {giờ}", rồi — khi còn chờ bấm hay đang chạy — các dòng chi tiết (`CardDetails`), một câu cảnh báo theo `warning` (kèm biểu tượng cảnh báo vàng), dòng credit khi máy chủ nói, và
 * "Bước tiếp: …" khi máy chủ có định dẫn tiếp (còn hiện sau khi xong thành công, vì người dùng ở lại với thẻ). **Chưa bấm thì chưa gửi gì**: hai nút Xác nhận (chữ theo loại; chỉ khi người dùng có quyền của màn
 * tương ứng — `CARD_PERMISSIONS`; không có quyền thì thẻ chỉ có "Bỏ qua" kèm một dòng nói lý do) và "Bỏ qua". Bấm thì nút biến mất, focus chuyển vào vùng trò chuyện (`onAct`) — trừ khi Planner đang Chỉnh
 * sửa hay có bản chỉnh chưa duyệt và thẻ làm phương án xếp hàng lỗi thời: khi đó không gửi gì, vùng `status` nói lý do và nói lại ở mỗi lần bấm. Kết quả hiện ở vùng `status`: đang chạy, đã xong,
 * hay lý do lỗi bằng câu của app (`dataErrorMessage`, không bao giờ chữ thô của máy chủ). Mất mạng, hết giờ chờ, 502 / 503 / 504 không kèm mã nghiệp vụ — và việc chạy bị cắt giữa chừng — là kết quả **chưa biết**: thẻ nói thẳng điều đó và dặn kiểm tra
 * chuyến trước khi bấm lại. Xong mà màn chưa tự mở chuyến thì có nút "Mở chuyến". Thẻ chạy tối ưu 3D ở **màn Thiết lập tối ưu của chính chuyến đó** không có nút Xác nhận, chỉ một dòng chỉ về nút của màn (tránh tính credit hai
 * lần). Thẻ duyệt tuyến đặt thứ tự điểm giao đang có cạnh thứ tự mới (`RouteOrderPreview`), nút Xác nhận mờ tới khi đọc xong. Việc chạy xem `useConfirmCard`.
 */
export function AssistantActionCard({ entryId, card, run, preparedAt, onNavigate, onLeave, onAct }: {
  entryId: number
  card: ActionCard
  run: ProposalRun
  /** Lúc câu trả lời mang thẻ về tới app (mốc ISO, `AssistantEntry.preparedAt`). */
  preparedAt: string
  /** Bấm "Mở chuyến": như bấm liên kết dưới câu trả lời (`AssistantLog.navigated`). */
  onNavigate?: () => void
  /** Dưới 768 px: đóng tờ phủ cả màn trước khi Lumo tự mở chuyến. */
  onLeave?: () => void
  /** Sau khi bấm một nút của thẻ. */
  onAct?: () => void
}) {
  const t = useT()
  const format = useFormat()
  const role = useAuthSafe()?.user?.role
  const allowed = can(role, CARD_PERMISSIONS[card.type])
  const { pathname } = useLocation()
  const { confirm, dismiss, editsBlocked, busyBlocked } = useConfirmCard(entryId, card, onLeave)
  const { status, progress } = run
  const result = run.results[ACTION_KEY]
  const waiting = status === 'open' || status === 'running'
  const orderNote = useId()
  const order = useRouteOrder(card, allowed && waiting)
  const succeeded = status === 'done' && result?.ok === true
  // Thẻ chạy tối ưu 3D: nút nói số credit của lần chạy (không có số thì chỉ "Chạy tối ưu"), dòng dưới nó là số dư; có việc theo dõi (job) thì thẻ chỉ lối tới màn Thiết lập tối ưu
  const optimization = card.type === 'RUN_OPTIMIZATION'
  // Màn Thiết lập tối ưu của chính chuyến này đang mở: nó chỉ đọc hành động lúc dựng nên không thấy lần chạy của thẻ, và nút "Chạy tối ưu" của nó vẫn bật — chạy ở đó, thẻ không có nút Xác nhận (tránh tính credit hai lần)
  const onSetup = optimization && onSetupScreen(card, pathname)
  const confirmLabel = optimization && card.creditCost !== null ? t('assistant.card.runCredit', { count: card.creditCost }) : t(`assistant.card.confirm.${card.type}`)
  const showCredit = optimization ? card.creditBalance !== null : card.creditCost !== null

  return (
    <CardFrame title={t(`assistant.card.title.${card.type}`, { trip: card.tripCode })} tripName={card.tripName} preparedAt={preparedAt} status={status}>
      {waiting ? <CardDetails details={card.details} /> : null}
      {order === null ? null : <RouteOrderPreview order={order} id={orderNote} />}
      {waiting && card.warning !== null ? (
        <p className={cn('m-0 mt-2 flex items-start gap-2 text-small text-ink-1', CHAT_TOUCH)}>
          <TriangleAlert aria-hidden className="mt-0.5 size-4 flex-none text-amber-700" />
          {t(`assistant.card.warnings.${card.warning}`)}
        </p>
      ) : null}
      {waiting && showCredit ? (
        <p className={cn('m-0 mt-2 text-small text-ink-3', CHAT_TOUCH)}>
          {optimization
            ? t('assistant.card.balance', { count: card.creditBalance ?? 0 })
            : card.creditBalance === null
              ? t('assistant.card.credit', { count: card.creditCost ?? 0 })
              : t('optimization.credit.usage', { count: card.creditCost ?? 0, left: card.creditBalance })}
        </p>
      ) : null}
      {(waiting || succeeded) && card.nextSteps.length > 0 ? (
        <p className={cn('m-0 mt-2 text-small text-ink-3', CHAT_TOUCH)}>
          {t('assistant.card.nextSteps', { steps: format.list(card.nextSteps.map((step) => t(`assistant.card.steps.${step}`))) })}
        </p>
      ) : null}
      {status === 'open' && !allowed ? <p className={cn('m-0 mt-2 text-small text-ink-3', CHAT_TOUCH)}>{t('assistant.card.noPermission')}</p> : null}
      {status === 'open' && allowed && onSetup ? <p className={cn('m-0 mt-2 text-small text-ink-3', CHAT_TOUCH)}>{t('assistant.card.run.onSetup')}</p> : null}
      {status === 'open' ? (
        <CardButtons confirmLabel={confirmLabel} canConfirm={allowed && !onSetup}
          confirmDisabled={order?.state === 'reading' || order?.state === 'outdated'} confirmNote={order === null ? undefined : orderNote}
          onConfirm={confirm} onDismiss={dismiss} onAct={onAct} />
      ) : null}
      <CardStatus status={status} running={t(`assistant.card.running.${card.type}`)}>
        {/* `key` đổi theo số lần bấm bị chặn: bấm lại khi vẫn bị chặn thì chữ y hệt, nên mỗi lần bấm là một phần tử mới để vùng `status` có thay đổi cho trình đọc màn hình (chưa thử với trình đọc thật) */}
        {status === 'open' && editsBlocked > 0 ? <p key={editsBlocked} className="m-0 mt-2 font-medium">{t('assistant.proposal.editsPending')}</p> : null}
        {status === 'open' && busyBlocked > 0 ? <p key={`busy-${busyBlocked}`} className="m-0 mt-2 font-medium">{t('assistant.card.run.busy')}</p> : null}
        {status === 'running' && progress?.phase === 'waiting' ? (
          <>
            {progress.attached ? <p className={cn('m-0 mt-1 text-small text-ink-3', CHAT_TOUCH)}>{t('assistant.card.run.attached')}</p> : null}
            <p className={cn('m-0 mt-1 text-small text-ink-3', CHAT_TOUCH)}>{t(getBackendJobStatusKey(progress.status))}</p>
          </>
        ) : null}
        {status === 'done' ? <p className="m-0 mt-2 break-words font-medium">{resultLine(card, run, t)}</p> : null}
        {/* Xếp được một phần (`PARTIAL`): có phương án để xem, nhưng không phải mọi kiện đã được xếp */}
        {succeeded && progress?.phase === 'waiting' && progress.status === 'PARTIAL' ? <p className={cn('m-0 mt-1 text-small text-ink-3', CHAT_TOUCH)}>{t(getBackendJobStatusKey('PARTIAL'))}</p> : null}
      </CardStatus>
      {optimization && (status === 'running' || (status === 'done' && !succeeded)) ? (
        <CardProgressLink trip={card} onNavigate={onNavigate} />
      ) : (
        <CardTripLink trip={card} status={status} onNavigate={onNavigate} />
      )}
    </CardFrame>
  )
}
