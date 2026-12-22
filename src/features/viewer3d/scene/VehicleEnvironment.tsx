import { useThree } from '@react-three/fiber'
import { useLayoutEffect, useState, type ReactNode } from 'react'
import { BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, PMREMGenerator, Scene, type Side, type Texture, type WebGLRenderer } from 'three'
import { readToken } from '@/lib/tokens'
import { VehicleEnvContext } from './vehicle-env-context'
import { STUDIO_PANELS, STUDIO_SIZE, STUDIO_WALL } from './vehicle-environment'

/** Cạnh mỗi mặt của ảnh studio: phản chiếu mờ trên sơn nên nhỏ là đủ, chụp xong trong một khung. */
const ENVIRONMENT_SIZE = 64

function studioBox(size: readonly [number, number, number], token: `--${string}`, intensity: number, side?: Side) {
  const color = new Color(readToken(token)).multiplyScalar(intensity)
  return new Mesh(new BoxGeometry(...size), new MeshBasicMaterial({ color, toneMapped: false, ...(side === undefined ? {} : { side }) }))
}

/** Dựng studio, chụp thành ảnh đã lọc rồi bỏ studio; nơi gọi giữ render target và tự dispose. */
function captureStudio(gl: WebGLRenderer) {
  const studio = new Scene()
  studio.add(studioBox(STUDIO_SIZE, STUDIO_WALL.token, STUDIO_WALL.intensity, BackSide))
  for (const panel of STUDIO_PANELS) {
    const mesh = studioBox(panel.size, panel.token, panel.intensity)
    mesh.position.set(...panel.position)
    studio.add(mesh)
  }
  const generator = new PMREMGenerator(gl)
  const target = generator.fromScene(studio, 0.02, 0.1, 40, { size: ENVIRONMENT_SIZE })
  generator.dispose()
  studio.traverse((object) => {
    if (!(object instanceof Mesh)) return
    object.geometry.dispose()
    object.material.dispose()
  })
  return target
}

/**
 * Ảnh phản chiếu cho **riêng vật liệu của xe** (`useVehicleEnv`), không đặt `scene.environment`: đặt ở đó thì mọi vật liệu chuẩn,
 * kể cả kiện hàng, sáng lên và màu điểm giao lệch khỏi chú giải. Chụp một lần trong layout effect — trước khung hình đầu — nên shader
 * của xe chỉ biên dịch một lần và không thêm draw call nào ở các khung sau.
 */
export function VehicleEnvironment({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const gl = useThree((state) => state.gl)
  const invalidate = useThree((state) => state.invalidate)
  const [texture, setTexture] = useState<Texture | null>(null)
  useLayoutEffect(() => {
    if (!enabled) return
    const target = captureStudio(gl)
    setTexture(target.texture)
    invalidate()
    return () => {
      setTexture(null)
      target.dispose()
    }
  }, [enabled, gl, invalidate])
  return <VehicleEnvContext.Provider value={texture}>{children}</VehicleEnvContext.Provider>
}
