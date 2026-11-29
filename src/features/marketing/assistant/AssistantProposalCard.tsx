import { ArrowRight, TriangleAlert } from 'lucide-react'
import { useId } from 'react'
import { Link, useLocation } from 'react-router'
import { canOpenRoute } from '@/app/route-access'
import { Button } from '@/components/ui/Button'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import { can } from '@/features/auth/permissions'
import { dataErrorMessage, useFormat, useT, type TFunction } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { openableLinks } from './assistant-links'
import { deadlineIso, notWaiting, proposalOnTripScreen, proposalTripPath, resultsOf, type AssistantProposal, type ProposalItem, type ProposalRun } from './assistant-proposal'
import { ACTION, CHAT_TOUCH } from './AssistantChips'
import { useConfirmProposal } from './useConfirmProposal'

/** Tên khách của một dòng; thiếu thì dấu gạch như hộp "Đưa yêu cầu vào chuyến". */
const customerOf = ({ customerName }: ProposalItem) => (customerName === '' ? '—' : customerName)

/** Tên một dòng ở chỗ báo lỗi / "chưa gửi": khách kèm điểm đến (nếu có), để hai yêu cầu của một khách vẫn phân biệt được. */
const lineName = (item: ProposalItem, t: TFunction) =>
  item.destination === '' ? customerOf(item) : t('assistant.proposal.lineName', { customer: customerOf(item), destination: item.destination })

/**
 * Lý do một yêu cầu không vào được, bằng câu của app (không bao giờ chữ thô của máy chủ). Yêu cầu không còn chờ xếp chuyến (`notWaiting`) có câu riêng của
 * thẻ; mọi lỗi khác nói bằng câu chung (`dataErrorMessage`), câu chung đó không đổi.
 */
const reasonOf = (error: unknown, t: TFunction) => (notWaiting(error) ? t('assistant.proposal.notWaiting') : dataErrorMessage(error, t))

/** Một yêu cầu trên thẻ: khách, điểm đến, hạn giao (giờ máy chủ là giờ Việt Nam) và số kiện. Thiếu tên khách thì dấu gạch như hộp "Đưa yêu cầu vào chuyến". */
function Line({ item }: { item: ProposalItem }) {
  const t = useT()
  const format = useFormat()
  const deadline = deadlineIso(item.deadline)
  return (
    <li className="flex flex-col">
      <span className="font-medium text-ink-strong">{customerOf(item)}</span>
      {item.destination === '' ? null : <span className="text-ink-2">{item.destination}</span>}
      <span className={cn('flex flex-wrap gap-x-3 text-small text-ink-3 tabular-nums', CHAT_TOUCH)}>
        <span>
          {deadline === null ? t('assistant.proposal.noDeadline') : t('assistant.proposal.deadline', { time: format.time(deadline), date: format.date(deadline) })}
        </span>
        <span>{t('common.packageCount', { count: item.packages })}</span>
      </span>
    </li>
  )
}

/**
 * Thẻ đề xuất "đưa N yêu cầu giao vào chuyến" của một câu trả lời (`AiAnswer`). Một nhóm có nhãn là tiêu đề của thẻ (mã chuyến); ngay dưới là một dòng nhỏ
 * tên chuyến (khi máy chủ gửi) và "Soạn lúc {giờ}" — lúc câu trả lời về tới app, chỉ khi thẻ còn chờ bấm hay đang chạy; từng yêu cầu một dòng; chuyến
 * có một câu cảnh báo khi còn mở hay đang chạy: chuyến đang Đã lập kế hoạch (`backToDraft`) thì nói chắc — thêm yêu cầu bỏ tuyến đã tối ưu, làm phương án xếp
 * hàng lỗi thời, đưa chuyến về Nháp, kèm biểu tượng cảnh báo; không thì nói "nếu", bằng chữ nhỏ không biểu tượng (thẻ soạn lúc chuyến còn Nháp vẫn có thể
 * được bấm sau khi chuyến đã Đã lập kế hoạch). **Chưa bấm thì chưa gửi gì**: hai nút "Xác nhận
 * đưa vào chuyến" (chỉ khi người dùng được sửa chuyến — quyền `trips.edit` như nút "Thêm yêu cầu giao" ở màn chuyến; không có quyền thì thẻ chỉ có
 * "Bỏ qua") và "Bỏ qua". Bấm thì nút biến mất, focus chuyển vào vùng trò chuyện (`onAct`, như các nút gợi ý của `AssistantLog`) để Esc vẫn đóng khung
 * — trừ khi Planner đang Chỉnh sửa hay có bản chỉnh chưa duyệt: khi đó không gửi gì, nút ở lại, vùng `status` nói lý do (`editsBlocked`) và nói lại ở mỗi lần bấm;
 * kết quả hiện ở vùng `status`: đang gửi, hay "Đã đưa 2/3 yêu cầu vào chuyến …" kèm lỗi của từng yêu cầu không vào được và, nếu việc chạy bị dừng
 * giữa chừng (đăng xuất, đổi người), từng yêu cầu "chưa gửi" — không có nút chạy tiếp —, hay "Đã bỏ qua". Xong
 * mà màn chưa tự mở chuyến thì có nút "Mở chuyến" — liên kết qua cùng bước kiểm vai trò và route như mọi liên kết của câu trả lời; ở đúng màn
 * chuyến rồi (`/chuyen/{mã số}` hay `/chuyen/{mã chuyến}`, `proposalOnTripScreen`) thì không có. Việc chạy xem `useConfirmProposal`.
 */
