import { ATLAS_CELL, ATLAS_CELLS, GRAIN_PERIOD } from './cargo-atlas'
import { MARK_BOX } from './cargo-mark-shapes'
import { MARK_LAYOUT, PLAIN_SURFACE } from './cargo-marks'

/**
 * Phần GLSL của kiện: mỗi loại bao bì một hàm, tính **theo mét trên từng mặt** nên không kéo giãn theo cỡ kiện và không thêm tam giác.
 * Mọi chi tiết nhỏ hơn một điểm ảnh tự mờ đi (`cargoLine`, `grainGain`) để camera chạy không nhấp nháy. Mỗi điểm ảnh đọc ảnh hai lần:
 * một lần hạt vật liệu, một lần dấu; đạo hàm truyền thẳng (`textureGrad`) nên đọc trong nhánh vẫn đúng.
 */

const f = (value: number) => value.toFixed(4)
const HAZARDOUS_MARK = '3.0', HIGH_VALUE_MARK = '4.0'

/** Băng keo rộng 5 cm, gập xuống hai đầu 7 cm; kiện có cạnh ngắn dưới ba bề rộng băng keo thì không dán. */
const TAPE_M = 0.05, TAPE_LAP_M = 0.07, FLUTE_M = 0.012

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
  vFaceU = normalMatrix * (faceX ? vec3(0.0, 0.0, -sign(normal.x)) : faceY ? vec3(1.0, 0.0, 0.0) : vec3(sign(normal.z), 0.0, 0.0));
  vFaceV = normalMatrix * (faceY ? vec3(0.0, 0.0, -sign(normal.y)) : vec3(0.0, 1.0, 0.0));
  float halfLong = 0.5 * max(cargoSize.x, cargoSize.z);
  vLid = faceY ? vec4(longX ? vFace.y : vFace.x, longX ? vFace.x : vFace.y, halfLong, 2.0)
    : faceX == longX ? vec4(vFace.x, halfLong + vFace.w * 0.5 - vFace.y, halfLong, 1.0)
    : vec4(1000.0, 1000.0, halfLong, 0.0);
  if (min(cargoSize.x, cargoSize.z) < ${f(TAPE_M * 3)}) vLid.xy = vec2(1000.0);
  vSurface = packageSurface;`

export const cargoFragmentHead = (colors: { ink: string; paper: string; wood: string }) => `${CARGO_VARYINGS}
const vec3 CARGO_INK = ${colors.ink};
const vec3 CARGO_PAPER = ${colors.paper};
const vec3 CARGO_WOOD = ${colors.wood};
const float CARGO_BEVEL[7] = float[7](0.014, 0.016, 0.010, 0.020, 0.030, 0.050, 0.014);
struct CargoLook { float shade; float wood; float paper; float gloss; vec2 bend; vec2 grainAxis; vec2 grainShift; float grainTile; float grainCell; float grainGain; };

float cargoHash(float n) { return fract(sin(n * 12.9898 + 4.137) * 43758.5453); }
// Nét rộng 2 × halfWidth, không bao giờ mảnh hơn một điểm ảnh; mảnh hơn thì nhạt đi đúng phần thiếu
float cargoLine(float d, float halfWidth, float px) {
  float w = max(halfWidth, 0.5 * px);
  return (1.0 - smoothstep(w - 0.5 * px, w + 0.5 * px, abs(d))) * min(1.0, 2.0 * halfWidth / px);
}
float cargoInside(float d, float px) { return smoothstep(-0.5 * px, 0.5 * px, d); }
// Bóng mềm sát dưới một thanh nổi, d là khoảng cách tính từ mép thanh ra ngoài
float cargoOcclusion(float d, float reach) { return 1.0 - smoothstep(0.0, reach, max(d, 0.0)); }

void cargoTape(inout CargoLook look, float tape, float rim) {
  look.shade = mix(look.shade, 1.07, tape) - 0.16 * tape * rim;
  look.grainGain *= 1.0 - 0.75 * tape;
  look.gloss = 0.45 * tape;
}

