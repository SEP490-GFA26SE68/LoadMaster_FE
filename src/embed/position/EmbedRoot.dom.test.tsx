import { act, fireEvent, screen } from '@testing-library/react'
import { useEffect } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { ViewerSceneModel } from '@/features/viewer3d/scene-input'
import { EMBED_SESSION_DTO } from '@/test/embed-session'
import { webglAvailable } from './embed-events'
import { installEmbed } from './EmbedRoot'

const actual = await vi.importActual<typeof import('./embed-events')>('./embed-events')

vi.mock('./embed-events', async (importOriginal) => {
  const original = await importOriginal<typeof import('./embed-events')>()
  return { ...original, webglAvailable: vi.fn(original.webglAvailable) }
})

/** Khung 3D giả: jsdom không dựng được WebGL. Ghi lại `model` mỗi lần vẽ và số lần gắn để kiểm bản nhúng không dựng lại khung. */
const viewer = vi.hoisted(() => ({ models: [] as unknown[], mounts: 0, crash: false }))

vi.mock('@/features/viewer3d/PositionViewer', () => ({
  PositionViewer({ model, preview, showVehicle }: {
    model: ViewerSceneModel
    showVehicle?: boolean
    preview?: { onSelect: (id: string | null) => void }
  }) {
    viewer.models.push(model)
    useEffect(() => { viewer.mounts += 1 }, [])
    if (viewer.crash) throw new Error('khung 3D hỏng')
    return <div data-show-vehicle={String(showVehicle)}>
      <canvas />
      <button type="button" onClick={() => preview?.onSelect(model.placements[1]!.id)}>chọn</button>
      <button type="button" onClick={() => preview?.onSelect(null)}>bỏ chọn</button>
    </div>
  },
}))

const postMessage = vi.fn<(json: string) => void>()
const events = () => postMessage.mock.calls.map(([json]) => JSON.parse(json) as unknown)

const command = (extra: Record<string, unknown> = {}) => ({
  kind: 'render', locale: 'vi', mode: 'preview', source: { kind: 'server', session: EMBED_SESSION_DTO },
  currentId: null, leftOutIds: [], selectedId: null, ...extra,
})

let dispose: () => void = () => {}

function install() {
  const container = document.createElement('div')
  document.body.append(container)
  dispose = installEmbed(container)
}

const send = (raw: unknown) => act(async () => { window.__lmEmbed?.(raw) })

beforeEach(() => {
  window.ReactNativeWebView = { postMessage }
  viewer.models = []
  viewer.mounts = 0
  viewer.crash = false
})

afterEach(() => {
  dispose()
  postMessage.mockReset()
  vi.mocked(webglAvailable).mockImplementation(actual.webglAvailable)
  delete window.ReactNativeWebView
  document.body.replaceChildren()
})

test('reports webgl unavailable without drawing the viewer', async () => {
  install()
  expect(events()).toEqual([{ kind: 'ready' }])
  await send(command())
  await vi.waitFor(() => expect(events()).toContainEqual({ kind: 'unavailable', reason: 'webgl' }))
  expect(viewer.models).toHaveLength(0)
})

test('ignores malformed commands without throwing', async () => {
  install()
  for (const raw of [null, 'render', { kind: 'render' }, command({ locale: 'fr' })]) await send(raw)
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)) })
  expect(events()).toEqual([{ kind: 'ready' }])
})

test('draws the full vehicle, reports shown, and maps selection to placement ids', async () => {
  vi.mocked(webglAvailable).mockReturnValue(true)
  install()
  await send(command())
  await vi.waitFor(() => expect(events()).toContainEqual({ kind: 'shown' }))
  expect(document.querySelector('[data-show-vehicle]')).toHaveAttribute('data-show-vehicle', 'true')
  fireEvent.click(screen.getByRole('button', { name: 'chọn' }))
  fireEvent.click(screen.getByRole('button', { name: 'bỏ chọn' }))
  expect(events().filter((event) => (event as { kind: string }).kind === 'select'))
    .toEqual([{ kind: 'select', id: '72' }, { kind: 'select', id: null }])
})

test('keeps the viewer and its scene when only selection or locale changes', async () => {
  vi.mocked(webglAvailable).mockReturnValue(true)
  install()
  await send(command())
  await vi.waitFor(() => expect(events()).toContainEqual({ kind: 'shown' }))
  const first = viewer.models.at(-1)
  await send(command({ selectedId: '74', locale: 'en' }))
  await vi.waitFor(() => expect(document.documentElement.lang).toBe('en'))
  expect(viewer.models.at(-1)).toBe(first)
  expect(viewer.mounts).toBe(1)
  expect(events().filter((event) => (event as { kind: string }).kind === 'shown')).toHaveLength(1)
})

test('reports a scene it cannot draw, then recovers on the next source', async () => {
  vi.mocked(webglAvailable).mockReturnValue(true)
  install()
  await send(command({ source: { kind: 'server', session: { ...EMBED_SESSION_DTO, innerLength: null } } }))
  await vi.waitFor(() => expect(events()).toContainEqual({ kind: 'unavailable', reason: 'scene' }))
  expect(viewer.models).toHaveLength(0)
  await send(command())
  await vi.waitFor(() => expect(events()).toContainEqual({ kind: 'shown' }))
})

test('reports a viewer crash as an error', async () => {
  vi.mocked(webglAvailable).mockReturnValue(true)
  viewer.crash = true
  vi.spyOn(console, 'error').mockImplementation(() => {})
  install()
  await send(command())
  await vi.waitFor(() => expect(events()).toContainEqual({ kind: 'unavailable', reason: 'error' }))
  expect(events()).not.toContainEqual({ kind: 'shown' })
  viewer.crash = false
  await send(command({ source: { kind: 'server', session: { ...EMBED_SESSION_DTO, loadPlanId: 51 } } }))
  await vi.waitFor(() => expect(events()).toContainEqual({ kind: 'shown' }))
})

test('reports a lost WebGL context', async () => {
  vi.mocked(webglAvailable).mockReturnValue(true)
  install()
  await send(command())
  await vi.waitFor(() => expect(events()).toContainEqual({ kind: 'shown' }))
  document.querySelector('canvas')!.dispatchEvent(new Event('webglcontextlost'))
  expect(events()).toContainEqual({ kind: 'unavailable', reason: 'context-lost' })
})