export function ProposalCard({ entryId, proposal, run, preparedAt, onNavigate, onLeave, onAct }: {
  entryId: number
  proposal: AssistantProposal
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
  const titleId = useId()
  const role = useAuthSafe()?.user?.role
  const { pathname } = useLocation()
  const { confirm, dismiss, editsBlocked } = useConfirmProposal(entryId, proposal, onLeave)
  const { status } = run
  // Giờ soạn chỉ có ích khi thẻ còn chờ bấm hay đang chạy; mốc hỏng thì không nói (`format.time` ném lỗi với ngày sai)
  const showPrepared = (status === 'open' || status === 'running') && !Number.isNaN(Date.parse(preparedAt))
  const tripPath = proposalTripPath(proposal)
  const [tripLink] = openableLinks([{ label: t('assistant.proposal.open'), to: tripPath }], (to) => canOpenRoute(to, (permission) => can(role, permission)))
  const { done, total, failed, unsent } = resultsOf(proposal, run)

  return (
    <div role="group" aria-labelledby={titleId} className="flex flex-col rounded-md border border-line-soft bg-bg p-3">
      <p id={titleId} className="m-0 font-semibold text-ink-strong">
        {t('assistant.proposal.title', { count: total, trip: proposal.tripCode })}
      </p>
      {proposal.tripName === '' && !showPrepared ? null : (
        <p className={cn('m-0 flex flex-wrap gap-x-3 text-small text-ink-3 tabular-nums', CHAT_TOUCH)}>
          {proposal.tripName === '' ? null : <span className="break-words">{proposal.tripName}</span>}
          {showPrepared ? <span>{t('assistant.proposal.preparedAt', { time: format.time(preparedAt) })}</span> : null}
        </p>
      )}
      {status === 'open' || status === 'running' ? (
        proposal.backToDraft ? (
          <p className={cn('m-0 mt-2 flex items-start gap-2 text-small text-ink-1', CHAT_TOUCH)}>
            <TriangleAlert aria-hidden className="mt-0.5 size-4 flex-none text-amber-700" />
            {t('assistant.proposal.backToDraft')}
          </p>
        ) : (
          <p className={cn('m-0 mt-2 text-small text-ink-3', CHAT_TOUCH)}>{t('assistant.proposal.mayBackToDraft')}</p>
        )
      ) : null}
      {status === 'open' || status === 'running' ? (
        <ul className="m-0 mt-2 flex list-none flex-col gap-2 p-0">
          {proposal.items.map((item) => <Line key={item.requirementId} item={item} />)}
        </ul>
      ) : null}
      {status === 'open' ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {can(role, 'trips.edit') ? (
            <Button type="button" size="sm" className={ACTION} onClick={() => { if (confirm()) onAct?.() }}>
              {t('assistant.proposal.confirm')}
            </Button>
          ) : null}
          <Button type="button" variant="ghost" size="sm" className={ACTION} onClick={() => { dismiss(); onAct?.() }}>
            {t('assistant.proposal.dismiss')}
          </Button>
        </div>
      ) : null}
      {/* Luôn có mặt (rỗng khi chưa bấm) để trình đọc màn hình đọc lên khi chữ vào */}
      <div role="status">
        {status === 'running' ? <p className="m-0 mt-2 font-medium">{t('assistant.proposal.running')}</p> : null}
        {/* `key` đổi theo số lần bấm bị chặn: bấm lại khi vẫn bị chặn thì chữ y hệt, nên mỗi lần bấm là một phần tử mới để vùng `status` có thay đổi cho trình đọc màn hình (chưa thử với trình đọc thật) */}
        {status === 'open' && editsBlocked > 0 ? <p key={editsBlocked} className="m-0 mt-2 font-medium">{t('assistant.proposal.editsPending')}</p> : null}
        {status === 'dismissed' ? <p className="m-0 mt-2">{t('assistant.proposal.dismissed')}</p> : null}
        {status === 'done' ? (
          <div className="mt-2 flex flex-col gap-1">
            <p className="m-0 font-medium">{t('assistant.proposal.done', { count: total, done, total, trip: proposal.tripCode })}</p>
            {failed.length === 0 && unsent.length === 0 ? null : (
              <ul className="m-0 flex list-disc flex-col gap-1 pl-5">
                {failed.map(({ item, error }) => (
                  <li key={item.requirementId}>
                    {t('assistant.proposal.lineFailed', { customer: lineName(item, t), message: reasonOf(error, t) })}
                  </li>
                ))}
                {unsent.map((item) => (
                  <li key={item.requirementId}>{t('assistant.proposal.lineUnsent', { customer: lineName(item, t) })}</li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </div>
      {status === 'done' && tripLink !== undefined && !proposalOnTripScreen(proposal, pathname) ? (
        // Như nhóm liên kết của câu trả lời cũ: vùng `log` đã đọc dòng kết quả, không đọc lại nút
        <div className="mt-2 flex" aria-live="off">
          <Button asChild variant="secondary" size="sm" className={ACTION}>
            <Link to={tripLink.to} onClick={onNavigate}>
              {tripLink.label}
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
      ) : null}
    </div>
  )
}
