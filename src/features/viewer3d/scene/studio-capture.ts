import { BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, PMREMGenerator, Scene, type Side, WebGLRenderer } from 'three'
import { readToken } from '@/lib/tokens'
import { STUDIO_CAPTURE, STUDIO_PANELS, STUDIO_SIZE, STUDIO_WALL } from './vehicle-environment'

/**
 * Dựng studio rồi chụp thành ảnh đã lọc theo độ nhám. **Không màn nào gọi**: chỉ `e2e/vehicle-studio-map.spec.ts` gọi qua dev server, để
 * ghi lại `src/assets/studio/vehicle-studio.bin` hoặc so tệp đó với studio hôm nay.
 */
function studioBox(size: readonly [number, number, number], token: `--${string}`, intensity: number, side?: Side) {
  const color = new Color(readToken(token)).multiplyScalar(intensity)
  return new Mesh(new BoxGeometry(...size), new MeshBasicMaterial({ color, toneMapped: false, ...(side === undefined ? {} : { side }) }))
}

function buildStudio() {
  const studio = new Scene()
  studio.add(studioBox(STUDIO_SIZE, STUDIO_WALL.token, STUDIO_WALL.intensity, BackSide))
  for (const panel of STUDIO_PANELS) {
    const mesh = studioBox(panel.size, panel.token, panel.intensity)
    mesh.position.set(...panel.position)
    studio.add(mesh)
  }
  return studio
}

/** Các điểm ảnh half float RGBA của khung CubeUV, kèm cỡ khung. */
export function captureStudio() {
  const renderer = new WebGLRenderer()
  const { blur, near, far, faceSize } = STUDIO_CAPTURE
  const target = new PMREMGenerator(renderer).fromScene(buildStudio(), blur, near, far, { size: faceSize })
  const { width, height } = target
  const texels = new Uint16Array(width * height * 4)
  renderer.readRenderTargetPixels(target, 0, 0, width, height, texels)
  renderer.dispose()
  renderer.forceContextLoss()
  return { width, height, texels }
}
