import { TriangleAlert } from 'lucide-react'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import { can } from '@/features/auth/permissions'
import { dataErrorMessage, useFormat, useT, type TFunction } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { resultUnknown, type ProposalResult, type ProposalRun } from './assistant-proposal'
import { CHAT_TOUCH } from './AssistantChips'
import { ACTION_KEY, CARD_PERMISSIONS, clipText, type ActionCard } from './cards/card-types'
import { CardDetails } from './cards/CardDetails'
import { CardButtons, CardFrame, CardStatus, CardTripLink } from './cards/CardFrame'
import { useConfirmCard } from './cards/useConfirmCard'

/**
 * Dòng kết quả của thẻ đã xong. Kết quả **chưa biết** — mất mạng, hết giờ chờ, 502 / 503 / 504 không kèm mã nghiệp vụ (`resultUnknown`: lời gọi có thể đã chạy xong), hay việc chạy bị cắt trước khi có kết quả (đăng xuất giữa lúc
 * chờ) — thì thẻ nói thẳng điều đó; lỗi khác nói lý do bằng câu của app.
 */
function resultLine(card: ActionCard, result: ProposalResult | undefined, t: TFunction): string {
  if (result?.ok === true) return t(`assistant.card.done.${card.type}`, { trip: clipText(card.tripCode) })
  if (result === undefined || resultUnknown(result.error)) return t('assistant.card.unknown')
  return t('assistant.card.failed', { message: dataErrorMessage(result.error, t) })
}

/**
 * Thẻ một việc của một câu trả lời (`AiAnswer`): tối ưu tuyến, duyệt tuyến, duyệt phương án xếp hàng, duyệt tài xế. Cùng khung với thẻ đưa yêu cầu vào chuyến (`CardFrame`): tiêu đề theo loại thẻ, dòng nhỏ
 * tên chuyến và "Soạn lúc {giờ}", rồi — khi còn chờ bấm hay đang chạy — các dòng chi tiết (`CardDetails`), một câu cảnh báo theo `warning` (kèm biểu tượng cảnh báo vàng), dòng credit khi máy chủ nói, và
 * "Bước tiếp: …" khi máy chủ có định dẫn tiếp (còn hiện sau khi xong thành công, vì người dùng ở lại với thẻ). **Chưa bấm thì chưa gửi gì**: hai nút Xác nhận (chữ theo loại; chỉ khi người dùng có quyền của màn
 * tương ứng — `CARD_PERMISSIONS`; không có quyền thì thẻ chỉ có "Bỏ qua" kèm một dòng nói lý do) và "Bỏ qua". Bấm thì nút biến mất, focus chuyển vào vùng trò chuyện (`onAct`) — trừ khi Planner đang Chỉnh
 * sửa hay có bản chỉnh chưa duyệt và thẻ làm phương án xếp hàng lỗi thời: khi đó không gửi gì, vùng `status` nói lý do và nói lại ở mỗi lần bấm. Kết quả hiện ở vùng `status`: đang chạy, đã xong,
 * hay lý do lỗi bằng câu của app (`dataErrorMessage`, không bao giờ chữ thô của máy chủ). Mất mạng, hết giờ chờ, 502 / 503 / 504 không kèm mã nghiệp vụ — và việc chạy bị cắt giữa chừng — là kết quả **chưa biết**: thẻ nói thẳng điều đó và dặn kiểm tra
 * chuyến trước khi bấm lại. Xong mà màn chưa tự mở chuyến thì có nút "Mở chuyến". Việc chạy xem `useConfirmCard`.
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
  const { confirm, dismiss, editsBlocked } = useConfirmCard(entryId, card, onLeave)
  const { status } = run
  const result = run.results[ACTION_KEY]
  const waiting = status === 'open' || status === 'running'
  const succeeded = status === 'done' && result?.ok === true

  return (
    <CardFrame title={t(`assistant.card.title.${card.type}`, { trip: card.tripCode })} tripName={card.tripName} preparedAt={preparedAt} status={status}>
      {waiting ? <CardDetails details={card.details} /> : null}
      {waiting && card.warning !== null ? (
        <p className={cn('m-0 mt-2 flex items-start gap-2 text-small text-ink-1', CHAT_TOUCH)}>
          <TriangleAlert aria-hidden className="mt-0.5 size-4 flex-none text-amber-700" />
          {t(`assistant.card.warnings.${card.warning}`)}
        </p>
      ) : null}
      {waiting && card.creditCost !== null ? (
        <p className={cn('m-0 mt-2 text-small text-ink-3', CHAT_TOUCH)}>
          {card.creditBalance === null ? t('assistant.card.credit', { count: card.creditCost }) : t('optimization.credit.usage', { count: card.creditCost, left: card.creditBalance })}
        </p>
      ) : null}
      {(waiting || succeeded) && card.nextSteps.length > 0 ? (
        <p className={cn('m-0 mt-2 text-small text-ink-3', CHAT_TOUCH)}>
          {t('assistant.card.nextSteps', { steps: format.list(card.nextSteps.map((step) => t(`assistant.card.steps.${step}`))) })}
        </p>
      ) : null}
      {status === 'open' && !allowed ? <p className={cn('m-0 mt-2 text-small text-ink-3', CHAT_TOUCH)}>{t('assistant.card.noPermission')}</p> : null}
      {status === 'open' ? (
        <CardButtons confirmLabel={t(`assistant.card.confirm.${card.type}`)} canConfirm={allowed} onConfirm={confirm} onDismiss={dismiss} onAct={onAct} />
      ) : null}
      <CardStatus status={status} running={t(`assistant.card.running.${card.type}`)}>
        {/* `key` đổi theo số lần bấm bị chặn: bấm lại khi vẫn bị chặn thì chữ y hệt, nên mỗi lần bấm là một phần tử mới để vùng `status` có thay đổi cho trình đọc màn hình (chưa thử với trình đọc thật) */}
        {status === 'open' && editsBlocked > 0 ? <p key={editsBlocked} className="m-0 mt-2 font-medium">{t('assistant.proposal.editsPending')}</p> : null}
        {status === 'done' ? <p className="m-0 mt-2 break-words font-medium">{resultLine(card, result, t)}</p> : null}
      </CardStatus>
      <CardTripLink trip={card} status={status} onNavigate={onNavigate} />
    </CardFrame>
  )
}
