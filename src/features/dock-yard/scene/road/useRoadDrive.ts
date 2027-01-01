import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { HOUSES, loopOffset, ROAD_LAYERS, type RoadLayout } from './road-layers'

/** Xe trong cảnh: đang chạy đều · đứng ở điểm giao · theo thước giờ người xem đang kéo. */
export type DriveMode = 'cruise' | 'parked' | 'scrub'

const CRUISE_MPS = 7
const WHEEL_RADIUS_M = 0.44
/** Khi chạy đều, biển chỉ hướng lại hiện sau chừng này mét: dài hơn bề ngang của cảnh ở mọi cỡ màn. */
const GUIDE_EVERY_M = 110
/** Nhịp khung tối đa được tính, để tab vừa hiện lại không nhảy một quãng dài. */
const MAX_STEP_S = 0.05

type Drive = {
  /** Quãng đã chạy đều, tách khỏi chỗ trên thước giờ. */
  base: number
  position: number
  speed: number
  /** `base` lúc các biển mốc được đặt xuống đường. */
  signBase: number
  guideBase: number
}

function paint(stage: HTMLElement, drive: Drive, layout: RoadLayout, still: boolean) {
  const { metre, signAt } = layout
  const world = drive.base + drive.position
  const move = (selector: string, shift: (element: HTMLElement) => string) => {
    for (const element of stage.querySelectorAll<HTMLElement>(selector)) element.style.transform = shift(element)
  }
  for (const layer of ROAD_LAYERS) move(`[data-road-layer="${layer.name}"]`, () => `translate3d(${-loopOffset(layer, layout, world)}px, 0, 0)`)
  const drift = world * HOUSES.density * layout.far
  const loop = HOUSES.loop * HOUSES.density * layout.far
  move('[data-road-house]', ({ dataset }) => {
    const length = HOUSES.length * HOUSES.density * layout.far
    const place = Number(dataset.roadHouse) * HOUSES.density * layout.far - drift + length
    return `translate3d(${(((place % loop) + loop) % loop) - length}px, 0, 0)`
  })
  move('[data-road-sign]', ({ dataset }) => `translate3d(${signAt + (Number(dataset.roadSign) + drive.signBase - world) * metre}px, 0, 0)`)
  const lead = (stage.clientWidth - signAt) / metre + 4
  const guide = still ? 0 : lead - ((((world - drive.guideBase) % GUIDE_EVERY_M) + GUIDE_EVERY_M) % GUIDE_EVERY_M)
  move('[data-road-guide]', () => `translate3d(${signAt + guide * metre}px, 0, 0)`)
  move('[data-road-wheel]', () => `rotate(${world / WHEEL_RADIUS_M}rad)`)
  move('[data-road-truck]', () => `translate3d(0, ${Math.sin(world * 1.9) * 0.6}px, 0)`)
}

/**
 * Cho đường chạy dưới xe. Mỗi khung hình ghi thẳng `transform` vào các lớp, không đi qua state của React; không có gì chuyển động thì vòng
 * lặp dừng hẳn. Giảm chuyển động: đặt thẳng vào chỗ.
 */
export function useRoadDrive(stage: RefObject<HTMLElement | null>, { mode, position, running, reduced, layout, scenery }: {
  mode: DriveMode
  /** Chỗ trên thước giờ (m). */
  position: number
  running: boolean
  reduced: boolean
  layout: RoadLayout
  /** Số bộ phong cảnh đang dựng: thêm bộ mới thì vẽ lại cho khớp chỗ. */
  scenery: number
}) {
  const drive = useRef<Drive>({ base: 0, position, speed: 0, signBase: 0, guideBase: 0 })
  const lastMode = useRef<DriveMode>(mode)

  useLayoutEffect(() => {
    const now = drive.current
    if (lastMode.current !== mode) {
      if (mode === 'cruise') now.guideBase = now.base + position
      if (lastMode.current === 'cruise') now.signBase = now.base
      lastMode.current = mode
    }
    if (reduced) {
      now.position = position
      now.signBase = now.base
    }
    if (stage.current) paint(stage.current, now, layout, reduced)
  }, [stage, mode, position, reduced, layout, scenery])

  useEffect(() => {
    if (reduced) return
    const now = drive.current
    const cruising = mode === 'cruise' && running
    let last: number | null = null
    let frame = 0
    const step = (time: number) => {
      const seconds = last === null ? 0 : Math.min((time - last) / 1000, MAX_STEP_S)
      last = time
      const wanted = cruising ? CRUISE_MPS : 0
      now.speed += (wanted - now.speed) * (1 - Math.exp(-seconds * 3))
      now.base += now.speed * seconds
      now.position += (position - now.position) * (1 - Math.exp(-seconds * 9))
      const isSettled = !cruising && now.speed < 0.02 && Math.abs(position - now.position) < 0.005
      if (isSettled) {
        now.speed = 0
        now.position = position
      }
      if (stage.current) paint(stage.current, now, layout, false)
      if (!isSettled) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [stage, mode, position, running, reduced, layout])
}
