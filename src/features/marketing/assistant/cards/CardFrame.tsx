import { ArrowRight } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { canOpenRoute } from '@/app/route-access'
import { Button } from '@/components/ui/Button'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import { can } from '@/features/auth/permissions'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { openableLinks } from '../assistant-links'
import { proposalOnTripScreen, proposalTripPath, type AssistantProposal, type ProposalRun } from '../assistant-proposal'
import { ACTION, CHAT_TOUCH } from '../AssistantChips'
import { clipText } from './card-types'

/**
 * Những mảnh chung của mọi thẻ trong cuộc trò chuyện — thẻ đưa yêu cầu giao vào chuyến (`AssistantProposalCard`) và thẻ một việc (`AssistantActionCard`): khung có nhãn
 * với dòng tên chuyến, hàng nút Xác nhận / Bỏ qua, vùng `status` và nút "Mở chuyến". Mỗi thẻ chỉ lo phần ruột của mình.
 */

/**
 * Khung của thẻ: một nhóm có nhãn, tiêu đề là `title`; ngay dưới là một dòng nhỏ tên chuyến (khi có) và "Soạn lúc {giờ}" — lúc câu trả lời mang thẻ về tới app, chỉ khi thẻ còn chờ
 * bấm hay đang chạy (mốc hỏng thì không nói: `format.time` ném lỗi với ngày sai). Tiêu đề và tên chuyến là chữ của máy chủ nên bị cắt ở 200 ký tự (`clipText`) và ngắt chữ dài (`break-words`).
 */
export function CardFrame({ title, tripName, preparedAt, status, children }: {
  title: string
  /** `''` là không có tên. */
  tripName: string
  /** Lúc câu trả lời mang thẻ về tới app (mốc ISO, `AssistantEntry.preparedAt`). */
  preparedAt: string
  status: ProposalRun['status']
  children: ReactNode
}) {
  const t = useT()
  const format = useFormat()
  const titleId = useId()
  const showPrepared = (status === 'open' || status === 'running') && !Number.isNaN(Date.parse(preparedAt))
  return (
    <div role="group" aria-labelledby={titleId} className="flex flex-col rounded-md border border-line-soft bg-bg p-3">
      <p id={titleId} className="m-0 break-words font-semibold text-ink-strong">
        {clipText(title)}
      </p>
      {tripName === '' && !showPrepared ? null : (
        <p className={cn('m-0 flex flex-wrap gap-x-3 text-small text-ink-3 tabular-nums', CHAT_TOUCH)}>
          {/* `min-w-0`: `break-words` không co một phần tử flex dưới độ rộng của một chữ liền dài 200 ký tự */}
          {tripName === '' ? null : <span className="min-w-0 break-words">{clipText(tripName)}</span>}
          {showPrepared ? <span>{t('assistant.proposal.preparedAt', { time: format.time(preparedAt) })}</span> : null}
        </p>
      )}
      {children}
    </div>
  )
}

/**
 * Hàng nút của thẻ còn mở: "Bỏ qua" luôn có; nút Xác nhận (chữ `confirmLabel`) chỉ khi `canConfirm` — người dùng có quyền của màn tương ứng. Bấm một nút thì `onAct` (focus về vùng
 * trò chuyện để Esc vẫn đóng khung); `onConfirm` trả `false` khi chưa gửi gì (bị chặn), khi đó thẻ giữ nguyên và không gọi `onAct`.
 */
export function CardButtons({ confirmLabel, canConfirm, onConfirm, onDismiss, onAct }: {
  confirmLabel: string
  canConfirm: boolean
  onConfirm: () => boolean
  onDismiss: () => void
  onAct?: () => void
}) {
  const t = useT()
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {canConfirm ? (
        <Button type="button" size="sm" className={ACTION} onClick={() => { if (onConfirm()) onAct?.() }}>
          {confirmLabel}
        </Button>
      ) : null}
      <Button type="button" variant="ghost" size="sm" className={ACTION} onClick={() => { onDismiss(); onAct?.() }}>
        {t('assistant.proposal.dismiss')}
      </Button>
    </div>
  )
}

/**
 * Vùng `status` của thẻ — luôn có mặt (rỗng khi chưa bấm) để trình đọc màn hình đọc lên khi chữ vào: dòng đang chạy (`running`), dòng "Đã bỏ qua đề xuất này." khi bấm Bỏ qua, và `children`
 * (lý do bị chặn, kết quả — riêng từng thẻ).
 */