// Bìa carton: thớ sóng, mép sậm, băng keo dọc cạnh dài. Năm lớp thêm hai đường mép thành dày và băng keo chữ H
void cargoCarton(inout CargoLook look, vec2 px, bool heavy) {
  bool lid = vLid.w > 1.5;
  float rim = min(vFace.z * 0.5 - abs(vFace.x), vFace.w * 0.5 - abs(vFace.y)), rimPx = max(px.x, px.y);
  look.shade = heavy ? 0.93 : 0.95;
  if (!lid) look.shade += (heavy ? 0.030 : 0.022) * sin(vFace.x * ${f((Math.PI * 2) / FLUTE_M)}) * (1.0 - smoothstep(0.18, 0.42, px.x / ${f(FLUTE_M)}));
  look.shade -= 0.07 * cargoOcclusion(rim, 0.012);
  if (heavy) look.shade -= 0.20 * (cargoLine(rim - 0.009, 0.0014, rimPx) + cargoLine(rim - 0.018, 0.0014, rimPx));
  vec2 lidPx = max(fwidth(vLid.xy), vec2(1e-5));
  if (lid) look.shade -= 0.25 * cargoLine(vLid.x, 0.0015, lidPx.x);
  float across = ${f(TAPE_M / 2)} - abs(vLid.x), lap = vLid.z + ${f(TAPE_LAP_M)} - abs(vLid.y);
  float tape = cargoInside(across, lidPx.x) * cargoInside(lap, lidPx.y);
  float tapeRim = cargoOcclusion(min(across, lap), max(0.0025, lidPx.x));
  if (heavy) {
    float strip = ${f(TAPE_M / 2)} - abs(abs(vLid.y) - vLid.z), cover = cargoInside(strip, lidPx.y);
    tapeRim = tape > cover ? tapeRim : cargoOcclusion(strip, max(0.0025, lidPx.y));
    tape = max(tape, cover);
  }
  cargoTape(look, tape, tapeRim);
}

// Thùng gỗ: ván, khung viền, nẹp chéo chữ X trên mặt bên, đầu đinh. Nẹp nổi hơn ván bằng bóng sát mép
void cargoCrate(inout CargoLook look, vec2 px) {
  bool lid = vLid.w > 1.5, upright = lid && vFace.w > vFace.z;
  vec2 at = upright ? vFace.yx : vFace.xy, size = upright ? vFace.wz : vFace.zw, apx = upright ? px.yx : px;
  float board = min(0.06, 0.16 * min(size.x, size.y)), pxMax = max(px.x, px.y);
  vec2 rim = size * 0.5 - abs(at);
  float span = size.y - 2.0 * board, count = max(1.0, floor(span / 0.12 + 0.5)), pitch = span / count;
  float row = (at.y + span * 0.5) / pitch, plank = clamp(floor(row), 0.0, count - 1.0), inRow = row - plank;
  look.grainCell = ${f(ATLAS_CELL.wood)}; look.grainTile = 0.6; look.grainGain = 0.17;
  look.grainAxis = upright ? vec2(0.0, 1.0) : vec2(1.0, 0.0);
  look.grainShift = vec2(cargoHash(plank), cargoHash(plank + 9.0));
  look.shade = 0.80 + 0.07 * cargoHash(plank + 3.0) - 0.50 * cargoLine(min(inRow, 1.0 - inRow) * pitch, 0.003, apx.y);
  if (!lid) {
    vec2 along = normalize(size * 0.5 - board), cross1 = vec2(-along.y, along.x), cross2 = vec2(along.y, along.x);
    float under = 0.42 * board - abs(dot(at, cross2)), over = 0.42 * board - abs(dot(at, cross1));
    look.shade -= 0.20 * max(cargoOcclusion(-under, 0.016), cargoOcclusion(-over, 0.016));
    if (under > 0.0) { look.shade = 0.90 - 0.26 * cargoLine(under, 0.0016, pxMax) - 0.20 * cargoOcclusion(-over, 0.014); look.grainAxis = vec2(along.x, -along.y); look.grainShift = vec2(0.31, 0.62); }
    if (over > 0.0) { look.shade = 0.93 - 0.26 * cargoLine(over, 0.0016, pxMax); look.grainAxis = along; look.grainShift = vec2(0.77, 0.18); }
  }
  vec2 frame = board - rim;
  look.shade -= 0.22 * cargoOcclusion(-max(frame.x, frame.y), 0.018);
  if (frame.y > 0.0) { look.shade = 0.97 - 0.30 * cargoLine(frame.y, 0.0018, apx.y); look.grainAxis = upright ? vec2(0.0, 1.0) : vec2(1.0, 0.0); look.grainShift = vec2(0.12, sign(at.y) * 0.23); }
  if (frame.x > 0.0) {
    look.shade = 0.99 - 0.30 * cargoLine(frame.x, 0.0018, apx.x);
    look.grainAxis = upright ? vec2(1.0, 0.0) : vec2(0.0, 1.0); look.grainShift = vec2(0.55, sign(at.x) * 0.41);
    vec2 nail = vec2(rim.x - 0.5 * board, (abs(inRow - 0.5) - 0.24) * pitch);
    look.shade -= 0.55 * cargoLine(length(nail), 0.0036, pxMax);
  }
}

