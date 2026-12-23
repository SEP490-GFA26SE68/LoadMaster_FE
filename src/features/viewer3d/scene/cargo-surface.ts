import { CanvasTexture, Color, NoColorSpace, Vector2, type MeshStandardMaterial } from 'three'
import { readToken } from '@/lib/tokens'
import { drawCargoAtlas } from './cargo-atlas'
import {
  CARGO_COLOR_FRAGMENT, CARGO_MAP_FRAGMENT, CARGO_NORMAL_FRAGMENT, CARGO_ROUGHNESS_FRAGMENT, CARGO_VARYINGS, CARGO_VERTEX, cargoFragmentHead,
} from './cargo-surface-glsl'
import type { StopPulse } from './useStopPulse'

/**
 * Bề mặt kiện: một ảnh mặt nạ dùng chung (`cargo-atlas.ts`) và một bản vá shader của vật liệu chuẩn. Bao bì và dấu của từng kiện nằm ở
 * thuộc tính instance `packageSurface` (`cargo-marks.ts`), nên vẫn một vật liệu và một lệnh vẽ cho mọi kiện. Bậc hình nhẹ dùng Lambert,
 * không qua đây: không có dấu, thẻ kiện nói loại hàng bằng chữ.
 */
export const CARGO_SURFACE_KEY = 'cargo-surface-atlas-v6'

export function createCargoSurface() {
  const texture = new CanvasTexture(drawCargoAtlas())
  // Ảnh là số đo chứ không phải màu, không đổi không gian màu
  texture.colorSpace = NoColorSpace
  return texture
}

/** Màu của một token thành hằng GLSL trong không gian tuyến tính; chỗ không có trang (test thuần) thì trắng. */
function tokenColor(name: `--${string}`) {
  const color = new Color(1, 1, 1), hex = readToken(name)
  if (hex) color.set(hex)
  return `vec3(${color.toArray().map((part) => part.toFixed(5)).join(', ')})`
}

/** Không kiện nào sáng: khung 3D trang giới thiệu và mọi nơi không có nhịp sáng của điểm giao. */
const NO_PULSE: StopPulse = { value: new Vector2(0, 0) }
const STOP_GLOW_VERTEX = `attribute float packageStop;
uniform vec2 uStopPulse;
varying float vStopGlow;
`
/** Nhịp sáng cộng thêm nhiều nhất 55 % màu của chính kiện. */
const STOP_GLOW_FRAGMENT = `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * vStopGlow * 0.55;`

/**
 * Vá theo tên chunk của three r18x; `tests/viewer-cargo-surface.test.ts` đỏ khi một chunk đổi tên. `pulse` là biến shader của nhịp sáng: kiện
 * có `packageStop` bằng số điểm giao đang sáng thì tự phát thêm màu của mình; lưới không có thuộc tính đó đọc ra 0.
 */
export const cargoSurfacePatch = (pulse: StopPulse = NO_PULSE): MeshStandardMaterial['onBeforeCompile'] => (shader) => {
  shader.uniforms.uStopPulse = pulse
  shader.vertexShader = `${CARGO_VARYINGS}attribute vec4 packageSurface;\n${STOP_GLOW_VERTEX}${shader.vertexShader}`
    .replace('#include <uv_vertex>', `#include <uv_vertex>
vStopGlow = abs(packageStop - uStopPulse.x) < 0.5 ? uStopPulse.y : 0.0;
#ifdef USE_MAP${CARGO_VERTEX}
#endif`)
  const head = cargoFragmentHead({ ink: tokenColor('--n-900'), paper: tokenColor('--n-0'), wood: tokenColor('--amber-200') })
  shader.fragmentShader = `varying float vStopGlow;\n${head}${shader.fragmentShader}`
    .replace('#include <map_fragment>', CARGO_MAP_FRAGMENT)
    .replace('#include <color_fragment>', CARGO_COLOR_FRAGMENT)
    .replace('#include <roughnessmap_fragment>', CARGO_ROUGHNESS_FRAGMENT)
    .replace('#include <normal_fragment_maps>', CARGO_NORMAL_FRAGMENT)
    .replace('#include <emissivemap_fragment>', STOP_GLOW_FRAGMENT)
}

export const applyCargoSurface = cargoSurfacePatch()
