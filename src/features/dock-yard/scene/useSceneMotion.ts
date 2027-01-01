import { useEffect, useState, type RefObject } from 'react'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'

export type SceneMotion = {
  /** Người dùng chọn giảm chuyển động: mọi thứ ở trạng thái cuối, không có gì để dừng. */
  readonly reduced: boolean
  /** Chuyển động lặp (băng chuyền, đường chạy) đang được phép chạy. */
  readonly running: boolean
  /** Người xem đã bấm dừng. */
  readonly stopped: boolean
  readonly toggle: () => void
}

/** Chuyển động lặp của cảnh: dừng khi người xem bấm dừng, khi tab ẩn và khi cảnh ra khỏi khung nhìn. */
export function useSceneMotion(target: RefObject<HTMLElement | null>): SceneMotion {
  const reduced = usePrefersReducedMotion()
  const [stopped, setStopped] = useState(false)
  const [tabShown, setTabShown] = useState(() => !document.hidden)
  const [inView, setInView] = useState(true)

  useEffect(() => {
    const handle = () => setTabShown(!document.hidden)
    document.addEventListener('visibilitychange', handle)
    return () => document.removeEventListener('visibilitychange', handle)
  }, [])

  useEffect(() => {
    const element = target.current
    if (!element || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver((entries) => setInView(entries.at(-1)?.isIntersecting ?? true))
    observer.observe(element)
    return () => observer.disconnect()
  }, [target])

  return { reduced, stopped, running: !reduced && !stopped && tabShown && inView, toggle: () => setStopped((current) => !current) }
}
