import { act, render } from '@testing-library/react'
import { DataUtils, type DataTexture } from 'three'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useVehicleEnv } from './vehicle-env-context'
import { STUDIO_MAP } from './vehicle-environment-map'
import { VehicleEnvironment } from './VehicleEnvironment'

const { invalidate, load } = vi.hoisted(() => ({
  invalidate: vi.fn(),
  load: vi.fn<(url: string, signal: AbortSignal) => Promise<Uint16Array | null>>(),
}))
vi.mock('@react-three/fiber', () => ({ useThree: <T,>(selector: (state: { invalidate: typeof invalidate }) => T) => selector({ invalidate }) }))
vi.mock('./vehicle-environment-map', async (original) => ({ ...(await original<object>()), loadStudioTexels: load }))

/** Mọi ảnh phản chiếu mà vật liệu của xe từng nhận, theo thứ tự các lần vẽ. */
const seen: (DataTexture | null)[] = []
function Paint() {
  seen.push(useVehicleEnv()(1).envMap as DataTexture | null)
  return null
}
const scene = (enabled = true, url: string | undefined = '/studio.bin') => <VehicleEnvironment enabled={enabled} url={url}><Paint /></VehicleEnvironment>
const firstTexel = (texture: DataTexture) => (texture.image.data as Uint16Array)[0]
const texels = () => new Uint16Array(STUDIO_MAP.width * STUDIO_MAP.height * 4).fill(DataUtils.toHalfFloat(3))

beforeEach(() => {
  seen.length = 0
  load.mockResolvedValue(null)
})
afterEach(() => vi.clearAllMocks())

test('hands the vehicle a reflection from its very first render, so its shaders compile once', () => {
  render(scene())
  expect(seen[0]).not.toBeNull()
  expect(new Set(seen).size).toBe(1)
})

test('swaps the baked texels into the same texture and draws once', async () => {
  load.mockResolvedValue(texels())
  render(scene())
  const before = seen[0]!
  const placeholder = firstTexel(before)
  await act(async () => {})
  expect(new Set(seen).size).toBe(1)
  expect(firstTexel(before)).toBe(DataUtils.toHalfFloat(3))
  expect(firstTexel(before)).not.toBe(placeholder)
  expect(invalidate).toHaveBeenCalledTimes(1)
})

test('keeps the placeholder when the map cannot be loaded', async () => {
  render(scene())
  const placeholder = firstTexel(seen[0]!)
  await act(async () => {})
  expect(firstTexel(seen[0]!)).toBe(placeholder)
  expect(invalidate).not.toHaveBeenCalled()
})

test('drops a map that arrives after the scene is gone', async () => {
  let arrive: (map: Uint16Array) => void = () => undefined
  load.mockImplementation(() => new Promise((resolve) => { arrive = resolve }))
  const view = render(scene())
  const signal = load.mock.calls[0]![1]
  view.unmount()
  expect(signal.aborted).toBe(true)
  await act(async () => arrive(texels()))
  expect(invalidate).not.toHaveBeenCalled()
})

test('gives nothing and loads nothing where the reflection is off', () => {
  render(scene(false))
  expect(seen.every((texture) => texture === null)).toBe(true)
  expect(load).not.toHaveBeenCalled()
})

test('lets the vehicle go without a reflection when the quality drops, and brings it back later', () => {
  const view = render(scene())
  const disposed = vi.fn()
  seen[0]!.addEventListener('dispose', disposed)
  view.rerender(scene(false))
  expect(seen.at(-1)).toBeNull()
  expect(disposed).toHaveBeenCalled()
  view.rerender(scene())
  expect(seen.at(-1)).not.toBeNull()
})
