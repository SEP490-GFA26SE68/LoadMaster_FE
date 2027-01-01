import { useContext, useMemo } from 'react'
import { FrontSide, Vector2, type WebGLProgramParametersWithUniforms } from 'three'
import { matteShade, useVehicleEnv, VehicleMatteContext } from './vehicle-env-context'

/** Độ đậm của một mặt trong suốt: [chính giữa mặt, viền dáng — nơi mặt nhìn nghiêng]. */
export type RimRange = readonly [number, number]

/** Kính nhuộm nhẹ: nhìn thẳng thấy ghế và vô lăng, nhìn xiên thì đục dần như kính thật. */
export const GLASS_RIM: RimRange = [0.46, 0.9]

function rimShader([center, edge]: RimRange) {
  const range = { value: new Vector2(center, edge) }
  return {
    onBeforeCompile: (shader: WebGLProgramParametersWithUniforms) => {
      shader.uniforms.uRim = range
      shader.fragmentShader = `uniform vec2 uRim;\n${shader.fragmentShader.replace('#include <opaque_fragment>', `
        float rim = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.2);
        diffuseColor.a *= mix(uRim.x, uRim.y, rim);
        #include <opaque_fragment>`)}`
    },
    customProgramCacheKey: () => 'vehicle-rim',
  }
}

/**
 * Vật liệu mặt trong suốt của xe: vỏ mờ quanh lòng thùng và kính. Hai mức đậm là uniform nên mọi mặt như vậy dùng **chung một chương
 * trình đổ bóng**; màu đỉnh có kênh thứ tư thì nhân thêm vào độ đậm. Không ghi độ sâu (hàng, ghế luôn thấy qua nó), mặt đơn, không đổ bóng.
 * Tier thấp là Lambert như phần sơn (`VehiclePaint`).
 */
export function RimMaterial({ range, roughness, metalness, reflect }: {
  range: RimRange; roughness: number; metalness: number
  /** Độ phản chiếu ảnh studio (chỉ tier có ảnh đó) */
  reflect: number
}) {
  const [center, edge] = range
  const rim = useMemo(() => rimShader([center, edge]), [center, edge])
  const env = useVehicleEnv()
  const matte = useContext(VehicleMatteContext)
  const shade = useMemo(() => matteShade(metalness), [metalness])
  if (matte) return <meshLambertMaterial key={`${center}-${edge}`} vertexColors color={shade} transparent depthWrite={false} side={FrontSide} {...rim} />
  return <meshStandardMaterial key={`${center}-${edge}`} vertexColors transparent depthWrite={false} side={FrontSide}
    roughness={roughness} metalness={metalness} {...env(reflect)} {...rim} />
}
