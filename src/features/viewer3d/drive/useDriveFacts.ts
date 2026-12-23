import { useEffect, useState } from 'react'
import type { DriveKit } from './drive-chunk'
import type { DriveLeg, DriveRun } from './drive-types'

type Legs = readonly (DriveLeg | null)[]

const NO_LEGS: Legs = []

/** Chặng sau chờ lúc trình duyệt rảnh, quá hạn thì tính luôn. */
const IDLE_TIMEOUT_MS = 500

function whenIdle(task: () => void): () => void {
  if (typeof requestIdleCallback !== 'function') {
    const timer = window.setTimeout(task, 50)
    return () => window.clearTimeout(timer)
  }
  const handle = requestIdleCallback(task, { timeout: IDLE_TIMEOUT_MS })
  return () => cancelIdleCallback(handle)
}

/**
 * Số của từng chặng, chặng 1 trước; chặng chưa tính xong là `null`. Mỗi chặng một tác vụ riêng để không việc nào giữ luồng chính lâu, và xe
 * chỉ lăn bánh khi chặng 1 đã có số (`factsReady`).
 */
export function useDriveFacts(kit: DriveKit | null, run: DriveRun | null): Legs {
  const [facts, setFacts] = useState<{ run: DriveRun | null; legs: Legs }>({ run: null, legs: NO_LEGS })
  useEffect(() => {
    if (!kit || !run) return
    let legs: Legs = run.stops.map(() => null)
    let cancel = () => {}
    const compute = (index: number) => {
      const done = kit.legFacts(run.cargo, run.stops, index)
      legs = legs.map((leg, at) => at === index ? done : leg)
      setFacts({ run, legs })
      if (index === 0) run.controls.factsReady()
      if (index + 1 < run.stops.length) cancel = whenIdle(() => compute(index + 1))
    }
    const first = window.setTimeout(() => compute(0), 0)
    return () => { window.clearTimeout(first); cancel() }
  }, [kit, run])
  return facts.run === run ? facts.legs : NO_LEGS
}
