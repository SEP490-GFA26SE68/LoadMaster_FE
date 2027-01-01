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
 * thiếu. `cargoOcclusion`: bóng mềm sát dưới một thanh nổi, `d` là khoảng cách từ mép thanh ra ngoài. `cargoSine`: sin theo vòng (1 là một
 * chu kỳ) bằng hai cung parabol. Máy vẽ bằng CPU tính **mọi nhánh** cho mọi điểm ảnh, nên mỗi hàm chọn khoảng cách trước rồi mới gọi
 * các hàm này một lần, không gọi riêng cho từng chi tiết.
 */
const SHARED = `struct CargoLook { float shade; float wood; float paper; float gloss; vec2 bend; vec2 grainAxis; vec2 grainShift; float grainRate; float grainCell; float grainGain; };

float cargoLine(float d, float halfWidth, float px) {
  return clamp((max(halfWidth, 0.5 * px) - abs(d)) / px + 0.5, 0.0, 1.0) * min(1.0, 2.0 * halfWidth / px);
}
float cargoInside(float d, float px) { return clamp(d / px + 0.5, 0.0, 1.0); }
float cargoOcclusion(float d, float reach) { float close = clamp(1.0 - d / reach, 0.0, 1.0); return close * close; }
vec2 cargoSine(vec2 turns) { vec2 at = fract(turns + 0.5) - 0.5; return at * (8.0 - 16.0 * abs(at)); }

void cargoTape(inout CargoLook look, float tape, float rim) {
  look.shade = mix(look.shade, 1.07, tape) - 0.16 * tape * rim;
  look.grainGain *= 1.0 - 0.75 * tape;
  look.gloss = 0.45 * tape;
}`

/** Bìa carton: thớ sóng, mép sậm, băng keo dọc cạnh dài. Năm lớp thêm hai đường mép thành dày và băng keo chữ H. */
const CARTON = `void cargoCarton(inout CargoLook look, vec2 px, bool heavy) {
  bool lid = vLid.w > 1.5;
  vec2 lidPx = lid && vFace.z >= vFace.w ? px.yx : px, edge = vFace.zw * 0.5 - abs(vFace.xy);
  float rim = min(edge.x, edge.y), flutes = vFace.x * ${f(1 / FLUTE_M)};
  look.shade = (heavy ? 0.93 : 0.95) - 0.08 * cargoOcclusion(rim, 0.012);
  look.shade += lid ? -0.25 * cargoLine(vLid.x, 0.0015, lidPx.x)
    : (heavy ? 0.030 : 0.022) * (abs(fract(flutes) * 4.0 - 2.0) - 1.0) * clamp(1.75 - px.x * ${f(1 / FLUTE_M / 0.24)}, 0.0, 1.0);
  float across = ${f(TAPE_M / 2)} - abs(vLid.x), lap = vLid.z + ${f(TAPE_LAP_M)} - abs(vLid.y);
  float tape = cargoInside(across, lidPx.x) * cargoInside(lap, lidPx.y), inner = min(across, lap), innerPx = lidPx.x;
  if (heavy) {
    look.shade -= 0.20 * cargoLine(abs(rim - 0.0135) - 0.0045, 0.0014, max(px.x, px.y));
    float strip = ${f(TAPE_M / 2)} - abs(abs(vLid.y) - vLid.z), cover = cargoInside(strip, lidPx.y);
    if (cover >= tape) { tape = cover; inner = strip; innerPx = lidPx.y; }
  }
  cargoTape(look, tape, cargoOcclusion(inner, max(0.0025, innerPx)));
}`

/**
 * Thùng gỗ: ván, khung viền, nẹp chéo chữ X trên mặt bên, đầu đinh. Mỗi điểm thuộc đúng một thanh: chọn thanh trước (`tone` độ sáng,
 * `inset` khoảng cách tới mép thanh, `cut` độ đậm của mép), rồi vẽ mép và bóng của thanh nổi hơn một lần.
 */
