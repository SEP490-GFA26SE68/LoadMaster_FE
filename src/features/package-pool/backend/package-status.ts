import type { TFunction } from '@/lib/i18n'
import type { CargoPackage } from './packages-api'

/**
 * Tên trạng thái kiện của máy chủ, cùng bộ chữ với kho mẫu (`common.packageStatuses`) để một trạng thái chỉ có một tên trên mọi màn. "Đã huỷ"
 * chỉ máy chủ có.
 */
const COMMON_STATUS = {
  PENDING: 'IMPORTED',
  PLANNED: 'ASSIGNED',
  LOADED: 'LOADED',
  DELIVERED: 'DELIVERED',
  RETURNED: 'RETURNED',
} as const

export function packageStatusLabel(status: CargoPackage['status'], t: TFunction): string {
  return status === 'CANCELLED' ? t('sourcing.server.cancelled') : t(`common.packageStatuses.${COMMON_STATUS[status]}`)
}
