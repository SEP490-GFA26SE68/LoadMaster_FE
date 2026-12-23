import { memo, useEffect, useMemo } from 'react'
import { AddEquation, BufferGeometry, Color, CustomBlending, DoubleSide, Float32BufferAttribute, OneFactor, ShaderMaterial, ZeroFactor } from 'three'
import { readToken } from '@/lib/tokens'
import type { TruckLayout } from '../scene/truck-layout'
import { useDisposeOnChange } from '../scene/useDisposeOnChange'
import { LAMP, LAMP_COUNT } from './drive-lamps'
import { lightGeometry } from './light-geometry'

const NO_RAYCAST = () => null

const LAMP_TOKENS: Readonly<Record<keyof typeof LAMP, `--${string}`>> = {
  head: '--amber-50', tail: '--red-500', brake: '--red-500', left: '--amber-500', right: '--amber-500',
}

/**
 * Mỗi góc của quầng sáng nằm sẵn ở tâm đèn (`light-geometry`), shader trải nó ra vuông góc với máy quay và kéo lại gần 12 cm để thân xe
 * không cắt ngang. Đèn chỉ sáng về phía nó nhìn: nhìn từ sau lưng thì tắt.
 */
const VERTEX = /* glsl */ `
uniform float uPower[${LAMP_COUNT}];
uniform vec3 uTint[${LAMP_COUNT}];
attribute vec2 spot;
attribute vec4 lamp;
varying vec2 vSpot;
varying vec3 vLight;
varying float vBeam;
void main() {
  int group = int(lamp.x + 0.5);
  float power = uPower[group];
  vSpot = spot;
  vBeam = lamp.z > 0.0 ? 0.0 : 1.0;
  vec4 place = modelViewMatrix * vec4(position, 1.0);
  if (lamp.z > 0.0) {
    vec3 look = normalize(-place.xyz);
    vec3 facing = normalize((modelViewMatrix * vec4(lamp.y, 0.0, 0.0, 0.0)).xyz);
    power *= smoothstep(-0.05, 0.6, dot(look, facing));
    place.xy += spot * lamp.zw;
    place.xyz += look * 0.12;
  }
  vLight = uTint[group] * power;
  gl_Position = power < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * place;
}`

const FRAGMENT = /* glsl */ `
varying vec2 vSpot;
varying vec3 vLight;
varying float vBeam;
void main() {
  float glow = pow(max(0.0, 1.0 - length(vSpot)), 2.0);
  float beam = pow(max(0.0, 1.0 - vSpot.x), 1.6) * (1.0 - vSpot.y * vSpot.y) * 0.12;
  gl_FragColor = vec4(vLight * mix(glow, beam, vBeam), 1.0);
  #include <colorspace_fragment>
}`

/** Cộng ánh sáng vào màu mà không đụng độ đục của khung: nền trang nằm dưới canvas trong suốt vẫn giữ nguyên. */
function lightMaterial(powers: number[]) {
  const tint = Array.from({ length: LAMP_COUNT }, () => new Color())
  for (const name of Object.keys(LAMP) as (keyof typeof LAMP)[]) tint[LAMP[name]]?.set(readToken(LAMP_TOKENS[name]))
  return new ShaderMaterial({
    name: 'drive-lights', vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uPower: { value: powers }, uTint: { value: tint } },
    transparent: true, depthWrite: false, toneMapped: false, side: DoubleSide, forceSinglePass: true,
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
  })
}

/**
 * Đèn của xe khi "Chạy giả định": pha, hậu, phanh, xi nhan và luồng sáng của đèn pha — một lần vẽ. Độ sáng từng nhóm đọc thẳng từ `powers`,
 * mảng mà `writeDriveFrame` ghi mỗi khung hình. Chỉ là hình: không đèn nào chiếu lên vật khác, nên không shader nào của cảnh phải dịch lại.
 */
export const VehicleLights = memo(function VehicleLights({ layout, powers, beams, visible }: {
  layout: TruckLayout; powers: number[]; beams: boolean; visible: boolean
}) {
  const geometry = useMemo(() => {
    const { position, spot, lamp, index, glowIndices } = lightGeometry(layout)
    const result = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(position, 3))
      .setAttribute('spot', new Float32BufferAttribute(spot, 2)).setAttribute('lamp', new Float32BufferAttribute(lamp, 4)).setIndex(index)
    result.userData.glowIndices = glowIndices
    return result
  }, [layout])
  const material = useMemo(() => lightMaterial(powers), [powers])
  useDisposeOnChange(geometry)
  useDisposeOnChange(material)
  useEffect(() => { geometry.setDrawRange(0, beams ? Infinity : Number(geometry.userData.glowIndices)) }, [geometry, beams])
  return <mesh name="drive-lights" geometry={geometry} material={material} visible={visible} frustumCulled={false} renderOrder={4} raycast={NO_RAYCAST} />
})
