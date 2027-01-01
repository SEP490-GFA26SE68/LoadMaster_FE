import { useThree } from '@react-three/fiber'
import { useEffect, useMemo, type ReactNode } from 'react'
import { VehicleEnvContext, VehicleMatteContext } from './vehicle-env-context'
import { createStudioTexture, fillStudioTexture, loadStudioTexels } from './vehicle-environment-map'

/**
 * Ảnh phản chiếu cho **riêng vật liệu của xe** (`useVehicleEnv`), không đặt `scene.environment`: đặt ở đó thì mọi vật liệu chuẩn,
 * kể cả kiện hàng, sáng lên và màu điểm giao lệch khỏi chú giải. Vật liệu nhận ảnh giữ chỗ ngay từ lần vẽ đầu nên shader của xe chỉ biên
 * dịch một lần; tệp ảnh ở `url` về thì điền vào **cùng** ảnh đó và vẽ thêm một khung, không thêm draw call nào ở các khung sau.
 * `matte`: xe vẽ bằng Lambert, không ánh kim (tier thấp).
 */
export function VehicleEnvironment({ enabled, url, matte = false, children }: {
  enabled: boolean; url?: string; matte?: boolean; children: ReactNode
}) {
  const invalidate = useThree((state) => state.invalidate)
  const texture = useMemo(() => (enabled ? createStudioTexture() : null), [enabled])
  useEffect(() => () => texture?.dispose(), [texture])
  useEffect(() => {
    if (!texture || !url) return
    const abort = new AbortController()
    void loadStudioTexels(url, abort.signal).then((texels) => {
      if (!texels || abort.signal.aborted) return
      fillStudioTexture(texture, texels)
      invalidate()
    })
    return () => abort.abort()
  }, [texture, url, invalidate])
  return <VehicleEnvContext.Provider value={texture}>
    <VehicleMatteContext.Provider value={matte}>{children}</VehicleMatteContext.Provider>
  </VehicleEnvContext.Provider>
}
