import { chunkLoader } from '@/lib/chunk-loader'

/**
 * Hộp chạy tối ưu (hình thùng xe, sóng tìm kiếm, cảnh kết) là gói tải riêng: màn mở nó tải sẵn lúc rảnh (`useRunDialog`), nên người chỉ
 * mở So sánh hay chỉ sửa thiết lập không phải tải và chạy mã của hộp cùng lúc với màn.
 */
export const backendRunDialogChunk = chunkLoader(() => import('./BackendRunDialog').then((module) => module.BackendRunDialog))

/** Cùng việc đó cho hộp chạy của kho mẫu. */
export const mockRunDialogChunk = chunkLoader(() => import('./OptimizationRunDialog').then((module) => module.OptimizationRunDialog))
