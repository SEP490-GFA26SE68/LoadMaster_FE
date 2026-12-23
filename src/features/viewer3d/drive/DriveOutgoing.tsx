import { useFrame } from '@react-three/fiber'
import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { BoxGeometry, Color, InstancedBufferAttribute, Matrix4, MeshLambertMaterial, type InstancedMesh } from 'three'
import type { VehicleConfig } from '@/domain/models'
import { createColorContext, placementColor } from '../colors'
import { unloadPath } from '../operations/unload-path'
import { useDisposeOnChange } from '../scene/useDisposeOnChange'
import type { ColorMode } from '../viewer-types'
import { spanAt } from './drive-timeline'
import type { DriveRun } from './drive-types'
import { createFlights, movedShare, outgoingCapacity, outgoingStop, type OutgoingGroup } from './outgoing'

const NO_RAYCAST = () => null
/** Kiện đang bay ra mờ hơn kiện nằm trong thùng, cùng mức với lượt dỡ của Planner. */
const SOLID = 0.85

/** Lambert với độ đục riêng từng kiện (thuộc tính `fade`): một lần vẽ cho mọi kiện đang bay. */
export function outgoingMaterial() {
  const material = new MeshLambertMaterial({ name: 'drive-outgoing', transparent: true, depthWrite: false })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float fade;\nvarying float vFade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = fade;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFade;')
      .replace('#include <opaque_fragment>', 'diffuseColor.a *= vFade;\n#include <opaque_fragment>')
  }
  material.customProgramCacheKey = () => 'drive-outgoing'
  return material
}

function outgoingGeometry(capacity: number) {
  return new BoxGeometry(1, 1, 1).setAttribute('fade', new InstancedBufferAttribute(new Float32Array(capacity), 1))
}

/** Đặt một nhóm vào lưới từ chỗ `slot`; trả chỗ trống kế tiếp. */
function createWriter(colors: ReadonlyMap<string, Color>) {
  const matrix = new Matrix4()
  return (mesh: InstancedMesh, slot: number, { boxes, distance, lift }: OutgoingGroup, index: number, t: number) => {
    const box = boxes[index]
    if (!box || slot >= mesh.instanceMatrix.count) return slot
    const { dx, dy, opacity } = unloadPath(t, box.stuck ? { distance: 0, lift: 0 } : { distance, lift })
    if (opacity <= 0.004) return slot
    matrix.makeScale(...box.size).setPosition(box.center[0] + dx, box.center[1] + dy, box.center[2])
    mesh.setMatrixAt(slot, matrix)
    mesh.setColorAt(slot, colors.get(box.id) ?? WHITE)
    mesh.geometry.getAttribute('fade').setX(slot, opacity * SOLID)
    return slot + 1
  }
}

const WHITE = new Color('white')

/** Ghi số kiện đang vẽ và báo GPU các ô vừa đổi. */
function publish(mesh: InstancedMesh, count: number) {
  mesh.count = count
  mesh.visible = count > 0
  if (count === 0) return
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  mesh.geometry.getAttribute('fade').needsUpdate = true
}

/**
 * Kiện đang rời thùng khi "Chạy giả định" dỡ hàng, và nhóm kiện chắn đưa ra tạm rồi đặt lại. Một lần vẽ. Kiện gốc do bảng tông của
 * `drive-semantics` ẩn đúng lúc bản bay bắt đầu. Chế độ cảnh tĩnh không có kiện nào bay.
 */
export const DriveOutgoing = memo(function DriveOutgoing({ run, vehicle, colorMode, material }: {
  run: DriveRun; vehicle: VehicleConfig; colorMode: ColorMode; material: MeshLambertMaterial
}) {
  const { controls, placements, stops } = run
  const mesh = useRef<InstancedMesh>(null)
  const capacity = outgoingCapacity(stops)
  const geometry = useMemo(() => outgoingGeometry(capacity), [capacity])
  useDisposeOnChange(geometry)
  const groups = useMemo(() => {
    const byId = new Map(placements.map((placement) => [placement.id, placement]))
    return stops.map((stop) => outgoingStop(stop, byId, vehicle))
  }, [placements, stops, vehicle])
  const write = useMemo(() => {
    const context = createColorContext({ placements })
    return createWriter(new Map(placements.map((placement) => [placement.id, new Color(placementColor(placement, colorMode, context))])))
  }, [placements, colorMode])
  // Lượt mới bắt đầu lại từ giây 0: `step` tự bỏ những kiện đang bay của lượt trước
  const [flights] = useState(createFlights)

  // Bảng màu từng kiện phải có trước lúc dịch shader: thêm sau là một shader khác, dịch lại giữa lúc xe đang chạy
  useLayoutEffect(() => {
    if (!mesh.current) return
    mesh.current.setColorAt(0, WHITE)
    publish(mesh.current, 0)
  }, [geometry])

  useFrame(() => {
    const target = mesh.current
    if (!target || controls.still) return
    const ms = controls.time()
    const snapshot = controls.getSnapshot()
    const group = groups[snapshot.stopIndex]
    let count = 0
    const flying = flights.step(ms, snapshot)
    if (group) {
      for (const { index, t } of flying) count = write(target, count, group.order, index, t)
      const share = movedShare(spanAt(controls.timeline, ms), ms)
      if (share !== null) for (let index = 0; index < group.moved.boxes.length; index++) count = write(target, count, group.moved, index, share)
    }
    publish(target, count)
  })

  return <instancedMesh ref={mesh} name="drive-outgoing" args={[geometry, material, capacity]} frustumCulled={false} raycast={NO_RAYCAST} />
})
