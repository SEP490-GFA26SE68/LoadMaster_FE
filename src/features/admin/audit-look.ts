import {
  Boxes,
  ClipboardCheck,
  ClipboardList,
  Container,
  Hand,
  KeyRound,
  MapPin,
  Package,
  QrCode,
  Route,
  Shapes,
  Truck,
  UserRound,
  TriangleAlert,
  Wallet,
  Building2,
  LifeBuoy,
  Mail,
  Coins,
  type LucideIcon,
} from 'lucide-react'
import type { KpiTone } from '@/components/KpiTile'
import { auditGroup, type AuditAction, type AuditGroup } from '@/lib/mock-db'

/** Icon nói hành động thuộc việc gì: một icon cho mỗi nhóm của bộ lọc "Nhóm hành động". */
const GROUP_ICON: Record<AuditGroup, LucideIcon> = {
  auth: KeyRound,
  vehicle: Truck,
  trip: Route,
  optimization: Boxes,
  revision: ClipboardCheck,
  loading: Package,
  delivery: MapPin,
  user: UserRound,
  packageType: Shapes,
  package: QrCode,
  requirement: ClipboardList,
  vehicleType: Container,
  manualConfirm: Hand,
  exception: TriangleAlert,
  subscription: Wallet,
  credit: Coins,
  company: Building2,
  ticket: LifeBuoy,
  contact: Mail,
}

/**
 * Tint của **chuông thông báo** (bảng nhật ký không dùng: ở đó icon xám, xem `isRemovalAction`). Tint nói hành động có nghĩa gì, theo
 * nghĩa cố định của AGENTS mục 4 — không mượn màu của nhóm: xanh dương = việc vận hành,
 * xanh lá = xong / sẵn sàng, hổ phách = cần người xem lại, xanh lam = kết quả phân tích (tối ưu), xám = ngữ cảnh (phiên, tài khoản,
 * xoá bản ghi). Khai theo từng mã nên thêm mã vào kho mà chưa chọn tint là lỗi kiểu.
 */
const ACTION_TONE: Record<AuditAction, KpiTone> = {
  'auth.signedIn': 'slate',
  'auth.signedOut': 'slate',
  'auth.signInFailed': 'amber',
  'vehicle.created': 'blue',
  'vehicle.updated': 'blue',
  'vehicle.deleted': 'slate',
  'vehicle.retired': 'slate',
  'vehicle.maintenanceOn': 'amber',
  'vehicle.maintenanceOff': 'green',
  'trip.created': 'blue',
  'trip.updated': 'blue',
  'trip.cancelled': 'amber',
  'trip.packagesAdded': 'blue',
  'trip.packageRemoved': 'amber',
  'trip.segregationOverridden': 'amber',
  'trip.routeOptimized': 'azure',
  'trip.stopOrderConfirmed': 'azure',
  'trip.vehicleChanged': 'blue',
  'trip.rerouted': 'azure',
  'trip.stopsReordered': 'azure',
  'optimization.saved': 'azure',
  'revision.approved': 'green',
  'loading.started': 'blue',
  'loading.shortageReported': 'amber',
  'loading.shortageKept': 'blue',
  'loading.shortageDropped': 'amber',
  'loading.damaged': 'amber',
  'loading.completed': 'green',
  'delivery.started': 'blue',
  'delivery.arrived': 'blue',
  'delivery.issue': 'amber',
  'delivery.stopCompleted': 'green',
  'delivery.completed': 'green',
  'delivery.etaRisk': 'amber',
  'user.created': 'slate',
  'user.updated': 'slate',
  'user.locked': 'amber',
  'user.unlocked': 'slate',
  'user.deleted': 'slate',
  'user.passwordReset': 'slate',
  'user.passwordChanged': 'slate',
  'user.profileUpdated': 'slate',
  'packageType.created': 'blue',
  'packageType.updated': 'blue',
  'packageType.deleted': 'slate',
  'package.created': 'blue',
  'package.importConfirmed': 'blue',
  'package.updated': 'blue',
  'package.statusChanged': 'blue',
  'package.flagged': 'amber',
  'package.flagCleared': 'slate',
  'package.found': 'green',
  'requirement.created': 'blue',
  'requirement.updated': 'blue',
  'requirement.deleted': 'amber',
  'requirement.assigned': 'blue',
  'requirement.unassigned': 'amber',
  'optimization.failed': 'amber',
  'vehicleType.created': 'blue',
  'vehicleType.updated': 'blue',
  'vehicleType.deleted': 'slate',
  'vehicleType.assigned': 'blue',
  'manualConfirm.requested': 'amber',
  'manualConfirm.approved': 'green',
  'manualConfirm.rejected': 'amber',
  'exception.reported': 'amber',
  'exception.escalated': 'amber',
  'exception.resolved': 'green',
  'exception.deadlineRenegotiated': 'blue',
  'subscription.subscribed': 'green',
  'subscription.renewed': 'green',
  'subscription.cancelled': 'amber',
  'subscription.expired': 'amber',
  'credit.purchased': 'green',
  'credit.lowBalance': 'amber',
  'company.created': 'green',
  'company.updated': 'blue',
  'ticket.created': 'blue',
  'ticket.replied': 'blue',
  'ticket.statusChanged': 'green',
  // Khách mới gửi là việc chờ người nhận; cập nhật là việc vận hành
  'contact.received': 'amber',
  'contact.updated': 'blue',
}

/** Việc xoá, khoá, huỷ — mã của kho mẫu và mã của máy chủ: icon đỏ ở bảng nhật ký, mọi hành động khác icon xám. */
const REMOVAL_ACTIONS: ReadonlySet<string> = new Set([
  'vehicle.deleted', 'vehicleType.deleted', 'packageType.deleted', 'requirement.deleted', 'user.deleted', 'user.locked', 'trip.cancelled',
  'subscription.cancelled',
  'TRIP_CANCELLED', 'USER_LOCKED', 'USER_DELETED',
])

export function isRemovalAction(code: string): boolean {
  return REMOVAL_ACTIONS.has(code)
}

/** Icon (theo nhóm) và tint (theo nghĩa) của một mã hành động nhật ký. */
export function auditActionLook(action: AuditAction): { icon: LucideIcon; tone: KpiTone } {
  return { icon: GROUP_ICON[auditGroup(action)], tone: ACTION_TONE[action] }
}

/**
 * Chữ tắt trên ô đại diện của người làm: chữ đầu của hai tiếng cuối (tên đệm + tên — tên người Việt đứng cuối), viết hoa, giữ dấu.
 * Chuẩn hoá NFC trước để chữ có dấu rời vẫn là một ký tự.
 */
export function actorInitials(fullName: string): string {
  const words = fullName.normalize('NFC').trim().split(/\s+/).filter((word) => /^\p{L}/u.test(word))
  return words.slice(-2).map((word) => [...word][0] ?? '').join('').toLocaleUpperCase('vi')
}
