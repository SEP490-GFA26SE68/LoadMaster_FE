import { ATLAS_CELL, ATLAS_CELLS, GRAIN_PERIOD } from './cargo-atlas'
import { MARK_BOX } from './cargo-mark-shapes'
import { MARK_LAYOUT, PLAIN_SURFACE } from './cargo-marks'
import { CARGO_PACKAGING, glslFloat, TAPE_M } from './cargo-packaging-glsl'

/**
 * Phần GLSL của kiện chèn vào vật liệu của three: đỉnh, đầu shader mảnh (bao bì ở `cargo-packaging-glsl.ts`, tấm dấu ở đây) và bốn chỗ
 * thay. Mỗi điểm ảnh đọc ảnh **một lần**: điểm nằm trên tấm dấu đọc dấu, điểm khác đọc hạt vật liệu — đọc ảnh là phần đắt nhất của kiện
 * khi vẽ bằng CPU. Toạ độ nhảy ở mép tấm nên mức thu nhỏ tính từ cỡ điểm ảnh trên mặt kiện (`textureLod`), không để máy tự đoán từ toạ
 * độ. Chú thích đứng ngoài chuỗi: chữ trong chuỗi đi theo gói tải.
 */

const f = glslFloat
const HAZARDOUS_MARK = '3.0', HIGH_VALUE_MARK = '4.0'
/** Mức thu nhỏ sâu nhất được đọc: một điểm ảnh của mức đó vẫn nằm gọn trong lề của ô, sâu hơn thì ô bên cạnh lem vào. */
const DEEPEST_LEVEL = Math.log2((MARK_BOX - GRAIN_PERIOD) / 2)

export const CARGO_VARYINGS = `varying vec4 vFace; varying vec3 vFaceU; varying vec3 vFaceV; varying vec4 vLid; varying vec4 vSurface;
`

/**
 * `vFace`: điểm trên mặt tính từ tâm, rồi cỡ mặt (mét; u trái sang phải, v dưới lên trên nhìn từ ngoài). `vLid`: toạ độ trải phẳng của
 * nắp — cách đường giữa nắp, dọc cạnh dài, nửa cạnh dài — rồi loại mặt: 0 mặt bên dài, 1 mặt đầu (nắp gập xuống), 2 nóc hoặc đáy.
 */
export const CARGO_VERTEX = `
  vec3 cargoSize = vec3(1.0);
  #ifdef USE_INSTANCING
  cargoSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  #endif
  bool faceX = abs(normal.x) > 0.5, faceY = abs(normal.y) > 0.5, longX = cargoSize.x >= cargoSize.z;
  vFace.zw = faceX ? cargoSize.zy : faceY ? cargoSize.xz : cargoSize.xy;
  vFace.xy = (uv - 0.5) * vFace.zw;
  vFaceU = normalize(normalMatrix * (faceX ? vec3(0.0, 0.0, -sign(normal.x)) : faceY ? vec3(1.0, 0.0, 0.0) : vec3(sign(normal.z), 0.0, 0.0)));
  vFaceV = normalize(normalMatrix * (faceY ? vec3(0.0, 0.0, -sign(normal.y)) : vec3(0.0, 1.0, 0.0)));
  float halfLong = 0.5 * max(cargoSize.x, cargoSize.z);
  vLid = faceY ? vec4(longX ? vFace.y : vFace.x, longX ? vFace.x : vFace.y, halfLong, 2.0)
    : faceX == longX ? vec4(vFace.x, halfLong + vFace.w * 0.5 - vFace.y, halfLong, 1.0)
    : vec4(1000.0, 1000.0, halfLong, 0.0);
  if (min(cargoSize.x, cargoSize.z) < ${f(TAPE_M * 3)}) vLid.xy = vec2(1000.0);
  vSurface = packageSurface;`

/** Ô ảnh của tấm dấu tại điểm đang vẽ và cỡ của tấm; ô âm là không có tấm nào. */
const PLATE = `vec2 cargoCell(float cell, vec2 at) { return vec2(mod(cell, ${f(ATLAS_CELLS)}) + at.x, ${f(ATLAS_CELLS - 1)} - floor(cell / ${f(ATLAS_CELLS)}) + at.y) / ${f(ATLAS_CELLS)}; }

vec4 cargoPlate(vec4 surface, out vec2 plate) {
  plate = vec2(1.0);
  if (vLid.w > 1.5) return vec4(-1.0);
  float third = floor(surface.z / 8.0), second = surface.z - third * 8.0;
  float marks = step(0.5, surface.y) + step(0.5, second) + step(0.5, third);
  float size = min(${f(MARK_LAYOUT.max)}, ${f(MARK_LAYOUT.fill)} * min(vFace.z, vFace.w)) * (marks > 2.5 ? ${f(MARK_LAYOUT.crowded)} : 1.0);
  if (size < ${f(MARK_LAYOUT.min)}) return vec4(-1.0);
  vec2 at = vec2(vFace.x + vFace.z * 0.5, vFace.w * 0.5 - vFace.y) - ${f(MARK_LAYOUT.margin)} * size;
  float slot = floor(at.x / (size * ${f(1 + MARK_LAYOUT.gap)}));
  float mark = slot < -0.5 ? 0.0 : slot < 0.5 ? surface.y : slot < 1.5 ? second : slot < 2.5 ? third : 0.0;
  if (mark > 0.5) {
    vec2 local = vec2(at.x - slot * size * ${f(1 + MARK_LAYOUT.gap)}, at.y);
    if (mark == ${HIGH_VALUE_MARK}) local.y += ${f(MARK_LAYOUT.margin)} * size;
    if (mark == ${HAZARDOUS_MARK}) { float own = min(size, ${f(MARK_LAYOUT.hazardMax)}); local -= 0.5 * (size - own); size = own; }
    plate = vec2(size);
    return vec4(local / size, ${f(ATLAS_CELL.marks - 1)} + mark, 1.0);
  }
  if (surface.x > ${f(PLAIN_SURFACE - 0.5)} || marks > 2.5) return vec4(-1.0);
  plate = size * vec2(${f(MARK_LAYOUT.labelWidth)}, ${f(MARK_LAYOUT.labelHeight)});
  return vec4((at - vec2(vFace.z - 2.0 * ${f(MARK_LAYOUT.margin)} * size - plate.x, 0.0)) / plate, ${f(ATLAS_CELL.label)}, 1.0);
}`