const CRATE = `void cargoCrate(inout CargoLook look, vec2 px) {
  bool lid = vLid.w > 1.5, upright = lid && vFace.w > vFace.z;
  vec2 at = upright ? vFace.yx : vFace.xy, size = upright ? vFace.wz : vFace.zw, apx = upright ? px.yx : px;
  float board = min(0.06, 0.16 * min(size.x, size.y)), pxMax = max(px.x, px.y);
  vec2 frame = abs(at) - size * 0.5 + board, along = normalize(size * 0.5 - board), cross2 = at * along.yx;
  float span = size.y - 2.0 * board, count = max(1.0, floor(span / 0.12 + 0.5)), pitch = span / count;
  float row = (at.y + span * 0.5) / pitch, plank = clamp(floor(row), 0.0, count - 1.0), inRow = row - plank;
  vec3 random = fract((plank + 1.0) * vec3(0.6180, 0.7549, 0.5698));
  float tone = 0.80 + 0.07 * random.z, inset = min(inRow, 1.0 - inRow) * pitch, insetPx = apx.y, cut = 0.50, thick = 0.003;
  float under = 0.42 * board - abs(cross2.x + cross2.y), over = 0.42 * board - abs(cross2.y - cross2.x), rail = max(frame.x, frame.y);
  float gap = lid ? 1.0 : -max(under, over), nail = 1.0;
  vec2 axis = vec2(1.0, 0.0), shift = random.xy;
  if (!lid && max(under, over) > 0.0) {
    bool top = over > 0.0;
    tone = top ? 0.93 : 0.90; inset = top ? over : under; insetPx = pxMax; cut = 0.26; thick = 0.0016;
    axis = vec2(along.x, top ? along.y : -along.y); shift = top ? vec2(0.77, 0.18) : vec2(0.31, 0.62); gap = top ? 1.0 : -over;
  }
  if (rail > 0.0) {
    bool post = frame.x > 0.0;
    tone = post ? 0.99 : 0.97; inset = post ? frame.x : frame.y; insetPx = post ? apx.x : apx.y; cut = 0.30; thick = 0.0018; gap = 1.0;
    axis = post ? vec2(0.0, 1.0) : vec2(1.0, 0.0); shift = post ? vec2(0.55, sign(at.x) * 0.41) : vec2(0.12, sign(at.y) * 0.23);
    if (post) nail = length(vec2(0.5 * board - frame.x, (abs(inRow - 0.5) - 0.24) * pitch));
  }
  look.shade = tone - cut * cargoLine(inset, thick, insetPx) - 0.55 * cargoLine(nail, 0.0036, pxMax)
    - 0.24 * max(cargoOcclusion(gap, 0.018), rail > 0.0 ? 0.0 : cargoOcclusion(-rail, 0.020));
  look.grainCell = ${f(ATLAS_CELL.wood)}; look.grainRate = ${f(1 / 0.6)}; look.grainGain = 0.17;
  look.grainAxis = upright ? axis.yx : axis; look.grainShift = shift;
}`

/** Pallet: chân gỗ 14,4 cm có ba khe luồn càng, phía trên là hàng quấn màng — mép các vòng màng chồng nhau, hơi dốc. */
const PALLET = `void cargoPallet(inout CargoLook look, vec2 px) {
  bool lid = vLid.w > 1.5;
  float base = lid ? 0.0 : min(0.144, 0.16 * vFace.w), up = vFace.y + vFace.w * 0.5 - base, along = vFace.x + vFace.z * 0.5;
  vec2 room = vec2(vFace.z, vFace.w - base), cells = max(vec2(1.0), floor(room / vec2(0.34, 0.27) + 0.5)), box = room / cells;
  vec2 cell = fract(vec2(along, up) / box), near = min(cell, 1.0 - cell) * box;
  float wrap = lid ? 1.0 : fract((up + 0.05 * along) * ${f(1 / 0.21)}) * 0.21;
  bool side = near.x < near.y;
  look.shade = 0.96 - 0.13 * cargoLine(min(near.x, near.y), 0.003, side ? px.x : px.y) - 0.06 * cargoOcclusion(min(near.x, near.y), 0.03)
    + 0.07 * cargoOcclusion(wrap, 0.05) + 0.12 * cargoLine(wrap, 0.0015, px.y) - (lid ? 0.0 : 0.30 * cargoOcclusion(up, 0.020));
  look.grainCell = ${f(ATLAS_CELL.film)}; look.grainRate = ${f(1 / 0.9)}; look.grainGain = 0.10; look.gloss = 0.5;
  if (!lid && up < 0.0) {
    float level = up / base + 1.0, leg = min(0.10, 0.14 * vFace.z), pitch = (vFace.z - leg) / 3.0, bay = floor(along / pitch);
    bool hole = level > 0.15 && level < 0.70 && along - bay * pitch > leg;
    float seam = min(min(abs(level - 0.15), abs(level - 0.70)), abs(level - 0.85)) * base;
    look.shade = hole ? 0.16 + 0.10 * level : 0.88 + 0.14 * level - 0.4 * cargoLine(seam, 0.002, px.y);
    look.wood = hole ? 0.0 : 0.62; look.grainCell = ${f(ATLAS_CELL.wood)}; look.grainRate = 2.0; look.grainGain = hole ? 0.0 : 0.16; look.gloss = 0.0;
    look.grainShift = vec2(floor(level * 6.0) * 0.27, bay * 0.31);
  }
}`

