import { useEffect, useState } from 'react'
import bay from '@/assets/dock-yard/inspect-bay.webp'
import closed from '@/assets/dock-yard/inspect-closed.webp'
import logo from '@/assets/dock-yard/inspect-logo.webp'
import open from '@/assets/dock-yard/inspect-open.webp'

export type InspectArt = { readonly open: HTMLImageElement; readonly closed: HTMLImageElement; readonly logo: HTMLImageElement }
export const BAY_IMAGE = bay

const load = (url: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(url))
    image.src = url
  })

/** Ảnh của cảnh soi: chỉ tải khi có phương án để soi. Còn `null` (đang tải, hoặc tải hỏng) thì cảnh đứng ở cửa, bản chữ nói thay. */
export function useInspectArt(isWanted: boolean): InspectArt | null {
  const [art, setArt] = useState<InspectArt | null>(null)
  const isMissing = isWanted && art === null
  useEffect(() => {
    if (!isMissing) return
    let alive = true
    Promise.all([load(open), load(closed), load(logo), load(bay)]).then(
      ([openImage, closedImage, logoImage]) => {
        if (alive) setArt({ open: openImage, closed: closedImage, logo: logoImage })
      },
      () => undefined,
    )
    return () => {
      alive = false
    }
  }, [isMissing])
  return art
}
