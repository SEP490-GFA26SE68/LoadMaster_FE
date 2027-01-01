import { parseVehicleBodyStyle, type VehicleBodyStyle } from '@/types/vehicle-body-style'

/** Tham số `?debug&…` của fixture đo. Tách khỏi chính fixture (`benchmark.mock.ts`) để màn đọc URL mà không mang fixture theo. */

export const BENCHMARK_COUNTS = [132, 300, 500, 1000] as const
export type BenchmarkCount = (typeof BENCHMARK_COUNTS)[number]

/** Chỉ kích hoạt trong debug; không thay dữ liệu nghiệp vụ. */
export function benchmarkCountFromSearch(search: string): BenchmarkCount | undefined {
  const params = new URLSearchParams(search)
  if (!params.has('debug')) return undefined
  const count = Number(params.get('packages'))
  return BENCHMARK_COUNTS.find((allowed) => allowed === count)
}

/** `?debug&packages=N&stops=1|4|8` (FE-5b-07): fixture có chừng đó điểm giao, để đo draw call không tăng theo số điểm giao. */
export const BENCHMARK_STOP_COUNTS = [1, 4, 8] as const
export type BenchmarkStopCount = (typeof BENCHMARK_STOP_COUNTS)[number]

export function benchmarkStopCountFromSearch(search: string): BenchmarkStopCount | undefined {
  const params = new URLSearchParams(search)
  if (!params.has('debug') || !params.has('stops')) return undefined
  const count = Number(params.get('stops'))
  return BENCHMARK_STOP_COUNTS.find((allowed) => allowed === count)
}

/**
 * `?debug&packages=N&body=<kiểu thân>` (bốn kiểu xe tải, bốn kiểu van): vẽ xe của fixture với kiểu thân đó, để đo draw call của từng
 * thân. Chỉ đổi hình xe minh hoạ (prop `vehicleBodyStyle`), không vào request hay kết quả.
 */
export function benchmarkBodyStyleFromSearch(search: string): VehicleBodyStyle | undefined {
  const params = new URLSearchParams(search)
  if (!params.has('debug')) return undefined
  return parseVehicleBodyStyle(params.get('body'))
}

export const BENCHMARK_OBSTACLE_COUNTS = [0, 1, 20] as const
export type BenchmarkObstacleCount = (typeof BENCHMARK_OBSTACLE_COUNTS)[number]

/** `?debug&packages=N&obstacles=0|1|20` — chỉ để đo draw call của vật cản (LM-033); thiếu `debug` thì bỏ qua. */
export function benchmarkObstacleCountFromSearch(search: string): BenchmarkObstacleCount | undefined {
  const params = new URLSearchParams(search)
  if (!params.has('debug') || !params.has('obstacles')) return undefined
  const count = Number(params.get('obstacles'))
  return BENCHMARK_OBSTACLE_COUNTS.find((allowed) => allowed === count)
}
