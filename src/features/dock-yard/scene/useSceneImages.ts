import { useEffect, useState } from 'react'

export type ImagesState = 'loading' | 'ready' | 'failed'

/** Mạng chậm quá mức này thì bỏ hình: trang dùng bản chữ. */
const GIVE_UP_MS = 20_000

const load = (url: string) =>
  new Promise<void>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve()
    image.onerror = () => reject(new Error(url))
    image.src = url
  })

/**
 * Tải trước bộ ảnh của một cảnh. Đổi bộ ảnh (giờ khác, ánh sáng khác) thì giữ bộ đang có tới khi bộ mới tải xong: `shown` là bộ vẽ được ngay.
 * `urls` phải giữ nguyên tham chiếu khi nội dung không đổi.
 */
export function useSceneImages(urls: readonly string[]): ImagesState {
  const [done, setDone] = useState<{ urls: readonly string[]; state: ImagesState }>({ urls, state: 'loading' })

  useEffect(() => {
    let alive = true
    const settle = (state: ImagesState) => {
      if (alive) setDone({ urls, state })
    }
    const timer = setTimeout(() => settle('failed'), GIVE_UP_MS)
    Promise.all(urls.map(load)).then(
      () => settle('ready'),
      () => settle('failed'),
    ).finally(() => clearTimeout(timer))
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [urls])

  return done.urls === urls ? done.state : 'loading'
}
