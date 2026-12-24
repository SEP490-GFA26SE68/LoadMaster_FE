import { useEffect, useRef, useState } from 'react'
import type { DriveKit } from './drive-chunk'
import type { DriveLeg, DriveRun } from './drive-types'

type Legs = readonly (DriveLeg | null)[]

const NO_LEGS: Legs = []

/**
 * Số của từng chặng, tính ở luồng phụ (`computeLegs`); chặng chưa tính xong là `null`. Chặng 1 về trước và xe chỉ lăn bánh khi nó đã có số
 * (`factsReady`); các chặng sau về một lượt nên cả chuyến chỉ thêm hai lần vẽ lại.
 *
 * Bấm chạy lại cùng phương án thì dùng lại bộ số đã đủ, không mở luồng phụ lần nữa. Số chỉ phụ thuộc chỗ xếp và xe, nên dời kiện hay đổi
 * phương án — mảng chỗ xếp khác — là tính lại.
 */
export function useDriveFacts(kit: DriveKit | null, run: DriveRun | null): Legs {
  const [facts, setFacts] = useState<{ run: DriveRun | null; legs: Legs }>({ run: null, legs: NO_LEGS })
  const known = useRef<Pick<DriveRun, 'placements' | 'cargo'> & { legs: Legs } | null>(null)
  useEffect(() => {
    if (!kit || !run) return
    const { placements, cargo, stops, controls } = run
    if (known.current?.placements === placements && known.current.cargo.vehicle === cargo.vehicle) {
      setFacts({ run, legs: known.current.legs })
      controls.factsReady()
      return
    }
    let legs: Legs = stops.map(() => null)
    return kit.computeLegs({ cargo, stops }, ({ from, legs: done }) => {
      legs = legs.map((leg, index) => done[index - from] ?? leg)
      if (!legs.includes(null)) known.current = { placements, cargo, legs }
      setFacts({ run, legs })
      if (from === 0) controls.factsReady()
    })
  }, [kit, run])
  return facts.run === run ? facts.legs : NO_LEGS
}
