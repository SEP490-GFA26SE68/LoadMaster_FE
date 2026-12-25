import { legFacts } from './drive-facts'
import type { FactsRequest, FactsResponse } from './drive-facts-protocol'

/** Phần của `Worker` mà bên gọi dùng; test đưa vào một luồng phụ giả. */
export type FactsWorker = {
  onmessage: ((event: { readonly data: FactsResponse }) => void) | null
  onerror: ((event: unknown) => void) | null
  postMessage(request: FactsRequest): void
  terminate(): void
}

/** Chặng sau tính ở luồng gọi thì chờ lúc trình duyệt rảnh, quá hạn thì tính luôn. */
const IDLE_TIMEOUT_MS = 500

function whenIdle(task: () => void): () => void {
  if (typeof requestIdleCallback !== 'function') {
    const timer = setTimeout(task, 50)
    return () => clearTimeout(timer)
  }
  const handle = requestIdleCallback(task, { timeout: IDLE_TIMEOUT_MS })
  return () => cancelIdleCallback(handle)
}

/** Luồng phụ thật của Vite; `null` khi môi trường không có `Worker` (jsdom). */
const browserWorker = (): FactsWorker | null => typeof Worker === 'undefined'
  ? null
  : new Worker(new URL('./drive-facts.worker.ts', import.meta.url), { type: 'module' }) as unknown as FactsWorker

function open(createWorker: () => FactsWorker | null): FactsWorker | null {
  try {
    return createWorker()
  } catch {
    return null
  }
}

/** Tính ở luồng gọi từ chặng `from`: mỗi chặng một tác vụ; chặng đầu báo ngay, các chặng sau báo một lần. */
function onThisThread({ cargo, stops }: FactsRequest, from: number, report: (response: FactsResponse) => void): () => void {
  const legs: FactsResponse['legs'][number][] = []
  let cancel = () => {}
  const step = () => {
    const index = from + legs.length
    if (index === 0) {
      report({ from: 0, legs: [legFacts(cargo, stops, 0)] })
      if (stops.length > 1) cancel = onThisThread({ cargo, stops }, 1, report)
      return
    }
    legs.push(legFacts(cargo, stops, index))
    if (index + 1 < stops.length) cancel = whenIdle(step)
    else report({ from, legs })
  }
  if (from === 0) {
    const timer = setTimeout(step, 0)
    cancel = () => clearTimeout(timer)
  } else cancel = whenIdle(step)
  return () => cancel()
}

/**
 * Số của mọi chặng, tính ở luồng phụ để lúc bấm chạy và lúc xe lăn bánh không có khung hình dài. `onLegs` được gọi cho chặng 1 rồi cho các
 * chặng sau. Không mở được luồng phụ, hoặc nó hỏng giữa chừng, thì phần còn thiếu tính ở luồng gọi. Xong, hỏng hay thoát đều đóng luồng phụ.
 */
export function computeLegs(request: FactsRequest, onLegs: (response: FactsResponse) => void, createWorker = browserWorker): () => void {
  const worker = open(createWorker)
  if (!worker) return onThisThread(request, 0, onLegs)
  let next = 0
  let cancel = close
  function close() {
    worker!.onmessage = null
    worker!.onerror = null
    worker!.terminate()
  }
  worker.onmessage = ({ data }) => {
    next = data.from + data.legs.length
    if (next >= request.stops.length) { close(); cancel = () => {} }
    onLegs(data)
  }
  const takeOver = () => { close(); cancel = onThisThread(request, next, onLegs) }
  worker.onerror = takeOver
  try {
    worker.postMessage(request)
  } catch {
    takeOver()
  }
  return () => cancel()
}
