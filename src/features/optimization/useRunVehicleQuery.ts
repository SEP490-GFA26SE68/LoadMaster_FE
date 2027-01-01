import { useQuery } from '@tanstack/react-query'
import type { VehicleConfig } from '@/domain/models'
import { fetchRunVehicle } from './run-vehicle-api'

/** Xe đang được tính; `null` khi chưa biết xe, đang đọc, hay đọc lỗi. Đọc một lần: xe không đổi giữa lần chạy. */
export function useRunVehicle(vehicleId: string | null, enabled: boolean): VehicleConfig | null {
  const query = useQuery({
    queryKey: ['vehicles', vehicleId, 'run'],
    queryFn: () => fetchRunVehicle(vehicleId!),
    enabled: enabled && vehicleId !== null,
    staleTime: Infinity,
    retry: false,
  })
  return query.data ?? null
}
