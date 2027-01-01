import { useState } from 'react'
import { ROAD_SETS } from '../scene-images'
import { useSceneImages } from '../useSceneImages'
import type { Light } from '../yard/yard-view'

/** Các bộ ánh sáng đã tải và bộ đang hiện. Kéo sang giờ khác thì bộ cũ ở lại tới khi bộ mới tải xong; tải hỏng thì giữ bộ cũ. */
export function useLightStack(wanted: Light, first: Light): { readonly lights: readonly Light[]; readonly shown: Light } {
  const [lights, setLights] = useState<readonly Light[]>([first])
  const [shown, setShown] = useState(first)
  const state = useSceneImages(ROAD_SETS[wanted])

  const isReady = lights.includes(wanted) || state === 'ready'
  if (isReady && !lights.includes(wanted)) setLights([...lights, wanted])
  if (isReady && shown !== wanted) setShown(wanted)
  return { lights, shown }
}
