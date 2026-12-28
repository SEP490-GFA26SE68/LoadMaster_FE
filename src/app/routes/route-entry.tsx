import type { RouteObject } from 'react-router'
import type { Permission } from '@/features/auth/permissions'
import { RequirePermission } from '@/features/auth/RequirePermission'
import type { TFunction } from '@/lib/i18n'
import type { RouteHandle, TitleSource } from '../route-title'

/** Nhóm route cần một quyền (D-41): thiếu quyền thì màn 403 thay cho màn đích, tab mang tên màn 403. */
export function guarded(permission: Permission, children: RouteObject[]): RouteObject {
  return { element: <RequirePermission permission={permission} />, handle: { permission } satisfies RouteHandle, children }
}

/** Tên màn trên tab (nhánh `titles` của từ điển); màn có mã thì hàm đọc mã từ đường dẫn hoặc truy vấn. */
export function titled(title: (t: TFunction, source: TitleSource) => string): RouteHandle {
  return { title }
}

/** Mã trên đường dẫn (`:tripId`, `:vehicleId`): route khai đúng tên tham số nên khớp route là có mã. */
export const idParam = ({ params }: TitleSource, name: string) => ({ id: params[name] ?? '' })

/** Màn có mã trên truy vấn (`?chuyen=`): có mã thì kèm mã, chưa chọn thì tên chung. */
export function withSearchId(source: TitleSource, name: string, withId: (id: string) => string, plain: string): string {
  const id = source.search.get(name)
  return id ? withId(id) : plain
}
