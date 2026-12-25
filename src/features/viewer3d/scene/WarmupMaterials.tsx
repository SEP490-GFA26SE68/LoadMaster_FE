import { Line } from '@react-three/drei'
import { LINE_PROGRAM } from './line-program'
import type { Vec3 } from './units'

const SEGMENT: Vec3[] = [[0, 0, 0], [0, 0, 1]]

/**
 * Vật liệu chỉ lộ ra sau khi mở — dải lối dỡ, kiện đang rời thùng, viền kiện, đường đo — đứng ẩn trong cảnh suốt phiên: không tốn
 * lệnh vẽ nào, shader dịch cùng lượt đầu (`ShaderWarmup`) và không bị huỷ khi vật thật gỡ ra gắn lại ở mỗi bước (three huỷ chương
 * trình lúc vật liệu cuối cùng dùng nó mất đi). Tham số phải khớp vật thật: `e2e/viewer-shader-warmup.spec.ts` canh.
 *
 * `unloading`: có hình kiện rời thùng (`UnloadMotion`) — bậc không hoạt ảnh thì không dịch thứ sẽ không vẽ.
 */
export function WarmupMaterials({ unloading }: { unloading: boolean }) {
  return (
    <group name="warmup-materials" visible={false}>
      <Line points={SEGMENT} segments {...LINE_PROGRAM} />
      <mesh>
        <planeGeometry />
        <meshBasicMaterial transparent />
      </mesh>
      {unloading ? (
        <mesh>
          <boxGeometry />
          <meshStandardMaterial transparent />
        </mesh>
      ) : null}
    </group>
  )
}
