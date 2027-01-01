import { can } from '@/features/auth/permissions'
import type { Role } from '@/types/user'

/**
 * Backend capabilities verified against the merged Dispatcher endpoints.
 * CREATE remains explicit; manage/unassign preserve the newly integrated CRUD.
 */
export const REQUIREMENT_SERVER_SUPPORT = {
  create: true,
  manage: true,
  unassign: true,
} as const

/** Manager có thể lập yêu cầu từ kho công ty. Quyền sửa, xóa và gán chuyến được xét riêng. */
export function canCreateRequirement(role: Role | undefined) {
  return REQUIREMENT_SERVER_SUPPORT.create && (role === 'companyManager' || can(role, 'requirements.edit'))
}
