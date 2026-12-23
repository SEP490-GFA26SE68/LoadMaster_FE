import { useMemo } from 'react'
import { SmokePuffs } from '../scene/SmokePuffs'
import type { SmokeSource } from '../scene/smoke'
import type { StorySource } from '../story/story-clock'
import { PUFFS, puffAt, smokeActive } from './exhaust-smoke'

/** Khói lúc xe rời kho ở trang giới thiệu, theo thời gian chuyện. Nằm ngoài nhóm xe: khói ở lại chỗ nó sinh ra khi xe lăn bánh đi. */
export function ExhaustSmoke({ story }: { story: StorySource }) {
  const source = useMemo((): SmokeSource => ({
    count: PUFFS.length, time: () => story.time(), active: smokeActive,
    write: (out, index, ms) => {
      const frame = puffAt(PUFFS[index]!, ms)
      if (!frame) return false
      out.x = frame.center[0]
      out.y = frame.center[1]
      out.z = frame.center[2]
      out.size = frame.size
      out.alpha = frame.alpha
      return true
    },
  }), [story])
  return <SmokePuffs name="landing-exhaust-smoke" source={source} />
}
