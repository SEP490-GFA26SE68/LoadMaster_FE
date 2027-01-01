import { Html } from '@react-three/drei'
import { useMemo } from 'react'
import { Vector3, type Camera, type Object3D } from 'three'
import { useT } from '@/lib/i18n'
import { readToken } from '@/lib/tokens'
import type { VehicleConfig } from '@/domain/models'
import { SCENE_SCALE, type Vec3 } from '../scene/units'
import { SceneTag } from '../scene/SceneTag'
import { placeRearDoorCue, rearDoorCue, type ScreenPoint } from './rear-door-cue'

/**
 * Mũi tên hướng dỡ trên sàn sau cửa kèm nhãn hai dòng. Nhãn đứng dưới mọi nút nổi trên khung (`zIndexRange` 0: phần tử tới sau trong DOM vẽ đè
 * lên nó), và ở góc nhìn từ trên thì dời ra khỏi mặt cửa để không che kiện cuối (`placeRearDoorCue`).
 */
export function RearDoorCue({ vehicle }: { vehicle: VehicleConfig }) {
  const t = useT()
  const x = vehicle.innerLengthCm * SCENE_SCALE, z = vehicle.innerWidthCm * SCENE_SCALE / 2
  const cue = useMemo(() => rearDoorCue(vehicle), [vehicle])
  const points = useMemo(() => new Float32Array([
    x, 0.03, z, x + 0.9, 0.03, z,
    x + 0.9, 0.03, z, x + 0.65, 0.03, z - 0.15,
    x + 0.9, 0.03, z, x + 0.65, 0.03, z + 0.15,
  ]), [x, z])
  return <group>
    <lineSegments raycast={() => null}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[points, 3]} /></bufferGeometry>
      {/* `transparent` dù không mờ: chung shader với cạnh lòng thùng */}
      <lineBasicMaterial color={readToken('--bg')} transparent />
    </lineSegments>
    <Html
      position={cue.anchor}
      zIndexRange={[0, 0]}
      style={{ pointerEvents: 'none' }}
      calculatePosition={(label, camera, frame) => cueOnScreen(cue, label, camera, frame)}
    >
      <span data-rear-door-cue className="block w-max -translate-x-1/2">
        <SceneTag title={t('viewer.cues.rearDoor')}><span className="text-glass-dark-muted">{t('viewer.cues.unloading')}</span></SceneTag>
      </span>
    </Html>
  </group>
}

const scratch = new Vector3()

/** Chiếu nhãn và mặt cửa ra px của khung; `label` là nhóm drei đặt ở điểm neo nên nhóm cha của nó là hệ lòng thùng. */
function cueOnScreen(cue: ReturnType<typeof rearDoorCue>, label: Object3D, camera: Camera, frame: { width: number; height: number }): number[] {
  const bay = (label.parent ?? label).matrixWorld
  const at = (point: Vec3): ScreenPoint => {
    scratch.set(...point).applyMatrix4(bay).project(camera)
    return [(scratch.x + 1) / 2 * frame.width, (1 - scratch.y) / 2 * frame.height]
  }
  const lookingDown = -camera.getWorldDirection(scratch).y
  return [...placeRearDoorCue({ anchor: at(cue.anchor), door: cue.door.map(at), outside: cue.outside.map(at), frame, lookingDown })]
}
