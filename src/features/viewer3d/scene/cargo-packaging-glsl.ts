import { ATLAS_CELL } from './cargo-atlas'

/**
 * GLSL của từng loại bao bì: mỗi loại một hàm, tính **theo mét trên từng mặt** nên không kéo giãn theo cỡ kiện và không thêm tam giác.
 * Mọi chi tiết nhỏ hơn một điểm ảnh tự mờ đi (`cargoLine`, `grainGain`) để camera chạy không nhấp nháy. Chú thích đứng ngoài chuỗi: chữ
 * trong chuỗi đi theo gói tải.
 */

/** Số viết thành số thực của GLSL. */
export const glslFloat = (value: number) => value.toFixed(4)
const f = glslFloat

/** Băng keo rộng 5 cm, gập xuống hai đầu 7 cm; kiện có cạnh ngắn dưới ba bề rộng băng keo thì không dán. */
export const TAPE_M = 0.05
const TAPE_LAP_M = 0.07, FLUTE_M = 0.012

/**
 * Dùng chung cho mọi bề mặt. `cargoLine`: nét rộng 2 × `halfWidth`, không bao giờ mảnh hơn một điểm ảnh — mảnh hơn thì nhạt đi đúng phần
 * thiếu. `cargoOcclusion`: bóng mềm sát dưới một thanh nổi, `d` là khoảng cách từ mép thanh ra ngoài.
 */
const SHARED = `struct CargoLook { float shade; float wood; float paper; float gloss; vec2 bend; vec2 grainAxis; vec2 grainShift; float grainTile; float grainCell; float grainGain; };

float cargoHash(float n) { return fract(sin(n * 12.9898 + 4.137) * 43758.5453); }
float cargoLine(float d, float halfWidth, float px) {
  float w = max(halfWidth, 0.5 * px);
  return (1.0 - smoothstep(w - 0.5 * px, w + 0.5 * px, abs(d))) * min(1.0, 2.0 * halfWidth / px);
}
float cargoInside(float d, float px) { return smoothstep(-0.5 * px, 0.5 * px, d); }
float cargoOcclusion(float d, float reach) { return 1.0 - smoothstep(0.0, reach, max(d, 0.0)); }

void cargoTape(inout CargoLook look, float tape, float rim) {
  look.shade = mix(look.shade, 1.07, tape) - 0.16 * tape * rim;
  look.grainGain *= 1.0 - 0.75 * tape;
  look.gloss = 0.45 * tape;
}`

/** Bìa carton: thớ sóng, mép sậm, băng keo dọc cạnh dài. Năm lớp thêm hai đường mép thành dày và băng keo chữ H. */
const CARTON = `void cargoCarton(inout CargoLook look, vec2 px, bool heavy) {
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
}`

/** Thùng gỗ: ván, khung viền, nẹp chéo chữ X trên mặt bên, đầu đinh. Nẹp nổi hơn ván bằng bóng sát mép. */
const CRATE = `void cargoCrate(inout CargoLook look, vec2 px) {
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
}`

/** Pallet: chân gỗ 14,4 cm có ba khe luồn càng, phía trên là hàng quấn màng — mép các vòng màng chồng nhau, hơi dốc. */
const PALLET = `void cargoPallet(inout CargoLook look, vec2 px) {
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
  float turn = at.y + 0.05 * at.x * (lid ? 0.0 : 1.0), wrapAt = mod(turn, 0.21);
  if (!lid) look.shade += 0.07 * cargoOcclusion(wrapAt, 0.05) + 0.12 * cargoLine(wrapAt, 0.0015, px.y);
  look.grainCell = ${f(ATLAS_CELL.film)}; look.grainTile = 0.9; look.grainGain = 0.10; look.gloss = 0.5;
}`

/** Thùng xốp: nhạt, hạt ép, đường cắt của nắp và một vòng băng keo quanh giữa cạnh dài. */
const FOAM = `void cargoFoam(inout CargoLook look, vec2 px) {
  look.paper = 0.18; look.grainCell = ${f(ATLAS_CELL.foam)}; look.grainTile = 0.10; look.grainGain = 0.13; look.shade = 0.97;
  if (vLid.w < 1.5) {
    float cut = vFace.w * 0.5 - vFace.y - min(0.07, 0.22 * vFace.w);
    look.shade += 0.08 * cargoOcclusion(cut, 0.012) * step(0.0, cut) - 0.42 * cargoLine(cut, 0.0028, px.y);
  }
  float around = vLid.w > 1.5 ? vLid.y : vLid.w < 0.5 ? (vLid.z * 2.0 < ${f(TAPE_M * 3)} ? 1000.0 : vFace.x) : 1000.0;
  float aroundPx = max(fwidth(around), 1e-5), across = ${f(TAPE_M / 2)} - abs(around), tape = cargoInside(across, aroundPx);
  look.paper *= 1.0 - tape;
  cargoTape(look, tape, cargoOcclusion(across, max(0.0025, aroundPx)));
}`

/** Bao mềm: vải dệt, hai đường may đứt nét, phồng giữa và nếp nhăn bằng pháp tuyến. */
const BAG = `void cargoBag(inout CargoLook look, vec2 px) {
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
}`

/** Chọn bề mặt theo mã. Hạt nhỏ hơn vài điểm ảnh thì tắt: ảnh thu nhỏ sâu hơn sẽ lem sang ô bên cạnh. */
const LOOK = `CargoLook cargoLook(float surface, vec2 px) {
  CargoLook look = CargoLook(0.96, 0.0, 0.0, 0.0, vec2(0.0), vec2(1.0, 0.0), vec2(0.0), 0.25, ${f(ATLAS_CELL.paper)}, 0.05);
  if (surface < 1.5) cargoCarton(look, px, surface > 0.5);
  else if (surface < 2.5) cargoCrate(look, px);
  else if (surface < 3.5) cargoPallet(look, px);
  else if (surface < 4.5) cargoFoam(look, px);
  else if (surface < 5.5) cargoBag(look, px);
  else look.grainGain = 0.0;
  look.grainGain *= 1.0 - smoothstep(0.025, 0.065, max(px.x, px.y) / look.grainTile);
  return look;
}`

export const CARGO_PACKAGING = [SHARED, CARTON, CRATE, PALLET, FOAM, BAG, LOOK].join('\n')
