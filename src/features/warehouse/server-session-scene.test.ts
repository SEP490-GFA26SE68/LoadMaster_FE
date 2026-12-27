import { expect, test } from 'vitest'
import { sessionOf } from './warehouse-dto'
import { serverSessionScene } from './server-session-scene'
import { PREVIEW } from './warehouse-preview-test-fixture'
test('real plan/execution identity, packed coordinates and obstacle cm survive the boundary', () => {
  const session = sessionOf(PREVIEW)
  expect(session).toMatchObject({ tripId: '7', loadPlanId: '50', executionId: null, executionStatus: 'NOT_STARTED', approved: true, stale: false })
  const scene = serverSessionScene(session)!
  expect(scene.model.revision?.id).toBe('50')
  expect(scene.model.vehicle.obstacles[0]).toMatchObject({ id: '1', xCm: 360.5, lengthCm: 100, widthCm: 35, heightCm: 45, loadBearing: false })
  expect(scene.model.placements[0]).toMatchObject({ orientation: 'WHL', position: { x: 100, y: 40, z: 0 }, lengthCm: 80, widthCm: 40, heightCm: 30 })
  expect(scene.model.placements[1]?.orientation).toBe('HLW')
})
test('the packaging of a session placement reaches the 3D package; an unknown value or an older server draws it as before', () => {
  const [first, second] = PREVIEW.placements ?? []
  if (!first || !second) throw new Error('fixture has two placements')
  const surfaces = (kinds: readonly (string | null | undefined)[]) => serverSessionScene(sessionOf({
    ...PREVIEW, placements: [{ ...first, packagingKind: kinds[0] }, { ...second, packagingKind: kinds[1] }],
  }))?.model.placements.map((item) => item.packaging)
  expect(surfaces(['WOOD_CRATE', 'PALLET'])).toStrictEqual(['crate', 'pallet'])
  expect(surfaces(['BARREL', null])).toStrictEqual(['carton', 'carton'])
  expect(serverSessionScene(sessionOf(PREVIEW))?.model.placements.map((item) => item.packaging)).toStrictEqual(['carton', 'carton'])
})
test('missing identity/obstacles or invalid geometry is never replaced by a made-up scene', () => {
  const session = sessionOf(PREVIEW)
  expect(serverSessionScene({ ...session, loadPlanId: null })).toBeNull()
  expect(serverSessionScene({ ...session, obstacles: null })).toBeNull()
  expect(serverSessionScene({ ...session, stale: true })).toBeNull()
  expect(serverSessionScene({ ...session, placements: session.placements.map((p) => ({ ...p, x: -1 })) })).toBeNull()
  expect(serverSessionScene({ ...session, placements: session.placements.map((p) => ({ ...p, rotation: null })) })).toBeNull()
})
