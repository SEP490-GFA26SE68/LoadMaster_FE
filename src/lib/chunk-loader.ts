/** Một gói tải lười: tải một lần, mọi nơi dùng chung; tải hỏng thì lần gọi sau tải lại. */
export type ChunkLoader<Value> = {
  load: () => Promise<Value>
  /** Giá trị khi gói đã về; `null` khi chưa. */
  ready: () => Value | null
  /** Tải trước, không báo lỗi: hỏng ở đây thì nơi dùng (`useChunk`) tải lại và tự báo. */
  preload: () => void
}

export function chunkLoader<Value>(importChunk: () => Promise<Value>): ChunkLoader<Value> {
  let value: Value | null = null
  let pending: Promise<Value> | null = null
  const load = () => {
    pending ??= importChunk().then(
      (loaded) => {
        value = loaded
        return loaded
      },
      (error: unknown) => {
        pending = null
        throw error
      },
    )
    return pending
  }
  return { load, ready: () => value, preload: () => { load().catch(() => undefined) } }
}
