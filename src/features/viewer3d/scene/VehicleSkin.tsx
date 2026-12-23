import { DoubleSide, type BufferGeometry } from 'three'
import { GLASS_RIM, RimMaterial } from './RimMaterial'
import { useDisposeOnChange } from './useDisposeOnChange'
import { useVehicleEnv } from './vehicle-env-context'

/**
 * Vỏ sơn mặt cong một draw và kính một draw của đầu xe, van lẫn cabin xe tải: cùng vật liệu nên hai loại xe dùng chung shader. Bản đủ là kính
 * trong nhìn thấy ghế, vô lăng; bản gọn là kính đặc. Kính không đổ bóng.
 */
export function VehicleSkin({ name, skin, glass, shadows, simple }: {
  name: 'van' | 'cab'; skin: BufferGeometry; glass: BufferGeometry; shadows: boolean; simple: boolean
}) {
  useDisposeOnChange(skin)
  useDisposeOnChange(glass)
  const env = useVehicleEnv()
  return <>
    <mesh name={`${name}-skin`} geometry={skin} castShadow={shadows}>
      <meshStandardMaterial vertexColors roughness={0.32} metalness={0.18} {...env(0.55)} side={DoubleSide} />
    </mesh>
    <mesh name={`${name}-glass`} geometry={glass}>
      {simple
        ? <meshStandardMaterial vertexColors roughness={0.12} metalness={0.5} {...env(1)} />
        : <RimMaterial range={GLASS_RIM} roughness={0.08} metalness={0.4} reflect={1} />}
    </mesh>
  </>
}
