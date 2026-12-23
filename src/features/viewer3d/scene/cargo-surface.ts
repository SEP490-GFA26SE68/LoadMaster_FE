import { CanvasTexture, Color, NoColorSpace, type MeshStandardMaterial } from 'three'
import { readToken } from '@/lib/tokens'
import { drawCargoAtlas } from './cargo-atlas'
import {
  CARGO_COLOR_FRAGMENT, CARGO_MAP_FRAGMENT, CARGO_NORMAL_FRAGMENT, CARGO_ROUGHNESS_FRAGMENT, CARGO_VARYINGS, CARGO_VERTEX, cargoFragmentHead,
} from './cargo-surface-glsl'

/**
 * Bề mặt kiện: một ảnh mặt nạ dùng chung (`cargo-atlas.ts`) và một bản vá shader của vật liệu chuẩn. Bao bì và dấu của từng kiện nằm ở
 * thuộc tính instance `packageSurface` (`cargo-marks.ts`), nên vẫn một vật liệu và một lệnh vẽ cho mọi kiện. Bậc hình nhẹ dùng Lambert,
 * không qua đây: không có dấu, thẻ kiện nói loại hàng bằng chữ.
 */
export const CARGO_SURFACE_KEY = 'cargo-surface-atlas-v4'

export function createCargoSurface() {
  const texture = new CanvasTexture(drawCargoAtlas())
  // Ảnh là số đo chứ không phải màu, không đổi không gian màu
  texture.colorSpace = NoColorSpace
  texture.anisotropy = 4
  return texture
}

/** Màu của một token thành hằng GLSL trong không gian tuyến tính; chỗ không có trang (test thuần) thì trắng. */
function tokenColor(name: `--${string}`) {
  const color = new Color(1, 1, 1), hex = readToken(name)
  if (hex) color.set(hex)
  return `vec3(${color.toArray().map((part) => part.toFixed(5)).join(', ')})`
}

/** Vá theo tên chunk của three r18x; `tests/viewer-cargo-surface.test.ts` đỏ khi một chunk đổi tên. */
export const applyCargoSurface: MeshStandardMaterial['onBeforeCompile'] = (shader) => {
  shader.vertexShader = `${CARGO_VARYINGS}attribute vec4 packageSurface;\n${shader.vertexShader}`
    .replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_MAP${CARGO_VERTEX}\n#endif`)
  const head = cargoFragmentHead({ ink: tokenColor('--n-900'), paper: tokenColor('--n-0'), wood: tokenColor('--amber-200') })
  shader.fragmentShader = (head + shader.fragmentShader)
    .replace('#include <map_fragment>', CARGO_MAP_FRAGMENT)
    .replace('#include <color_fragment>', CARGO_COLOR_FRAGMENT)
    .replace('#include <roughnessmap_fragment>', CARGO_ROUGHNESS_FRAGMENT)
    .replace('#include <normal_fragment_maps>', CARGO_NORMAL_FRAGMENT)
}
