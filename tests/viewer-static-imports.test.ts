import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it, test } from 'vitest'

/**
 * Three.js chỉ được tới theo gói lười. Một `import` giá trị lọt vào nhánh nhập tĩnh của màn là cả lõi Three.js (185 kB gzip) phải tải và chạy
 * trước khi vỏ màn hiện ra — kể cả ở trang giới thiệu, nơi khách có thể không bao giờ mở khung 3D.
 */
const ROOT = path.resolve(import.meta.dirname, '..')
const IMPORT = /^\s*(?:import|export)\s+(type\s+)?([^'";(=]*?)\s*(?:from\s*)?['"]([^'"]+)['"]/gm

function resolve(from: string, spec: string): string | null {
  if (!spec.startsWith('@/') && !spec.startsWith('.')) return `npm:${spec}`
  const base = spec.startsWith('@/') ? path.join(ROOT, 'src', spec.slice(2)) : path.join(path.dirname(from), spec)
  return ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((end) => base + end).find((file) => /\.tsx?$/.test(file) && existsSync(file)) ?? null
}

/** Mọi tệp và gói npm tới được bằng `import` giá trị tĩnh, kèm đường đi tới nó. */
function staticImports(entry: string) {
  const start = path.join(ROOT, entry)
  const cameFrom = new Map<string, string | null>([[start, null]])
  for (const file of cameFrom.keys()) {
    if (file.startsWith('npm:')) continue
    for (const [, typeOnly, names, spec] of readFileSync(file, 'utf8').matchAll(IMPORT)) {
      const list = /^\{([^}]*)\}$/.exec(names.trim())?.[1].split(',').map((name) => name.trim()).filter(Boolean)
      if (typeOnly || (list && list.length > 0 && list.every((name) => name.startsWith('type ')))) continue
      const target = resolve(file, spec)
      if (target && !cameFrom.has(target)) cameFrom.set(target, file)
    }
  }
  return cameFrom
}

function pathTo(graph: Map<string, string | null>, target: string) {
  const steps: string[] = []
  for (let at: string | null | undefined = target; at; at = graph.get(at)) steps.push(at.startsWith('npm:') ? at : path.relative(ROOT, at))
  return steps.join(' <- ')
}

describe('three.js stays behind lazy chunks', () => {
  it.each([
    'src/features/viewer3d/ViewerPage.tsx',
    'src/features/viewer3d/ViewerSession.tsx',
    'src/features/optimization/BackendOptimizationSetupPage.tsx',
    'src/features/optimization/OptimizationSetupPage.tsx',
    'src/features/optimization/BackendRunDialog.tsx',
    'src/features/trips/BackendRunComparisonPage.tsx',
    'src/features/marketing/LandingPage.tsx',
    'src/features/driver/DriverStopPage.tsx',
    'src/features/warehouse/WarehousePage.tsx',
  ])('%s', (entry) => {
    const graph = staticImports(entry)
    expect(graph.size).toBeGreaterThan(20)
    const three = [...graph.keys()].filter((id) => /^npm:(three|@react-three\/|@react-spring\/three)/.test(id))
    expect(three.map((id) => pathTo(graph, id))).toEqual([])
  })
})

/** Phần chỉ hiện sau một cú bấm không nằm trong gói đầu của Planner. */
test('the inspector dialog and the editor stay behind their own chunks', () => {
  for (const entry of ['src/features/viewer3d/ViewerSession.tsx', 'src/features/viewer3d/BackendPlannerSession.tsx']) {
    const graph = staticImports(entry)
    const eager = [...graph.keys()].filter((id) => /InspectorDialog|OperationsPanel|PackageListPanel|PlanMetricsPanel|editor-kit/.test(id))
    expect(eager.map((id) => pathTo(graph, id))).toEqual([])
  }
})
