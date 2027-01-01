import { createContext, useContext, useMemo } from 'react'
import { Color, type Texture } from 'three'

/** Ảnh studio đã lọc cho vật liệu của xe; `null` là không có (tier thấp, màn khác Planner). */
export const VehicleEnvContext = createContext<Texture | null>(null)

/** Tier thấp: sơn, kính và bánh xe vẽ bằng Lambert (`VehiclePaint`, `RimMaterial`). */
export const VehicleMatteContext = createContext(false)

/** Màu nhân thêm vào màu đỉnh khi bỏ ánh kim: vật liệu chuẩn chỉ tán xạ phần `1 - metalness` của màu sơn. */
export const matteShade = (metalness: number) => new Color().setScalar(1 - metalness)

/** Thuộc tính phản chiếu cho một `meshStandardMaterial` của xe. `intensity`: sơn, kính cao; cao su, thép gầm thấp. */
export function useVehicleEnv() {
  const envMap = useContext(VehicleEnvContext)
  return useMemo(() => (intensity: number) => ({ envMap, envMapIntensity: intensity }), [envMap])
}
