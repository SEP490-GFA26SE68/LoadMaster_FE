import { chunkLoader } from '@/lib/chunk-loader'

/** Màn So sánh phương án, mở ngay sau lần chạy tối ưu: màn Thiết lập tối ưu tải sẵn lúc nghỉ. */
export const comparisonPageChunk = chunkLoader(() => import('@/features/trips/PlanComparisonPage').then((module) => module.PlanComparisonPage))
