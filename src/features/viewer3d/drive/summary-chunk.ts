import { chunkLoader } from '@/lib/chunk-loader'

/** Bảng tổng kết chỉ hiện khi xe giao xong điểm cuối nên là gói riêng: tải lúc xe đã lăn bánh, không nằm trên đường từ cú bấm tới lúc chạy. */
export const driveSummaryChunk = chunkLoader(async () => (await import('./DriveSummary')).DriveSummary)