export const cargoFragmentHead = (colors: { ink: string; paper: string; wood: string }) => `${CARGO_VARYINGS}
const vec3 CARGO_INK = ${colors.ink};
const vec3 CARGO_PAPER = ${colors.paper};
const vec3 CARGO_WOOD = ${colors.wood};
const float CARGO_BEVEL[7] = float[7](0.014, 0.016, 0.010, 0.020, 0.030, 0.050, 0.014);
${CARGO_PACKAGING}
${PLATE}
`

/** Thay `#include <map_fragment>`: chọn bề mặt rồi đọc hạt hoặc dấu. Chưa đụng màu, vì màu điểm giao chỉ có sau `color_fragment`. */
export const CARGO_MAP_FRAGMENT = `#ifdef USE_MAP
  vec4 cargoData = floor(vSurface + 0.5);
  vec2 cargoPx = max(fwidth(vFace.xy), vec2(1e-5));
  CargoLook look = cargoLook(cargoData.x, cargoPx);
  vec2 cargoPlateSize;
  vec4 cargoMark = cargoPlate(cargoData, cargoPlateSize);
  bool onPlate = cargoMark.z > 0.5 && all(greaterThan(cargoMark.xy, vec2(0.0))) && all(lessThan(cargoMark.xy, vec2(1.0)));
  vec2 cargoGrain = vec2(dot(look.grainAxis, vFace.xy), look.grainAxis.x * vFace.y - look.grainAxis.y * vFace.x) * look.grainRate + look.grainShift;
  vec2 cargoAt = onPlate ? vec2(cargoMark.x, 1.0 - cargoMark.y) : fract(cargoGrain) * ${f(GRAIN_PERIOD / MARK_BOX)} + ${f((1 - GRAIN_PERIOD / MARK_BOX) / 2)};
  vec2 cargoStep = cargoPx * (onPlate ? ${f(MARK_BOX)} / cargoPlateSize : vec2(${f(GRAIN_PERIOD)} * look.grainRate));
  float cargoLod = clamp(log2(max(cargoStep.x, cargoStep.y)), 0.0, ${f(DEEPEST_LEVEL)});
  vec2 cargoTexel = textureLod(map, cargoCell(onPlate ? cargoMark.z : look.grainCell, cargoAt), cargoLod).rg;
  vec2 cargoMarkInk = onPlate ? cargoTexel : vec2(0.0);
  look.shade *= onPlate ? 1.0 : 1.0 + look.grainGain * (cargoTexel.r * 2.0 - 1.0);
#endif`

/** Sau `color_fragment`: màu điểm giao nhân với bề mặt, rồi tấm dấu đè lên. Tấm đặt trước chỗ này sẽ bị nhuộm màu điểm giao. */
export const CARGO_COLOR_FRAGMENT = `#include <color_fragment>
#ifdef USE_MAP
  diffuseColor.rgb = mix(mix(diffuseColor.rgb, CARGO_WOOD * vSurface.w, look.wood), CARGO_PAPER * vSurface.w, look.paper) * look.shade;
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(CARGO_INK, CARGO_PAPER, cargoMarkInk.r) * vSurface.w, cargoMarkInk.g);
#endif`

export const CARGO_ROUGHNESS_FRAGMENT = `#include <roughnessmap_fragment>
#ifdef USE_MAP
  roughnessFactor = max(0.25, roughnessFactor - look.gloss * (1.0 - cargoMarkInk.g));
#endif`

/** Cạnh vát giả và độ phồng của bao mềm: chỉ nghiêng pháp tuyến. */
export const CARGO_NORMAL_FRAGMENT = `#include <normal_fragment_maps>
#ifdef USE_MAP
  vec2 bevelWidth = min(max(vec2(CARGO_BEVEL[int(cargoData.x)]), cargoPx * 1.6), vFace.zw * 0.2);
  vec2 bevel = clamp(1.0 - (vFace.zw * 0.5 - abs(vFace.xy)) / bevelWidth, 0.0, 1.0);
  vec2 lean = 0.75 * sign(vFace.xy) * bevel + look.bend;
  normal = normalize(normal + vFaceU * lean.x + vFaceV * lean.y);
#endif`