export function CardStatus({ status, running, children }: { status: ProposalRun['status']; running: string; children?: ReactNode }) {
  const t = useT()
  return (
    <div role="status">
      {status === 'running' ? <p className="m-0 mt-2 font-medium">{running}</p> : null}
      {children}
      {status === 'dismissed' ? <p className="m-0 mt-2">{t('assistant.proposal.dismissed')}</p> : null}
    </div>
  )
}

/**
 * Nút "Mở chuyến" của thẻ đã xong mà màn chưa tự mở chuyến: liên kết qua cùng bước kiểm vai trò và route như mọi liên kết của câu trả lời; ở đúng màn chuyến rồi (`proposalOnTripScreen`) thì
 * không có. Vùng bọc `aria-live="off"` như nhóm liên kết của câu cũ: vùng `log` đã đọc dòng kết quả, không đọc lại nút.
 */
export function CardTripLink({ trip, status, onNavigate }: { trip: Pick<AssistantProposal, 'tripId' | 'tripCode'>; status: ProposalRun['status']; onNavigate?: () => void }) {
  const t = useT()
  const { pathname } = useLocation()
  if (status !== 'done' || proposalOnTripScreen(trip, pathname)) return null
  return <CardLink to={proposalTripPath(trip)} label={t('assistant.proposal.open')} onNavigate={onNavigate} />
}

/** Màn Thiết lập tối ưu của chuyến (`/chuyen/{mã chuyến}/toi-uu`) — nơi nối tiếp lần chạy tối ưu 3D đã bắt đầu từ thẻ. */
const setupPath = (trip: Pick<AssistantProposal, 'tripCode'>): string => `${proposalTripPath(trip)}/toi-uu`

/** Đang ở màn Thiết lập tối ưu của chuyến này: `/chuyen/{mã số}/toi-uu` hay `/chuyen/{mã chuyến}/toi-uu` (mã chuyến không phân biệt hoa thường). */
function onSetupScreen({ tripId, tripCode }: Pick<AssistantProposal, 'tripId' | 'tripCode'>, pathname: string): boolean {
  const segment = /^\/chuyen\/([^/]+)\/toi-uu\/?$/.exec(pathname)?.[1]
  if (segment === undefined) return false
  let decoded = segment
  try {
    decoded = decodeURIComponent(segment)
  } catch {
    // đoạn đường dẫn hỏng: so nguyên văn, sẽ không khớp mã nào
  }
  return decoded === tripId || decoded.trim().toUpperCase() === tripCode.trim().toUpperCase()
}

/**
 * Nút "Xem tiến độ" của thẻ chạy tối ưu 3D: mở màn Thiết lập tối ưu của chuyến, nơi biết nối tiếp đúng lần chạy của thẻ (cùng khoá, cùng job — không tạo lần chạy thứ hai). Ở đúng màn đó rồi thì không có.
 * Cùng bước kiểm vai trò và route như mọi liên kết của câu trả lời.
 */
export function CardProgressLink({ trip, onNavigate }: { trip: Pick<AssistantProposal, 'tripId' | 'tripCode'>; onNavigate?: () => void }) {
  const t = useT()
  const { pathname } = useLocation()
  if (onSetupScreen(trip, pathname)) return null
  return <CardLink to={setupPath(trip)} label={t('assistant.card.viewProgress')} onNavigate={onNavigate} />
}

/** Nút liên kết của thẻ, qua cùng bước kiểm vai trò và route như mọi liên kết của câu trả lời; vùng bọc `aria-live="off"`: vùng `log` đã đọc dòng kết quả, không đọc lại nút. */
function CardLink({ to, label, onNavigate }: { to: string; label: string; onNavigate?: () => void }) {
  const role = useAuthSafe()?.user?.role
  const [link] = openableLinks([{ label, to }], (path) => canOpenRoute(path, (permission) => can(role, permission)))
  if (link === undefined) return null
  return (
    <div className="mt-2 flex" aria-live="off">
      <Button asChild variant="secondary" size="sm" className={ACTION}>
        <Link to={link.to} onClick={onNavigate}>
          {link.label}
          <ArrowRight aria-hidden />
        </Link>
      </Button>
    </div>
  )
}
