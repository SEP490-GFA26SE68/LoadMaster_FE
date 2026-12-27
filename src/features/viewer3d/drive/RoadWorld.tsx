import { useEffect, useMemo } from 'react'
import { BufferGeometry, Color, Float32BufferAttribute } from 'three'
import { readToken } from '@/lib/tokens'
import { tokenRgb } from '../scene/flat-geometry'
import type { GroundFootprint } from '../scene/ground-plane'
import { useDisposeOnChange } from '../scene/useDisposeOnChange'
import type { DriveDress } from './drive-quality'
import { roadStrip } from './road-geometry'
import { roadsideScenery, TONES } from './road-scenery'
import { roadMaterial, roadsideMaterial, type RoadUniforms } from './road-shader'

const NO_RAYCAST = () => null

/** Màu của từng mã trong `road-scenery`: token và độ đậm. Cây và nhà cùng sắc với nền tối, để xe vẫn là thứ sáng nhất. */
const TONE_COLORS: Readonly<Record<keyof typeof TONES, readonly [token: `--${string}`, factor: number]>> = {
  post: ['--n-300', 0.8], band: ['--red-500', 0.8], pole: ['--n-500', 0.6], glow: ['--amber-50', 1],
  trunk: ['--n-700', 0.9], leaf: ['--cyan-700', 0.42], leafDark: ['--cyan-800', 0.42],
  wall: ['--n-600', 0.42], roof: ['--n-700', 0.5], window: ['--amber-200', 0.5],
}

function stripGeometry() {
  const { position, index } = roadStrip()
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(position, 3)).setIndex(index)
}

function roadsideGeometry() {
  const { position, anchor, tone, shade, halfVertices } = roadsideScenery()
  const palette = Object.keys(TONES).map((name) => tokenRgb(readToken(TONE_COLORS[name as keyof typeof TONES][0]), TONE_COLORS[name as keyof typeof TONES][1]))
  const lit: readonly number[] = [TONES.glow, TONES.window]
  const tint = tone.flatMap((code, i) => (palette[code] ?? [0, 0, 0]).map((channel) => channel * (lit.includes(code) ? 1 : shade[i] ?? 1)))
  const geometry = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(position, 3))
    .setAttribute('anchor', new Float32BufferAttribute(anchor, 1)).setAttribute('tint', new Float32BufferAttribute(tint, 3))
  geometry.userData.halfVertices = halfVertices
  return geometry
}

/**
 * Con đường của "Chạy giả định": hai lần vẽ — mặt đường (`road-shader`) và cảnh bên đường. Xe đứng yên, `uniforms` do `DriveScene` ghi mỗi
 * khung hình dời cả hai. Không bắt chuột, không đổ bóng, không cắt theo khung nhìn: chỗ đứng thật chỉ shader biết.
 */
export function RoadWorld({ footprint, uniforms, dress, contact }: {
  footprint: GroundFootprint; uniforms: RoadUniforms; dress: DriveDress; contact: number
}) {
  const strip = useMemo(() => stripGeometry(), [])
  const roadside = useMemo(() => roadsideGeometry(), [])
  const road = useMemo(() => roadMaterial(uniforms, {
    asphalt: new Color(readToken('--n-800')).multiplyScalar(0.9), verge: new Color(readToken('--border-dark')).multiplyScalar(0.62),
    paint: new Color(readToken('--n-200')), lamp: new Color(readToken('--amber-50')).multiplyScalar(0.16),
  }, footprint, contact), [uniforms, footprint, contact])
  const side = useMemo(() => roadsideMaterial(uniforms), [uniforms])
  useDisposeOnChange(strip)
  useDisposeOnChange(roadside)
  useDisposeOnChange(road)
  useDisposeOnChange(side)
  useEffect(() => {
    roadside.setDrawRange(0, dress.scenery === 1 ? Infinity : dress.scenery === 0 ? 0 : Number(roadside.userData.halfVertices))
  }, [roadside, dress.scenery])
  return <group name="drive-world">
    <mesh name="drive-road" geometry={strip} material={road} frustumCulled={false} renderOrder={-2} raycast={NO_RAYCAST} />
    <mesh name="drive-roadside" geometry={roadside} material={side} frustumCulled={false} renderOrder={-1} visible={dress.scenery > 0} raycast={NO_RAYCAST} />
  </group>
}
