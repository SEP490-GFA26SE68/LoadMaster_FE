import { chunkLoader } from '@/lib/chunk-loader'

/** Phiên Planner của fixture đo (`?debug&packages=N`). */
export const benchmarkSessionChunk = chunkLoader(() => import('./BenchmarkSession').then((module) => module.BenchmarkSession))
