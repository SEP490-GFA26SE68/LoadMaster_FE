import { chunkLoader } from '@/lib/chunk-loader'

/** Mã của "Chạy giả định": kịch bản, đồng hồ, cảnh, thanh chạy (`drive-module.ts`). */
export type DriveKit = typeof import('./drive-module')

/** Gói riêng, chỉ tải khi người xem rê chuột hay đưa focus tới nút "Chạy giả định" — mở Planner không phải tải thêm gì. */
export const driveChunk = chunkLoader(() => import('./drive-module'))