// Pallet: chân gỗ 14,4 cm có ba khe luồn càng, phía trên là hàng quấn màng
void cargoPallet(inout CargoLook look, vec2 px) {
  bool lid = vLid.w > 1.5;
  float base = lid ? -1.0 : min(0.144, 0.16 * vFace.w), up = vFace.y + vFace.w * 0.5;
  if (up < base) {
    float level = up / base, leg = min(0.10, 0.14 * vFace.z), pitch = (vFace.z - leg) / 3.0, along = mod(vFace.x + vFace.z * 0.5, pitch);
    bool hole = level > 0.15 && level < 0.70 && along > leg;
    look.wood = hole ? 0.0 : 0.62; look.grainCell = ${f(ATLAS_CELL.wood)}; look.grainTile = 0.5; look.grainGain = hole ? 0.0 : 0.16;
    look.grainShift = vec2(floor(level * 6.0) * 0.27, floor((vFace.x + vFace.z * 0.5) / pitch) * 0.31);
    float seams = cargoLine((level - 0.15) * base, 0.002, px.y) + cargoLine((level - 0.70) * base, 0.002, px.y) + cargoLine((level - 0.85) * base, 0.002, px.y);
    look.shade = hole ? 0.16 + 0.10 * level : 0.88 + 0.14 * level - 0.4 * seams;
    return;
  }
  vec2 room = vec2(vFace.z, lid ? vFace.w : vFace.w - base), at = vec2(vFace.x + vFace.z * 0.5, lid ? vFace.y + vFace.w * 0.5 : up - base);
  vec2 cells = max(vec2(1.0), floor(room / vec2(0.34, 0.27) + 0.5)), box = room / cells, near = min(mod(at, box), box - mod(at, box));
  look.shade = 0.96 - 0.13 * max(cargoLine(near.x, 0.003, px.x), cargoLine(near.y, 0.003, px.y)) - 0.05 * max(cargoOcclusion(near.x, 0.03), cargoOcclusion(near.y, 0.03));
  if (!lid) look.shade -= 0.30 * cargoOcclusion(up - base, 0.020);
  // Mép các vòng màng chồng nhau, hơi dốc
  float turn = at.y + 0.05 * at.x * (lid ? 0.0 : 1.0), wrapAt = mod(turn, 0.21);
  if (!lid) look.shade += 0.07 * cargoOcclusion(wrapAt, 0.05) + 0.12 * cargoLine(wrapAt, 0.0015, px.y);
  look.grainCell = ${f(ATLAS_CELL.film)}; look.grainTile = 0.9; look.grainGain = 0.10; look.gloss = 0.5;
}

// Thùng xốp: nhạt, hạt ép, đường cắt của nắp và một vòng băng keo quanh giữa cạnh dài
void cargoFoam(inout CargoLook look, vec2 px) {
  look.paper = 0.18; look.grainCell = ${f(ATLAS_CELL.foam)}; look.grainTile = 0.10; look.grainGain = 0.13; look.shade = 0.97;
  if (vLid.w < 1.5) {
    float cut = vFace.w * 0.5 - vFace.y - min(0.07, 0.22 * vFace.w);
    look.shade += 0.08 * cargoOcclusion(cut, 0.012) * step(0.0, cut) - 0.42 * cargoLine(cut, 0.0028, px.y);
  }
  float around = vLid.w > 1.5 ? vLid.y : vLid.w < 0.5 ? (vLid.z * 2.0 < ${f(TAPE_M * 3)} ? 1000.0 : vFace.x) : 1000.0;
  float aroundPx = max(fwidth(around), 1e-5), across = ${f(TAPE_M / 2)} - abs(around), tape = cargoInside(across, aroundPx);
  look.paper *= 1.0 - tape;
  cargoTape(look, tape, cargoOcclusion(across, max(0.0025, aroundPx)));
}

// Bao mềm: vải dệt, hai đường may đứt nét, phồng giữa và nếp nhăn bằng pháp tuyến
void cargoBag(inout CargoLook look, vec2 px) {
  vec2 extent = vFace.zw * 0.5, rim = extent - abs(vFace.xy), at = vFace.xy / extent;
  look.grainCell = ${f(ATLAS_CELL.fabric)}; look.grainTile = 0.075; look.grainGain = 0.16;
  look.shade = 1.0 - 0.20 * cargoOcclusion(min(rim.x, rim.y), 0.07);
  vec2 fold = vec2(vFace.x * 13.0 + 1.7 * sin(vFace.y * 9.0), vFace.y * 6.0 + 1.3 * sin(vFace.x * 11.0 + 2.0));
  float crease = sin(fold.x) * sin(fold.y);
  look.shade += 0.035 * crease;
  look.bend = at * at * at * 0.55 + 0.16 * vec2(cos(fold.x) * sin(fold.y), sin(fold.x) * cos(fold.y));
  float seamAt = min(0.035, 0.12 * vFace.w), seam = rim.y - seamAt, stitch = mod(vFace.x, 0.022);
  float dash = mix(1.0, step(stitch, 0.014), 1.0 - smoothstep(0.3, 0.8, px.x / 0.022));
  look.shade -= 0.34 * dash * cargoLine(seam, 0.0016, px.y) + 0.10 * cargoOcclusion(abs(seam), 0.010);
}

