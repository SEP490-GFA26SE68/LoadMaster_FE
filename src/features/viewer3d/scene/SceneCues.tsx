import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { approvedDoor, type SceneCue } from '../scene-cue'
import { SMOOTH_TIME, type SceneControls } from './camera-motion'
import { useSceneRig, type SceneRig } from './scene-rig'

/** Xếp xong cả xe thì máy quay lùi ra thêm chừng này, đủ thấy trọn xe. */
const PULL_BACK = 1.08
const MAX_FRAME_MS = 100

type SceneCuesProps = {
  cue: SceneCue | null
  /** Không hoạt ảnh nào: người xem chọn giảm chuyển động, hoặc chạy giả định đang giữ cửa và máy quay. */
  still: boolean
  /** Máy quay đang ở góc mở đầu và không có gì khác điều khiển nó. */
  atDefaultView: boolean
}

function moveDoors(rig: SceneRig, value: number | null) {
  rig.door.value = value
}

function pullBack(controls: SceneControls) {
  controls.smoothTime = SMOOTH_TIME
  void controls.dollyTo(controls.distance * PULL_BACK, true)
}

/**
 * Hoạt ảnh của cả xe: duyệt xong thì cửa đóng, giữ một nhịp rồi mở lại; phát xong lượt xếp thì máy quay lùi ra, một lần mỗi phiên và chỉ khi
 * người xem chưa tự xoay. Nhịp sáng của từng điểm giao nằm ở vật liệu kiện (`useStopPulse`).
 */
export function SceneCues({ cue, still, atDefaultView }: SceneCuesProps) {
  const rig = useSceneRig()
  const controls = useThree((state) => state.controls) as SceneControls | null
  const invalidate = useThree((state) => state.invalidate)
  const seen = useRef<SceneCue | null>(null)
  const dragged = useRef(false)
  const pulledBack = useRef(false)
  const door = useRef<{ ms: number; started: boolean } | null>(null)

  useEffect(() => {
    if (!controls) return
    const mark = () => { dragged.current = true }
    controls.addEventListener('controlstart', mark)
    return () => controls.removeEventListener('controlstart', mark)
  }, [controls])

  useEffect(() => {
    if (!cue || cue === seen.current) return
    seen.current = cue
    if (still) return
    if (cue.kind === 'approved') {
      door.current = { ms: 0, started: false }
      invalidate()
    }
    if (cue.kind === 'truck-loaded' && controls && atDefaultView && !dragged.current && !pulledBack.current) {
      pulledBack.current = true
      pullBack(controls)
      invalidate()
    }
  }, [atDefaultView, controls, cue, invalidate, still])

  // Chạy giả định mở giữa lúc cửa đang đóng: trả cửa lại ngay, vòng khung của nó nhận cửa từ khung kế
  useEffect(() => {
    if (!still || !door.current || !rig) return
    door.current = null
    moveDoors(rig, null)
    invalidate()
  }, [invalidate, rig, still])

  useFrame((_, delta) => {
    const swing = door.current
    if (!swing || !rig) return
    if (swing.started) swing.ms += Math.min(delta * 1000, MAX_FRAME_MS)
    swing.started = true
    const value = approvedDoor(swing.ms)
    moveDoors(rig, value)
    if (value === null) door.current = null
    // Kể cả khung cuối: cửa đọc `null` ở khung sau đó rồi mới về góc nghỉ
    invalidate()
  })

  return null
}
