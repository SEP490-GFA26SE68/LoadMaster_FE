import { expect, test } from 'vitest'
import { sessionOf } from '@/features/warehouse/warehouse-dto'
import { serverSessionScene } from '@/features/warehouse/server-session-scene'
import { adaptResult } from '@/features/viewer3d/scene-input'
import { createMockDb } from '@/lib/mock-db'
import { EMBED_SESSION_DTO } from '@/test/embed-session'
import { parseEmbedCommand, type ParsedEmbedCommand } from './embed-command'
import { embedViewOf, type EmbedView } from './embed-view'

const DTO = EMBED_SESSION_DTO

const raw = (json: unknown) => JSON.parse(JSON.stringify(json)) as unknown

function command(extra: Record<string, unknown>): ParsedEmbedCommand {
  const parsed = parseEmbedCommand(raw({
    kind: 'render', locale: 'vi', mode: 'loading', source: { kind: 'server', session: DTO },
    currentId: null, leftOutIds: [], selectedId: null, ...extra,
  }))
  if (parsed === null) throw new Error('lệnh mẫu sai dạng')
  return parsed
}

const expected = serverSessionScene(sessionOf(DTO))!

function scene(view: EmbedView) {
  if (view.kind !== 'scene') throw new Error(`expected a scene, got ${view.kind}`)
  return view
}

test('server loading command highlights the current placement', () => {
  const view = scene(embedViewOf(command({ currentId: '74' }), null))
  expect(view.current).toEqual({ id: expected.sceneIdOf.get('74'), step: 4, stop: 1 })
  expect(view.preview).toBeUndefined()
  expect(view.vehicleBodyStyle).toBe('TRUCK_BOX')
  expect(view.model.placements).toHaveLength(4)
  expect(view.placementIdOf?.get(expected.sceneIdOf.get('72')!)).toBe('72')
})

test('server loading leaves damaged placements out', () => {
  const view = scene(embedViewOf(command({ currentId: '74' }), null))
  expect([...view.leftOutIds ?? []]).toEqual([expected.sceneIdOf.get('73')])
})

test('server preview marks confirmed and deviation as loaded', () => {
  const view = scene(embedViewOf(command({ mode: 'preview', selectedId: '72' }), null))
  expect(view.current).toBeUndefined()
  expect(view.preview?.executionActive).toBe(true)
  expect([...view.preview?.confirmedIds ?? []].toSorted()).toEqual([expected.sceneIdOf.get('71'), expected.sceneIdOf.get('72')].toSorted())
  expect(view.preview?.selectedId).toBe(expected.sceneIdOf.get('72'))
  const finished = scene(embedViewOf(command({ mode: 'preview', source: { kind: 'server', session: { ...DTO, status: 'COMPLETED' } } }), null))
  expect(finished.preview?.executionActive).toBe(false)
  expect(finished.preview?.selectedId).toBeNull()
})

test('server session without box is unavailable', () => {
  const noBox = command({ currentId: '74', source: { kind: 'server', session: { ...DTO, innerLength: null } } })
  expect(embedViewOf(noBox, null)).toEqual({ kind: 'unavailable', sourceKey: noBox.sourceKey, locale: 'vi', reason: 'scene' })
  const broken = command({
    currentId: '74',
    source: { kind: 'server', session: { ...DTO, placements: DTO.placements!.map((p) => ({ ...p, posX: null })) } },
  })
  expect(embedViewOf(broken, null)).toMatchObject({ kind: 'unavailable', reason: 'scene' })
  const garbage = command({ currentId: '74', source: { kind: 'server', session: 'not a session' } })
  expect(embedViewOf(garbage, null)).toMatchObject({ kind: 'unavailable', reason: 'scene' })
})

test('loading command without a matching current placement is unavailable', () => {
  expect(embedViewOf(command({ currentId: '999' }), null)).toMatchObject({ kind: 'unavailable', reason: 'scene' })
  expect(embedViewOf(command({ currentId: null }), null)).toMatchObject({ kind: 'unavailable', reason: 'scene' })
})

async function mockSource() {
  const db = createMockDb()
  const trip = await db.getTrip('TRIP-2026-0914')
  const revision = (await db.listRevisions(trip.id)).findLast((item) => item.approvedAt !== undefined)!
  return {
    model: adaptResult({ trip, revision }),
    source: {
      kind: 'mock',
      trip: { id: trip.id, stops: trip.stops, inputVersion: trip.inputVersion },
      revision: { request: revision.request, result: revision.result, ordersRecomputed: revision.ordersRecomputed },
      vehicleBodyStyle: 'NOT_A_STYLE',
    },
  }
}

test('mock source builds the scene with adaptResult', async () => {
  const { model, source } = await mockSource()
  const first = model.placements[2]!
  const view = scene(embedViewOf(command({ source, currentId: first.id, leftOutIds: [model.placements[0]!.id] }), null))
  expect(view.model.placements).toHaveLength(model.placements.length)
  expect(view.placementIdOf).toBeNull()
  expect(view.vehicleBodyStyle).toBeUndefined()
  expect(view.current).toEqual({ id: first.id, step: first.step, stop: first.stop })
  expect([...view.leftOutIds ?? []]).toEqual([model.placements[0]!.id])
  expect(embedViewOf(command({ source, currentId: 'PKG-KHONG-CO' }), null)).toMatchObject({ kind: 'unavailable', reason: 'scene' })
  expect(embedViewOf(command({ source: { ...source, revision: { request: {}, result: {} } }, currentId: first.id }), null))
    .toMatchObject({ kind: 'unavailable', reason: 'scene' })
})

test('reuses the scene when only selection or locale changes', async () => {
  const previous = scene(embedViewOf(command({ mode: 'preview', selectedId: '71' }), null))
  const reselected = scene(embedViewOf(command({ mode: 'preview', selectedId: '74', locale: 'en' }), previous))
  expect(reselected.model).toBe(previous.model)
  expect(reselected.locale).toBe('en')
  expect(reselected.preview?.selectedId).toBe(expected.sceneIdOf.get('74'))
  const loading = scene(embedViewOf(command({ currentId: '74' }), reselected))
  expect(loading.model).toBe(previous.model)
  const reread = scene(embedViewOf(command({ mode: 'preview', source: { kind: 'server', session: { ...DTO, status: 'COMPLETED' } } }), previous))
  expect(reread.model).not.toBe(previous.model)
  const { model, source } = await mockSource()
  const mock = scene(embedViewOf(command({ source, currentId: model.placements[0]!.id }), null))
  const mockAgain = scene(embedViewOf(command({ source, currentId: model.placements[1]!.id, locale: 'en' }), mock))
  expect(mockAgain.model).toBe(mock.model)
})
