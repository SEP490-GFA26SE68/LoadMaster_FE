import { expect, test } from 'vitest'
import { parseEmbedCommand } from './embed-command'

const SESSION = { tripId: 7, placements: [{ placementId: 71 }] }

const server = {
  kind: 'render', locale: 'vi', mode: 'loading',
  source: { kind: 'server', session: SESSION },
  currentId: '71', leftOutIds: [], selectedId: null,
}

test('accepts a server render command', () => {
  const command = parseEmbedCommand(server)
  expect(command).toMatchObject({ kind: 'render', locale: 'vi', mode: 'loading', currentId: '71', leftOutIds: [], selectedId: null })
  expect(command?.source).toEqual({ kind: 'server', session: SESSION })
  expect(command?.sourceKey).toBe(JSON.stringify(server.source))
})

test('accepts a mock render command', () => {
  const raw = {
    kind: 'render', locale: 'en', mode: 'preview',
    source: { kind: 'mock', trip: { id: 'TRIP-1', stops: [] }, revision: { request: {}, result: {} }, vehicleBodyStyle: 'VAN_MID' },
    currentId: null, leftOutIds: ['PKG-001-01'], selectedId: 'PKG-001-02',
  }
  const command = parseEmbedCommand(raw)
  expect(command).toMatchObject({ locale: 'en', mode: 'preview', leftOutIds: ['PKG-001-01'], selectedId: 'PKG-001-02' })
  expect(command?.source).toEqual(raw.source)
  expect(command?.sourceKey).toBe(JSON.stringify(raw.source))
})

test('rejects malformed commands', () => {
  const bad: unknown[] = [
    null, 'render', 42, [],
    { ...server, kind: 'paint' },
    { ...server, locale: 'fr' },
    { ...server, mode: 'edit' },
    { ...server, source: { kind: 'file' } },
    { ...server, source: null },
    { ...server, currentId: 71 },
    { ...server, selectedId: {} },
    { ...server, leftOutIds: 'PKG-1' },
    { ...server, leftOutIds: [1] },
  ]
  for (const raw of bad) expect(parseEmbedCommand(raw)).toBeNull()
})
