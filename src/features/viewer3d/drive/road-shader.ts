import { BackSide, ShaderMaterial, Vector3, Vector4, type Color } from 'three'
import type { GroundFootprint } from '../scene/ground-plane'
import { FADE, LANE_HALF, ROAD, ROAD_EDGE, ROAD_LENGTH, STRAIGHT_BEND } from './road-geometry'

/**
 * Vật liệu của con đường "Chạy giả định". Cả thế giới dời bằng vài số ghi mỗi khung hình (`RoadUniforms`, dùng chung cho mặt đường và cảnh
 * bên đường): không buffer nào ghi lại, không vật nào đổi ma trận. Công thức uốn đường chép từ `road-geometry.ts` kèm đúng hằng số của nó.
 */
export type RoadUniforms = {
  /** Quãng đã đi (m), và độ cong của đường (1/m, dương là đường phía trước rẽ sang trái xe). */
  uTravel: { value: number }
  uBend: { value: number }
  /** Giữa hai cầu xe: x, cao độ mặt đường, z của tim xe. */
  uPivot: { value: Vector3 }
  /** Phía máy quay (−1 … 1) và đoạn đường nằm giữa máy quay với xe: vật đứng ở đó mờ đi, không gì lướt ngang trước xe. */
  uView: { value: Vector3 }
  /** Đèn pha đang sáng bao nhiêu (0 … 1). */
  uHead: { value: number }
  /** Cả con đường rõ tới đâu (0 … 1): hiện dần lúc rời kho. */
  uShow: { value: number }
}

export const createRoadUniforms = (): RoadUniforms => ({
  uTravel: { value: 0 }, uBend: { value: 0 }, uPivot: { value: new Vector3() }, uView: { value: new Vector3() }, uHead: { value: 0 }, uShow: { value: 0 },
})

/** Vạch đứt: một chu kỳ (m), nửa là vạch. Chia hết `ROAD_LENGTH` để quãng đã đi quay vòng mà vạch không nhảy. */
const DASH = 6
const number = (value: number) => value.toFixed(5)

const ROAD_AT = `
uniform float uBend;
uniform vec3 uPivot;
vec3 roadAt(float s, float lateral) {
  float heading = uBend * s;
  bool straight = abs(uBend) < ${number(STRAIGHT_BEND)};
  float x = straight ? -s : -sin(heading) / uBend;
  float z = straight ? uBend * s * s * 0.5 : (1.0 - cos(heading)) / uBend;
  return uPivot + vec3(x + lateral * sin(heading), 0.0, z + lateral * cos(heading));
}
float roadFade(float s) { return 1.0 - smoothstep(${number(FADE.from)}, ${number(FADE.to)}, abs(s)); }
`

const ROAD_VERTEX = `${ROAD_AT}
varying vec2 vRoad;
varying vec2 vGround;
void main() {
  vRoad = position.xz;
  vec3 place = roadAt(position.x, position.z);
  vGround = place.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
}
`

/**
 * Mặt đường. `stripe`: vạch mảnh hơn một điểm ảnh thì nhạt dần theo phần nó che, không nhấp nháy. `outside`: bóng tiếp xúc của xe, hình chữ nhật
 * bo góc, mép tan dần. `beam`: vệt đèn pha trên mặt đường, trước mũi xe.
 */
