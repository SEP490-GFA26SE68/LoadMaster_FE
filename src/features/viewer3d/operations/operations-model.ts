import type { ScenePlacement, PositionCm } from '@/features/viewer3d/scene-input'

export function stopOrderConsistent(placements: readonly ScenePlacement[]): boolean {
  const ordered = [...placements].sort((a, b) => a.step - b.step || a.id.localeCompare(b.id))
  return ordered.every((p, i) => i === 0 || ordered[i - 1]!.stop >= p.stop)
}

export function cargoCenterOfMass(placements: readonly ScenePlacement[]): { position: PositionCm; weightKg: number } | null {
  let weightKg = 0, x = 0, y = 0, z = 0
  for (const p of placements) {
    if (!Number.isFinite(p.weightKg) || p.weightKg <= 0) continue
    weightKg += p.weightKg
    x += (p.position.x + p.lengthCm / 2) * p.weightKg
    y += (p.position.y + p.widthCm / 2) * p.weightKg
    z += (p.position.z + p.heightCm / 2) * p.weightKg
  }
  return weightKg ? { position: { x: x / weightKg, y: y / weightKg, z: z / weightKg }, weightKg } : null
}

export function timelineBins(ordered: readonly ScenePlacement[], maxBins = 80) {
  const width = Math.max(1, Math.ceil(ordered.length / maxBins))
  const bins = []
  for (let i = 0; i < ordered.length; i += width) {
    const group = ordered.slice(i, i + width)
    const stops = new Map<number, number>()
    group.forEach((p) => stops.set(p.stop, (stops.get(p.stop) ?? 0) + 1))
    bins.push({ start: i, end: i + group.length, heightCm: Math.max(...group.map((p) => p.heightCm)),
      stops: [...stops].map(([stop, count]) => ({ stop, ratio: count / group.length })) })
  }
  return bins
}

type TimelineBin = ReturnType<typeof timelineBins>[number]
/** Các ô liền nhau của cùng một điểm giao: `from` là ô đầu, `count` là số ô. */
export type TimelineSegment = { stop: number; from: number; count: number }

/** Điểm giao của một ô — tô màu ô và gộp đoạn theo cùng luật: chiếm nhiều kiện nhất, hoà thì điểm đứng trước trong ô. */
export function dominantStop(bin: Pick<TimelineBin, 'stops'>): number {
  return bin.stops.reduce((most, entry) => entry.ratio > most.ratio ? entry : most).stop
}

/** Thanh bước chia thành các đoạn theo điểm giao, để nhãn "Điểm n" đứng thẳng dưới đúng các ô của nó. */
export function timelineSegments(bins: readonly Pick<TimelineBin, 'stops'>[]): TimelineSegment[] {
  const segments: TimelineSegment[] = []
  bins.forEach((bin, i) => {
    const stop = dominantStop(bin), last = segments.at(-1)
    if (last?.stop === stop) last.count += 1
    else segments.push({ stop, from: i, count: 1 })
  })
  return segments
}
