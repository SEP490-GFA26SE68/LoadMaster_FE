import { useThree } from '@react-three/fiber'
import { useEffect, useSyncExternalStore } from 'react'
import { Vector3 } from 'three'
import type { VehicleConfig } from '@/domain/models'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'
import { REDUCED_SMOOTH_TIME, type SceneControls } from '../scene/camera-motion'
import { NO_INSETS, type Insets } from '../scene/frame-fit'
import type { Vec3 } from '../scene/units'
import { driveFraming } from './drive-camera'
import type { DriveRun } from './drive-types'

/** Lướt sang khung kế chậm hơn lúc đổi góc nhìn: người xem còn đang theo xe chạy. */
const DRIVE_SMOOTH_TIME = 0.45

export type DriveCameraProps = {
  run: DriveRun
  live: boolean
  vehicle: VehicleConfig
  bodyStyle: VehicleBodyStyle | undefined
  /** `false` khi người xem đã tự xoay cảnh: máy quay thôi đổi khung tới khi họ bấm "Theo xe". */
  following: boolean
  insets: Insets | undefined
}

function fly(camera: SceneControls, position: Vec3, target: Vec3, smoothTime: number, animated: boolean) {
  camera.smoothTime = smoothTime
  void camera.setLookAt(...position, ...target, animated)
}

/** Máy quay của lượt chạy: mỗi pha một khung, đổi bên theo từng điểm giao. Thoát chế độ thì về đúng tư thế trước khi vào. */
export function DriveCamera({ run, live, vehicle, bodyStyle, following, insets = NO_INSETS }: DriveCameraProps) {
  const camera = useThree((state) => state.controls) as SceneControls | null
  const width = useThree((state) => state.size.width), height = useThree((state) => state.size.height)
  const invalidate = useThree((state) => state.invalidate)
  const { controls } = run
  const { phase, stopIndex } = useSyncExternalStore(controls.subscribe, controls.getSnapshot)

  useEffect(() => {
    if (!camera) return
    const eye = camera.getPosition(new Vector3()), target = camera.getTarget(new Vector3()), smoothTime = camera.smoothTime
    return () => {
      fly(camera, eye.toArray(), target.toArray(), smoothTime, !controls.still)
      invalidate()
    }
  }, [camera, controls, invalidate])

  useEffect(() => {
    if (!camera || !live || !following) return
    const { position, target } = driveFraming(vehicle, bodyStyle, phase, stopIndex, { width, height, insets })
    fly(camera, position, target, controls.still ? REDUCED_SMOOTH_TIME : DRIVE_SMOOTH_TIME, !controls.still)
    invalidate()
  }, [camera, live, following, vehicle, bodyStyle, phase, stopIndex, width, height, insets, controls, invalidate])

  return null
}
