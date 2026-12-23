import { useFrame, useThree } from '@react-three/fiber'
import { memo, useEffect, useMemo, useRef } from 'react'
import { CanvasTexture, PlaneGeometry, SRGBColorSpace, Vector3, type Group, type Mesh, type MeshBasicMaterial } from 'three'
import { stopColor, stopForegroundToken } from '@/lib/stops'
import { readToken } from '@/lib/tokens'
import { useDisposeOnChange } from '../scene/useDisposeOnChange'
import type { DriveStage } from './drive-stage'
import { spanAt, stopTravel } from './drive-timeline'
import type { DriveControls } from './drive-types'
import { roadPoint } from './road-geometry'
import { MARK, markAhead, markOpacity } from './stop-marks'
import type { BodyPivot } from './suspension'

const NO_RAYCAST = () => null
/** Ảnh biển: 160 px mỗi mét rưỡi là đủ nét ở khung cận cảnh lúc dỡ hàng. */
const PX = { width: 160, height: 480, disc: 72, ring: 78, pole: 14 }
/** Phông có sẵn ở mọi máy, như biển số xe: không chờ phông web tải. */
const FONT = 'Arial, Helvetica, sans-serif'

/** Biển tròn mang số và màu của điểm giao trên một cột mảnh. */
function markTexture(stopNumber: number) {
  const canvas = document.createElement('canvas')
  canvas.width = PX.width
  canvas.height = PX.height
  const g = canvas.getContext('2d')
  if (!g) return null
  const center = PX.width / 2
  g.fillStyle = readToken('--n-300')
  g.fillRect(center - PX.pole / 2, center, PX.pole, PX.height - center)
  g.beginPath(); g.arc(center, center, PX.ring, 0, Math.PI * 2); g.fill()
  g.fillStyle = stopColor(stopNumber)
  g.beginPath(); g.arc(center, center, PX.disc, 0, Math.PI * 2); g.fill()
  g.fillStyle = readToken(stopForegroundToken(stopNumber))
  g.textAlign = 'center'; g.textBaseline = 'middle'
  const size = stopNumber > 9 ? 78 : 96
  g.font = `700 ${size}px ${FONT}`
  g.fillText(String(stopNumber), center, center + size * 0.05)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function markPlane() {
  return new PlaneGeometry(MARK.width, MARK.height).translate(0, MARK.height / 2, 0)
}

function Mark({ stopNumber, geometry }: { stopNumber: number; geometry: PlaneGeometry }) {
  const gl = useThree((state) => state.gl)
  const texture = useMemo(() => markTexture(stopNumber), [stopNumber])
  useDisposeOnChange(texture)
  // Đưa ảnh lên GPU ngay lúc chuẩn bị: để tới khung đầu tiên biển hiện ra thì xe khựng giữa đường
  useEffect(() => { if (texture) gl.initTexture(texture) }, [gl, texture])
  return <mesh name={`drive-stop-${stopNumber}`} geometry={geometry} visible={false} raycast={NO_RAYCAST}>
    <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
  </mesh>
}

/**
 * Biển số của các điểm giao: đứng yên trên mặt đường và luôn quay mặt về phía máy quay. Mỗi điểm một tấm, mỗi khung hình vẽ nhiều nhất hai —
 * điểm đang tới và điểm vừa rời (`stop-marks`). Đứng sau vòng ghi khung (`DriveScene`, ưu tiên −1) nên đọc đúng chỗ của xe ở khung này.
 */
export const StopMarkers = memo(function StopMarkers({ controls, stopNumbers, stage, pivot, boxLength }: {
  controls: DriveControls; stopNumbers: readonly number[]; stage: DriveStage; pivot: BodyPivot; boxLength: number
}) {
  const group = useRef<Group>(null)
  const geometry = useMemo(() => markPlane(), [])
  useDisposeOnChange(geometry)
  const eye = useRef(new Vector3())

  useFrame(({ camera }) => {
    if (!group.current) return
    const ms = controls.time()
    const span = spanAt(controls.timeline, ms)
    const { travelM, bend } = stage.place
    group.current.worldToLocal(eye.current.copy(camera.position))
    group.current.children.forEach((child, index) => {
      const ahead = markAhead(pivot.x, boxLength, stopTravel(controls.timeline, index), travelM)
      const opacity = markOpacity(span, ms, index, ahead)
      child.visible = opacity > 0.004
      if (!child.visible) return
      const { x, z } = roadPoint(ahead, MARK.lateral, bend)
      child.position.set(pivot.x + x, pivot.groundY, pivot.z + z)
      child.rotation.y = Math.atan2(eye.current.x - child.position.x, eye.current.z - child.position.z)
      ;((child as Mesh).material as MeshBasicMaterial).opacity = opacity
    })
  })

  return <group ref={group} name="drive-stops">
    {stopNumbers.map((stopNumber) => <Mark key={stopNumber} stopNumber={stopNumber} geometry={geometry} />)}
  </group>
})
