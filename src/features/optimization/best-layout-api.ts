/**
 * Cách xếp tốt nhất **đang có** của một lần chạy chưa xong, để sân khấu của hộp chạy vẽ từng kiện thật. Hàm → endpoint:
 *   fetchBestLayout → GET /api/trips/optimization-jobs/{jobId}/best-layout (BE có sau công tắc, mặc định tắt)
 * Trạng thái job chỉ mang số thứ tự `layoutSeq`; gói này đọc riêng, một lần mỗi số. Máy chủ không gửi số đó thì không ai gọi hàm này.
 */
import { api } from '@/lib/api-client'
import { realLayoutOf, type RealLayout } from './run-stage/real-layout'

/** Mỗi kiện một hàng `[x, y, z, dài, rộng, cao, điểm giao]`: số nguyên 0,1 cm theo trục của phương án, kích thước đã xoay. */
type BackendBestLayout = { readonly layoutSeq?: number | null; readonly boxes?: unknown }

// GET /api/trips/optimization-jobs/{jobId}/best-layout
export async function fetchBestLayout(jobId: string): Promise<RealLayout | null> {
  const dto = await api().get<BackendBestLayout | null>(`/api/trips/optimization-jobs/${encodeURIComponent(jobId)}/best-layout`)
  return realLayoutOf(dto?.boxes)
}
