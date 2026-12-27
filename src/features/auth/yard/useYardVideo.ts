import { useEffect, useRef, useState } from 'react'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { savesData } from '@/lib/saves-data'

/**
 * Lúc nào video cảnh kho được chạy. Chỉ ảnh tĩnh (`still`) khi người xem chọn giảm chuyển động, bật tiết kiệm dữ liệu, trình duyệt
 * không có `IntersectionObserver` (jsdom, bản cũ), hoặc video tải lỗi. Ba trường hợp đầu không có thẻ video nên không byte nào của video được tải.
 *
 * Video khai `preload="none"`: tệp chỉ tải từ lần `play()` đầu, tức là khi cảnh thật sự lộ ra. Nó dừng khi cảnh cuộn khỏi khung nhìn, khi
 * tab ẩn, và khi người xem bấm tạm dừng (WCAG 2.2.2: cảnh lặp quá 5 giây) — lựa chọn của người xem thắng hai điều kia.
 */
export function useYardVideo() {
  const reducedMotion = usePrefersReducedMotion()
  const [still, setStill] = useState(() => savesData() || typeof IntersectionObserver === 'undefined')
  const videoRef = useRef<HTMLVideoElement>(null)
  const [wanted, setWanted] = useState(true)
  const [inView, setInView] = useState(false)
  const [tabHidden, setTabHidden] = useState(() => document.hidden)
  const showVideo = !still && !reducedMotion

  useEffect(() => {
    const video = videoRef.current
    if (!showVideo || !video) return
    const observer = new IntersectionObserver((entries) => setInView(entries.at(-1)?.isIntersecting ?? false), { threshold: 0.05 })
    observer.observe(video)
    const onVisibility = () => setTabHidden(document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [showVideo])

  const running = showVideo && wanted && inView && !tabHidden
  useEffect(() => {
    const video = videoRef.current
    if (!video || !running) return
    let current = true
    video.play().catch((error: unknown) => {
      if (!current) return
      const name = error instanceof DOMException ? error.name : ''
      // `AbortError`: chính app vừa dừng video trước khi nó kịp chạy
      if (name === 'AbortError') return
      // Trình duyệt chặn tự chạy: nút đổi sang "chạy tiếp". Lỗi khác là không tải hay không giải mã được tệp nào: về ảnh tĩnh, bỏ nút
      if (name === 'NotAllowedError') setWanted(false)
      else setStill(true)
    })
    return () => {
      current = false
      video.pause()
    }
  }, [running])

  return { videoRef, showVideo, wanted, onLoadFailed: () => setStill(true), toggle: () => setWanted((previous) => !previous) }
}
