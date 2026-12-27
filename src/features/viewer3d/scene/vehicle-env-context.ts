import { createContext, useContext, useMemo } from 'react'
import type { Texture } from 'three'

/** Ảnh studio đã lọc cho vật liệu của xe; `null` là không có (tier thấp, màn khác Planner). */
export const VehicleEnvContext = createContext<Texture | null>(null)

/** Thuộc tính phản chiếu cho một `meshStandardMaterial` của xe. `intensity`: sơn, kính cao; cao su, thép gầm thấp. */
export function useVehicleEnv() {
  const envMap = useContext(VehicleEnvContext)
  return useMemo(() => (intensity: number) => ({ envMap, envMapIntensity: intensity }), [envMap])
}