const ROAD_FRAGMENT = `
uniform float uTravel;
uniform float uHead;
uniform float uShow;
uniform vec3 uAsphalt;
uniform vec3 uVerge;
uniform vec3 uPaint;
uniform vec3 uLamp;
uniform vec4 uFoot;
uniform float uContact;
varying vec2 vRoad;
varying vec2 vGround;
float roadFade(float s) { return 1.0 - smoothstep(${number(FADE.from)}, ${number(FADE.to)}, abs(s)); }
float stripe(float d, float halfWidth, float blur) {
  return (1.0 - smoothstep(halfWidth - blur, halfWidth + blur, abs(d))) * min(1.0, 2.0 * halfWidth / blur);
}
void main() {
  float lateral = vRoad.y;
  float mark = vRoad.x + uTravel;
  float blur = max(fwidth(lateral), 0.0005);
  float blurAlong = max(fwidth(mark), 0.0005);
  float asphalt = smoothstep(${number(ROAD_EDGE.right)} - blur, ${number(ROAD_EDGE.right)} + blur, lateral)
    * (1.0 - smoothstep(${number(ROAD_EDGE.left)} - blur, ${number(ROAD_EDGE.left)} + blur, lateral));
  vec3 color = mix(uVerge, uAsphalt, asphalt);
  float side = 1.0 - smoothstep(8.0, 21.0, abs(lateral - ${number(LANE_HALF)}));
  float alpha = mix(0.6 * side, 0.94, asphalt);
  float dash = 1.0 - smoothstep(${number(DASH / 4)} - blurAlong, ${number(DASH / 4)} + blurAlong, abs(mod(mark, ${number(DASH)}) - ${number(DASH / 2)}));
  float paint = max(stripe(lateral - ${number(LANE_HALF)}, 0.07, blur) * dash,
    max(stripe(lateral + ${number(LANE_HALF)}, 0.06, blur), stripe(lateral - ${number(LANE_HALF * 3)}, 0.06, blur)));
  color = mix(color, uPaint, paint * 0.8);
  vec2 q = abs(vGround - uFoot.xy) - uFoot.zw + 0.35;
  float outside = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.35;
  color *= 1.0 - uContact * (1.0 - smoothstep(-0.6, 0.9, outside));
  vec2 beam = vec2((uFoot.x - uFoot.z - vGround.x - 5.5) / 4.6, (vGround.y - uFoot.y) / 1.8);
  color += uLamp * uHead * exp(-1.7 * dot(beam, beam));
  gl_FragColor = vec4(color, alpha * uShow * roadFade(vRoad.x));
  #include <colorspace_fragment>
}
`

/** Hai bên đường. Cả khối của một vật cùng độ rõ: vật đã tan hẳn thì gom về một điểm, không tốn điểm ảnh nào. */
const SIDE_VERTEX = `${ROAD_AT}
uniform float uTravel;
uniform float uShow;
uniform vec3 uView;
attribute float anchor;
attribute vec3 tint;
varying vec4 vTint;
void main() {
  float s = mod(anchor - uTravel + ${number(ROAD.behind)}, ${number(ROAD_LENGTH)}) - ${number(ROAD.behind)};
  float heading = uBend * s;
  vec3 place = roadAt(s, position.z) + vec3(-cos(heading), 0.0, sin(heading)) * position.x;
  place.y += position.y;
  float between = smoothstep(uView.y - 5.0, uView.y, s) * (1.0 - smoothstep(uView.z, uView.z + 5.0, s));
  float hidden = between * clamp(sign(position.z) * uView.x, 0.0, 1.0);
  vTint = vec4(tint, uShow * roadFade(s) * (1.0 - hidden));
  gl_Position = vTint.a < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * modelViewMatrix * vec4(place, 1.0);
}
`

const SIDE_FRAGMENT = `
varying vec4 vTint;
void main() {
  gl_FragColor = vTint;
  #include <colorspace_fragment>
}
`

export type RoadColors = { asphalt: Color; verge: Color; paint: Color; lamp: Color }

/** Mặt đường, vạch kẻ, lề đất, bóng tiếp xúc của xe và vệt đèn pha: một mặt phẳng, một lần vẽ. */
export function roadMaterial(shared: RoadUniforms, colors: RoadColors, footprint: GroundFootprint, contact: number): ShaderMaterial {
  const { x0, x1, halfWidth, centerZ } = footprint
  return new ShaderMaterial({
    name: 'drive-road', vertexShader: ROAD_VERTEX, fragmentShader: ROAD_FRAGMENT, transparent: true, depthWrite: false, toneMapped: false,
    uniforms: {
      ...shared, uAsphalt: { value: colors.asphalt }, uVerge: { value: colors.verge }, uPaint: { value: colors.paint }, uLamp: { value: colors.lamp },
      uFoot: { value: new Vector4((x0 + x1) / 2, centerZ, (x1 - x0) / 2, halfWidth) }, uContact: { value: contact },
    },
  })
}

/** Cảnh bên đường. Lưới dựng theo (dọc đường, cao, ngang) nên khi đặt vào cảnh mặt trước thành mặt sau: vẽ mặt sau là vẽ đúng mặt ngoài. */
export function roadsideMaterial(shared: RoadUniforms): ShaderMaterial {
  return new ShaderMaterial({
    name: 'drive-roadside', vertexShader: SIDE_VERTEX, fragmentShader: SIDE_FRAGMENT, transparent: true, side: BackSide, toneMapped: false,
    uniforms: { ...shared },
  })
}
