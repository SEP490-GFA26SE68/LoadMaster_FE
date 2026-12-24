import { useEffect, useState } from 'react'
import type { DriveKit } from './drive-chunk'
import type { DriveLeg, DriveRun } from './drive-types'

type Legs = readonly (DriveLeg | null)[]

const NO_LEGS: Legs = []

/**
 * Số của từng chặng, tính ở luồng phụ (`computeLegs`); chặng chưa tính xong là `null`. Chặng 1 về trước và xe chỉ lăn bánh khi nó đã có số
 * (`factsReady`); các chặng sau về một lượt nên cả chuyến chỉ thêm hai lần vẽ lại.
 */
export function useDriveFacts(kit: DriveKit | null, run: DriveRun | null): Legs {
  const [facts, setFacts] = useState<{ run: DriveRun | null; legs: Legs }>({ run: null, legs: NO_LEGS })
  useEffect(() => {
    if (!kit || !run) return
    let legs: Legs = run.stops.map(() => null)
    return kit.computeLegs({ cargo: run.cargo, stops: run.stops }, ({ from, legs: done }) => {
      legs = legs.map((leg, index) => done[index - from] ?? leg)
      setFacts({ run, legs })
      if (from === 0) run.controls.factsReady()
    })
  }, [kit, run])
  return facts.run === run ? facts.legs : NO_LEGS
}