/** Thùng xốp: nhạt, hạt ép, đường cắt của nắp và một vòng băng keo quanh giữa cạnh dài. */
const FOAM = `void cargoFoam(inout CargoLook look, vec2 px) {
  bool lid = vLid.w > 1.5;
  float cut = lid ? 1.0 : vFace.w * 0.5 - vFace.y - min(0.07, 0.22 * vFace.w);
  look.shade = 0.97 + (cut < 0.0 ? 0.0 : 0.10 * cargoOcclusion(cut, 0.012)) - 0.42 * cargoLine(cut, 0.0028, px.y);
  bool taped = lid || (vLid.w < 0.5 && vLid.z > ${f((TAPE_M * 3) / 2)});
  float around = !taped ? 1000.0 : lid ? vLid.y : vFace.x, aroundPx = lid && vFace.w > vFace.z ? px.y : px.x;
  float across = ${f(TAPE_M / 2)} - abs(around), tape = cargoInside(across, aroundPx);
  look.paper = 0.18 * (1.0 - tape); look.grainCell = ${f(ATLAS_CELL.foam)}; look.grainRate = 10.0; look.grainGain = 0.13;
  cargoTape(look, tape, cargoOcclusion(across, max(0.0025, aroundPx)));
}`

/** Bao mềm: vải dệt, hai đường may đứt nét, phồng giữa và nếp nhăn bằng pháp tuyến. */
const BAG = `void cargoBag(inout CargoLook look, vec2 px) {
  vec2 extent = vFace.zw * 0.5, rim = extent - abs(vFace.xy), at = vFace.xy / extent;
  vec2 fold = vFace.xy * vec2(2.069, 0.955) + vec2(0.271, 0.207) * cargoSine(vFace.yx * vec2(1.432, 1.751) + vec2(0.0, 0.318));
  vec2 wave = cargoSine(fold), slope = cargoSine(fold + 0.25);
  look.bend = at * at * at * 0.55 + 0.16 * vec2(slope.x * wave.y, wave.x * slope.y);
  float seam = abs(rim.y - min(0.035, 0.12 * vFace.w)), stitch = fract(vFace.x * ${f(1 / 0.022)});
  float dash = stitch < 0.636 ? 1.0 : clamp(px.x * ${f(2 / 0.022)} - 0.6, 0.0, 1.0);
  look.shade = 1.0 - 0.22 * cargoOcclusion(min(rim.x, rim.y), 0.07) + 0.035 * wave.x * wave.y
    - 0.34 * dash * cargoLine(seam, 0.0016, px.y) - 0.12 * cargoOcclusion(seam, 0.010);
  look.grainCell = ${f(ATLAS_CELL.fabric)}; look.grainRate = ${f(1 / 0.075)}; look.grainGain = 0.16;
}`

/** Chọn bề mặt theo mã. Hạt nhỏ hơn vài điểm ảnh thì tắt: ảnh thu nhỏ sâu hơn sẽ lem sang ô bên cạnh. */
const LOOK = `CargoLook cargoLook(float surface, vec2 px) {
  CargoLook look = CargoLook(0.96, 0.0, 0.0, 0.0, vec2(0.0), vec2(1.0, 0.0), vec2(0.0), 4.0, ${f(ATLAS_CELL.paper)}, 0.05);
  if (surface < 1.5) cargoCarton(look, px, surface > 0.5);
  else if (surface < 2.5) cargoCrate(look, px);
  else if (surface < 3.5) cargoPallet(look, px);
  else if (surface < 4.5) cargoFoam(look, px);
  else if (surface < 5.5) cargoBag(look, px);
  else look.grainGain = 0.0;
  look.grainGain *= clamp(1.625 - 25.0 * max(px.x, px.y) * look.grainRate, 0.0, 1.0);
  return look;
}`

export const CARGO_PACKAGING = [SHARED, CARTON, CRATE, PALLET, FOAM, BAG, LOOK].join('\n')