CargoLook cargoLook(float surface, vec2 px) {
  CargoLook look = CargoLook(0.96, 0.0, 0.0, 0.0, vec2(0.0), vec2(1.0, 0.0), vec2(0.0), 0.25, ${f(ATLAS_CELL.paper)}, 0.05);
  if (surface < 1.5) cargoCarton(look, px, surface > 0.5);
  else if (surface < 2.5) cargoCrate(look, px);
  else if (surface < 3.5) cargoPallet(look, px);
  else if (surface < 4.5) cargoFoam(look, px);
  else if (surface < 5.5) cargoBag(look, px);
  else look.grainGain = 0.0;
  // Hạt nhỏ hơn vài điểm ảnh thì tắt: ảnh thu nhỏ sâu hơn sẽ lem sang ô bên cạnh
  look.grainGain *= 1.0 - smoothstep(0.025, 0.065, max(px.x, px.y) / look.grainTile);
  return look;
}

vec2 cargoCell(float cell, vec2 at) { return vec2(mod(cell, ${f(ATLAS_CELLS)}) + at.x, ${f(ATLAS_CELLS - 1)} - floor(cell / ${f(ATLAS_CELLS)}) + at.y) / ${f(ATLAS_CELLS)}; }

// Ô ảnh của tấm dấu tại điểm này và cỡ của tấm; ô âm là không có tấm nào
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
}
`

/** Thay `#include <map_fragment>`: chọn bề mặt, đọc hạt và dấu. Chưa đụng màu, vì màu điểm giao chỉ có sau `color_fragment`. */
export const CARGO_MAP_FRAGMENT = `#ifdef USE_MAP
  vec4 cargoData = floor(vSurface + 0.5);
  vec2 cargoDx = dFdx(vFace.xy), cargoDy = dFdy(vFace.xy);
  CargoLook look = cargoLook(cargoData.x, max(abs(cargoDx) + abs(cargoDy), vec2(1e-5)));
  {
    mat2 turn = mat2(look.grainAxis.x, -look.grainAxis.y, look.grainAxis.y, look.grainAxis.x);
    vec2 at = fract(turn * vFace.xy / look.grainTile + look.grainShift) * ${f(GRAIN_PERIOD / MARK_BOX)} + ${f((1 - GRAIN_PERIOD / MARK_BOX) / 2)};
    float zoom = ${f(GRAIN_PERIOD / MARK_BOX / ATLAS_CELLS)} / look.grainTile;
    float grain = textureGrad(map, cargoCell(look.grainCell, at), turn * cargoDx * zoom, turn * cargoDy * zoom).r;
    look.shade *= 1.0 + look.grainGain * (grain * 2.0 - 1.0);
  }
  vec2 cargoPlateSize;
  vec4 cargoMark = cargoPlate(cargoData, cargoPlateSize);
  vec2 cargoMarkInk = vec2(0.0);
  if (cargoMark.z > 0.5 && all(greaterThan(cargoMark.xy, vec2(0.0))) && all(lessThan(cargoMark.xy, vec2(1.0)))) {
    vec2 dx = vec2(cargoDx.x, -cargoDx.y) / cargoPlateSize, dy = vec2(cargoDy.x, -cargoDy.y) / cargoPlateSize;
    // Không thu nhỏ quá ba mức: sâu hơn thì ô bên cạnh lem vào
    float zoom = ${f(1 / ATLAS_CELLS)} * min(1.0, ${f(8 / MARK_BOX)} / max(max(length(dx), length(dy)), 1e-6));
    cargoMarkInk = textureGrad(map, cargoCell(cargoMark.z, vec2(cargoMark.x, 1.0 - cargoMark.y)), vec2(dx.x, -dx.y) * zoom, vec2(dy.x, -dy.y) * zoom).rg;
  }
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
  vec2 bevelWidth = min(max(vec2(CARGO_BEVEL[int(cargoData.x)]), fwidth(vFace.xy) * 1.6), vFace.zw * 0.2);
  vec2 bevel = 1.0 - smoothstep(vec2(0.0), bevelWidth, vFace.zw * 0.5 - abs(vFace.xy));
  vec2 lean = 0.75 * sign(vFace.xy) * bevel + look.bend;
  normal = normalize(normal + normalize(vFaceU) * lean.x + normalize(vFaceV) * lean.y);
#endif`
