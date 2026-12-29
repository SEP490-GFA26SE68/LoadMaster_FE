import { useCallback, useState } from 'react'

export type DoneMoment = {
  /** Việc vừa xong ngay trước mắt người dùng: dấu xong được vẽ. */
  readonly play: boolean
  /** Vẽ xong thì gọi: dấu gỡ ra gắn lại (chỉnh tay rồi hoàn tác) không vẽ lần nữa. */
  readonly onPlayed: () => void
}

/**
 * Lúc xong việc, đúng một lần mỗi lần xong: `finished` chuyển từ chưa sang rồi khi màn đang mở, hoặc màn mở ra từ chính nút hoàn tất
 * (`arrived`). Mở lại một việc đã xong từ trước thì không phải lúc đó. `undefined` là chưa đọc được, chưa nói gì.
 */
export function useDoneMoment(finished: boolean | undefined, arrived = false): DoneMoment {
  const [pending, setPending] = useState(arrived)
  // Ghi trong lúc vẽ: khung hình đầu tiên của màn xong việc đã biết phải vẽ dấu
  if (finished === false && !pending) setPending(true)
  const onPlayed = useCallback(() => setPending(false), [])
  return { play: finished === true && pending, onPlayed }
}
