import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from '@/features/auth/AuthProvider'
import { landingPath } from '@/features/auth/landing'
import { usesBackend, type BackendFeature } from '@/lib/backend-config'

/**
 * Màn chỉ có khi nhóm `feature` nối máy chủ, cùng nhóm với `NavScreen.backend` của mục điều hướng: ở kho mẫu, mở thẳng đường dẫn thì về
 * màn chính của vai trò thay vì dừng ở một màn không làm được gì.
 */
export function ServerOnly({ feature, children }: { feature: BackendFeature; children: ReactNode }) {
  const { user } = useAuth()
  if (!usesBackend(feature)) return <Navigate to={user ? landingPath(user.role) : '/'} replace />
  return children
}
