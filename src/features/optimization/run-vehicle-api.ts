/**
 * Xe đang được tính của hộp chạy tối ưu: lòng thùng cho hình thùng xe, cấu hình cho ảnh các phương án ở cảnh kết. Hàm → endpoint:
 *   fetchRunVehicle → GET /api/vehicles/{id}/config
 * Đọc lỗi thì hình dùng tỉ lệ xe mẫu và không có vạch chiều dài — không báo lỗi thay cho cả hộp.
 */
import type { VehicleConfig } from '@/domain/models'
import { configVehicleOf, type BackendVehicleConfig } from '@/features/fleet/fleet-dto'
import { api } from '@/lib/api-client'

// GET /api/vehicles/{id}/config
export async function fetchRunVehicle(vehicleId: string): Promise<VehicleConfig> {
  return configVehicleOf(await api().get<BackendVehicleConfig>(`/api/vehicles/${encodeURIComponent(vehicleId)}/config`))
}
