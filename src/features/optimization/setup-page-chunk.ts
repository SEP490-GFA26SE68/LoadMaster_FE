import type { ComponentType } from 'react'
import { TRIPS_CAPABILITIES } from '@/features/trips/trips-capabilities'

/**
 * Gói của màn Thiết lập tối ưu theo nguồn dữ liệu, cho `lazy()` của bảng route. Nối máy chủ thì tải thẳng bản máy chủ: người dùng thật
 * không tải form thiết lập, bảng lần chạy và thư viện chỉ kho mẫu cần. `OptimizationSetupPage` vẫn tự chọn bản khi được vẽ thẳng.
 */
export function loadOptimizationSetupPage(): Promise<{ default: ComponentType }> {
  return TRIPS_CAPABILITIES.backend
    ? import('./BackendOptimizationSetupPage').then((m) => ({ default: m.BackendOptimizationSetupRoute }))
    : import('./OptimizationSetupPage').then((m) => ({ default: m.OptimizationSetupPage }))
}
