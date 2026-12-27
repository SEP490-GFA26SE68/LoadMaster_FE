import { useContext, useMemo } from 'react'
import { FrontSide, type Side } from 'three'
import { matteShade, useVehicleEnv, VehicleMatteContext } from './vehicle-env-context'

/**
 * Vật liệu của mọi mảnh xe đặc tô màu ở đỉnh. Có ánh kim ở tier cao và vừa; tier thấp vẽ bằng Lambert (`VehicleMatteContext`): rẻ hơn hẳn
 * khi trình duyệt phải vẽ bằng bộ xử lý, và dùng chung shader với sân bãi nên bớt một shader. Lambert không có ánh kim nên phần sơn bị
 * ánh kim lấy đi (`metalness`) được trừ thẳng vào màu: xe không sáng bừng lên lúc hạ tier.
 */
export function VehiclePaint({ roughness, metalness = 0, reflect, side = FrontSide }: {
  roughness: number; metalness?: number; side?: Side
  /** Độ phản chiếu ảnh studio (chỉ tier có ảnh đó); vắng là mảnh không phản chiếu */
  reflect?: number
}) {
  const matte = useContext(VehicleMatteContext)
  const env = useVehicleEnv()
  const shade = useMemo(() => matteShade(metalness), [metalness])
  if (matte) return <meshLambertMaterial vertexColors color={shade} side={side} />
  return <meshStandardMaterial vertexColors roughness={roughness} metalness={metalness} side={side} {...(reflect === undefined ? null : env(reflect))} />
}
