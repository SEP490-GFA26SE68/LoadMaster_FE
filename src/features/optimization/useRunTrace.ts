import { useState } from 'react'
import type { OptimizationJob } from './load-plans-backend-api'
import { bestSample } from './run-stage/run-best'
import { appendSample, type RunSample } from './run-stage/run-trace'

/** Điều màn nhớ về lần chạy đang xem: đã từng tìm cách tốt hơn chưa, và các mốc của cách xếp tốt nhất. */
export type RunWatch = { readonly jobId: string; readonly sawImproving: boolean; readonly samples: readonly RunSample[] }

/** Ghi thêm một lần đọc: `trace` của máy chủ thắng, máy chủ không gửi thì gom từ các lần đọc. Không có gì mới thì trả đúng object cũ. */
export function watchRun(previous: RunWatch, jobId: string, job: OptimizationJob | null): RunWatch {
  const base = previous.jobId === jobId ? previous : { jobId, sawImproving: false, samples: [] }
  const progress = job?.status === 'RUNNING' ? job.progress : null
  if (!progress) return base
  const sawImproving = base.sawImproving || progress.stage === 'IMPROVING'
  const elapsedMs = job?.elapsedMs ?? null
  const samples = progress.trace !== undefined && progress.trace.length > 0
    ? progress.trace
    : elapsedMs === null ? base.samples : appendSample(base.samples, { atMs: elapsedMs, ...bestSample(progress) })
  return sawImproving === base.sawImproving && samples === base.samples ? base : { jobId, sawImproving, samples }
}

/** Giữ ở hộp thoại (không ở nội dung của nó) để đóng rồi mở lại hộp không mất đường kết quả. */
export function useRunTrace(jobId: string, job: OptimizationJob | null): RunWatch {
  const [watch, setWatch] = useState<RunWatch>({ jobId, sawImproving: false, samples: [] })
  const next = watchRun(watch, jobId, job)
  if (next !== watch) setWatch(next)
  return next
}
