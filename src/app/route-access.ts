import { isValidElement } from 'react'
import { matchRoutes } from 'react-router'
import type { Permission } from '@/features/auth/permissions'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { routes } from './App'
import { routeHandle } from './route-title'

/** Các route của bảng route thật khớp `path` (query và neo bị bỏ), từ gốc tới lá. */
function matchesOf(path: string) {
  const pathname = path.split(/[?#]/, 1)[0] ?? ''
  return matchRoutes(routes, pathname) ?? []
}

/**
 * Một đường dẫn trong **bảng route thật** của `App.tsx`: có màn thật không (không rơi vào route bắt mọi đường dẫn lạ) và các quyền
 * `guarded()` đòi trên đường tới màn đó. `role-routes.dom.test.tsx` và liên kết của trợ lý (`assistant-links.ts`) cùng đọc ở đây. Chỉ xét
 * phần đường dẫn: query và neo bị bỏ.
 */
export function routeAccess(path: string): { exists: boolean; permissions: Permission[] } {
  const matches = matchesOf(path)
  const leaf = matches.at(-1)?.route
  return {
    exists: leaf !== undefined && leaf.path !== '*',
    permissions: matches.flatMap(({ route }) => routeHandle(route.handle).permission ?? []),
  }
}

/**
 * `path` là **trang công khai** của bảng route thật: có màn và nằm ngoài `RequireAuth` (trang giới thiệu, Bảng giá, chính sách, đăng nhập…) —
 * nơi nút trợ lý là nút của khách, bề mặt `public`. Người đã đăng nhập đi tới đó là rời khung ứng dụng (`useAssistantChat`: Lumo không tự mở).
 * Đường dẫn không có màn (404) không phải trang công khai.
 */
export function isPublicRoute(path: string): boolean {
  if (!routeAccess(path).exists) return false
  return !matchesOf(path).some(({ route }) => isValidElement(route.element) && route.element.type === RequireAuth)
}

/** Người xem mở được `path`: route có thật và người xem giữ mọi quyền route đòi — không phải màn 404, không phải màn 403. */
export function canOpenRoute(path: string, allowed: (permission: Permission) => boolean): boolean {
  const { exists, permissions } = routeAccess(path)
  return exists && permissions.every(allowed)
}
