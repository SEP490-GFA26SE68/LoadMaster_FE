import { describe, expect, test } from 'vitest'
import type { ActionProposalDto } from './assistant-dto'
import { ApiError } from '@/lib/api-client'
import { deadlineIso, DISMISSED_OUTCOME, NEW_RUN, notWaiting, outcomeOf, proposalOf, proposalOnTripScreen, proposalTripPath, resultsOf, stopsRun } from './assistant-proposal'

/**
 * `proposalOf`: thẻ đề xuất của máy chủ (`proposal` của câu trả lời) thành kiểu của màn. Mã số trên đường truyền là số JSON, màn giữ
 * chuỗi (như mọi mã của app). Loại lạ, danh sách rỗng hay mã sai dạng → `null`: câu trả lời hiện như chữ thường, không có thẻ nào.
 */
const item = { requirementId: 31, customerName: 'Công ty An Phát', destination: 'Kho Bình Dương', deadline: '2026-11-28T15:00:00', packages: 2 }
const dto = (patch: Record<string, unknown> = {}) =>
  ({ type: 'ASSIGN_REQUIREMENTS', tripId: 14, tripCode: 'TRIP-2026-1101', backToDraft: false, items: [item], ...patch }) as unknown as ActionProposalDto

describe('proposalOf', () => {
  test('turns the numeric ids of the wire into strings and keeps the rest', () => {
    expect(proposalOf(dto({ backToDraft: true, items: [item, { ...item, requirementId: 32, deadline: null, packages: 3 }] }))).toStrictEqual({
      type: 'ASSIGN_REQUIREMENTS',
      id: null,
      tripId: '14',
      tripCode: 'TRIP-2026-1101',
      tripName: '',
      backToDraft: true,
      items: [
        { requirementId: '31', customerName: 'Công ty An Phát', destination: 'Kho Bình Dương', deadline: '2026-11-28T15:00:00', packages: 2 },
        { requirementId: '32', customerName: 'Công ty An Phát', destination: 'Kho Bình Dương', deadline: null, packages: 3 },
      ],
      nextSteps: [],
    })
  })

  test('the trip name is kept when the server sends one (without the spaces around it)', () => {
    expect(proposalOf(dto({ tripName: 'Tuyến Bình Dương sáng' }))?.tripName).toBe('Tuyến Bình Dương sáng')
    expect(proposalOf(dto({ tripName: '  Tuyến Bình Dương sáng ' }))?.tripName).toBe('Tuyến Bình Dương sáng')
  })

  test.each([['missing', undefined], ['null', null], ['empty', ''], ['only spaces', ' \t '], ['a number', 14], ['an object', {}]])(
    'a trip name that is %s is an empty name, not the text "null", and it never drops the card',
    (_name, tripName) => {
      expect(proposalOf(dto({ tripName }))?.tripName).toBe('')
    },
  )

  test('the card id of the server is kept as the text it is', () => {
    expect(proposalOf(dto({ id: 'k_7Hq2x9' }))?.id).toBe('k_7Hq2x9')
  })

  test.each([['missing', undefined], ['null', null], ['empty', ''], ['only spaces', '  '], ['a number', 7], ['an object', {}], ['too long', 'k'.repeat(101)]])(
    'a card id that is %s is no id: an older server, so the card never reports its outcome, and the card itself stays',
    (_name, id) => {
      const proposal = proposalOf(dto({ id }))
      expect(proposal).not.toBeNull()
      expect(proposal?.id).toBeNull()
    },
  )

  test.each([[null], [undefined]])('%s is no proposal', (value) => {
    expect(proposalOf(value)).toBeNull()
  })

  test('a type the app does not know is no proposal', () => {
    expect(proposalOf(dto({ type: 'CANCEL_TRIP' }))).toBeNull()
    expect(proposalOf(dto({ type: undefined }))).toBeNull()
  })

  test.each([
    ['missing', { items: undefined }],
    ['null', { items: null }],
    ['empty', { items: [] }],
  ])('a proposal whose items are %s is no proposal', (_name, patch) => {
    expect(proposalOf(dto(patch))).toBeNull()
  })

  test.each([[0], [-3], [1.5], [Number.NaN], [Number.MAX_SAFE_INTEGER + 2], ['14'], [null], [undefined]])('trip id %s is malformed', (tripId) => {
    expect(proposalOf(dto({ tripId }))).toBeNull()
  })

  test.each([[0], [-3], [1.5], [Number.NaN], ['31'], [null], [undefined]])('requirement id %s is malformed, and one bad line drops the whole card', (requirementId) => {
    expect(proposalOf(dto({ items: [item, { ...item, requirementId }] }))).toBeNull()
  })

  test('the same requirement twice is malformed: it would be sent twice and its result would be counted twice', () => {
    expect(proposalOf(dto({ items: [item, { ...item }] }))).toBeNull()
  })

  test.each([[''], ['   '], [null], [undefined], [14]])('trip code %s is malformed', (tripCode) => {
    expect(proposalOf(dto({ tripCode }))).toBeNull()
  })

  test('only a literal true means the trip goes back to Draft', () => {
    expect(proposalOf(dto({ backToDraft: 'true' }))?.backToDraft).toBe(false)
    expect(proposalOf(dto({ backToDraft: null }))?.backToDraft).toBe(false)
    expect(proposalOf(dto({ backToDraft: true }))?.backToDraft).toBe(true)
  })

  test('missing words and numbers on a line become empty, not the text "null"', () => {
    const [line] = proposalOf(dto({ items: [{ requirementId: 31, customerName: null, destination: undefined, deadline: 7, packages: null }] }))?.items ?? []
    expect(line).toStrictEqual({ requirementId: '31', customerName: '', destination: '', deadline: null, packages: 0 })
  })
})

test('the card links to the trip by its code, escaped for the path', () => {
  expect(proposalTripPath({ tripCode: 'TRIP-2026-1101' })).toBe('/chuyen/TRIP-2026-1101')
  expect(proposalTripPath({ tripCode: 'A B/1' })).toBe('/chuyen/A%20B%2F1')
})

describe('proposalOnTripScreen', () => {
  const trip = { tripId: '14', tripCode: 'TRIP-2026-1101' }

  test.each([
    ['/chuyen/14'],
    ['/chuyen/TRIP-2026-1101'],
    ['/chuyen/14/'],
    ['/chuyen/TRIP%2D2026%2D1101'],
  ])('%s is the trip screen, by number or by code', (pathname) => {
    expect(proposalOnTripScreen(trip, pathname)).toBe(true)
  })

  /** Màn chuyến mở mã chuyến không phân biệt hoa thường (`resolveBackendTripId` cắt khoảng trắng rồi viết hoa mã): `/chuyen/trip-2026-1101` là cùng chuyến. */
  test.each([
    ['/chuyen/trip-2026-1101'],
    ['/chuyen/Trip-2026-1101'],
    ['/chuyen/trip-2026-1101/'],
    ['/chuyen/trip%2D2026%2D1101'],
    ['/chuyen/%20TRIP-2026-1101%20'],
  ])('%s is the trip screen too: the trip code is not case sensitive', (pathname) => {
    expect(proposalOnTripScreen(trip, pathname)).toBe(true)
  })

  test('the code written in lower case on the card matches the path in upper case as well', () => {
    expect(proposalOnTripScreen({ tripId: '14', tripCode: 'trip-2026-1101' }, '/chuyen/TRIP-2026-1101')).toBe(true)
  })

  test.each([['/chuyen/trip-2026-1102'], ['/chuyen/trip-2026-1101/toi-uu'], ['/chuyen/trip']])('%s, in lower case, is still another screen', (pathname) => {
    expect(proposalOnTripScreen(trip, pathname)).toBe(false)
  })

  test.each([
    ['/chuyen'],
    ['/chuyen/15'],
    ['/chuyen/140'],
    ['/chuyen/14/toi-uu'],
    ['/chuyen/TRIP-2026-1101/phuong-an'],
    ['/chuyen/moi'],
    ['/kho/14'],
    ['/chuyen/%E0%A4%A'],
    [''],
  ])('%s is not', (pathname) => {
    expect(proposalOnTripScreen(trip, pathname)).toBe(false)
  })

  test('the code is compared as written (a trip code with a space or a slash is escaped in the path)', () => {
    expect(proposalOnTripScreen({ tripId: '14', tripCode: 'A B/1' }, '/chuyen/A%20B%2F1')).toBe(true)
  })
})

describe('deadlineIso', () => {
  test('reads the server local time as Vietnam time', () => {
    expect(deadlineIso('2026-11-28T15:00:00')).toBe('2026-11-28T08:00:00.000Z')
  })

  test.each([[null], ['không phải giờ'], ['']])('%s has no deadline to show', (value) => {
    expect(deadlineIso(value)).toBeNull()
  })
})

test('a new card is open and has no result yet', () => {
  expect(NEW_RUN).toStrictEqual({ status: 'open', results: {} })
})

test('resultsOf counts the lines that went in, keeps the failed ones and the ones never sent, in the order of the card', () => {
  const error = new Error('x')
  const proposal = proposalOf(dto({ items: [item, { ...item, requirementId: 32 }, { ...item, requirementId: 33 }] }))
  if (proposal === null) throw new Error('proposal expected')
  expect(resultsOf(proposal, { status: 'done', results: { 33: { ok: false, error }, 31: { ok: true } } })).toStrictEqual({
    done: 1,
    total: 3,
    failed: [{ item: proposal.items[2], error }],
    unsent: [proposal.items[1]],
  })
})

test('resultsOf has nothing unsent when every line was tried, whether it went in or not', () => {
  const proposal = proposalOf(dto({ items: [item, { ...item, requirementId: 32 }] }))
  if (proposal === null) throw new Error('proposal expected')
  expect(resultsOf(proposal, { status: 'done', results: { 31: { ok: true }, 32: { ok: false, error: new Error('x') } } }).unsent).toStrictEqual([])
})

/**
 * `stopsRun`: lỗi của một yêu cầu có làm việc chạy dừng ở đó không. Mất mạng hay hết giờ chờ (mã `NETWORK_ERROR`, `TIMEOUT` của lớp gọi API) thì các yêu cầu
 * sau cũng sẽ hỏng: dừng, chúng là "chưa gửi". Mọi lỗi khác (máy chủ từ chối yêu cầu này, máy chủ lỗi 5xx) chỉ là lỗi của dòng đó, các dòng sau vẫn đi.
 */
/**
 * `notWaiting`: máy chủ từ chối một yêu cầu vì nó không còn chờ xếp chuyến (`INVALID_DELIVERY_REQUIREMENT_TRANSITION`) — thẻ nói câu riêng cho lỗi này.
 * Chỉ đúng mã đó của `ApiError`; mã khác, lỗi không phải `ApiError`, hay chỉ HTTP 400 mà mã khác thì không.
 */
describe('notWaiting', () => {
  test('is the one server code', () => {
    expect(notWaiting(new ApiError('INVALID_DELIVERY_REQUIREMENT_TRANSITION', { status: 400 }))).toBe(true)
  })

  test.each([
    [new ApiError('BAD_REQUEST', { status: 400 })],
    [new ApiError('REQUIREMENT_PACKAGE_ALREADY_ASSIGNED', { status: 409 })],
    [new ApiError('NETWORK_ERROR')],
    [new Error('INVALID_DELIVERY_REQUIREMENT_TRANSITION')],
    [{ code: 'INVALID_DELIVERY_REQUIREMENT_TRANSITION' }],
    [null],
  ])('is not %s', (error) => {
    expect(notWaiting(error)).toBe(false)
  })
})

describe('stopsRun', () => {
  test.each([['NETWORK_ERROR'], ['TIMEOUT']])('%s stops the run', (code) => {
    expect(stopsRun(new ApiError(code))).toBe(true)
  })

  test.each([
    ['INVALID_DELIVERY_REQUIREMENT_TRANSITION', 400],
    ['REQUIREMENT_PACKAGES_INCOMPLETE', 409],
    ['SERVER_ERROR', 500],
    ['UNAUTHENTICATED', 401],
    ['TRIP_NOT_FOUND', 404],
  ])('%s (HTTP %i) is the failure of that line only: the run goes on', (code, status) => {
    expect(stopsRun(new ApiError(code, { status }))).toBe(false)
  })

  test.each([[new Error('NETWORK_ERROR')], [new TypeError('Failed to fetch')], [{ code: 'NETWORK_ERROR' }], ['NETWORK_ERROR'], [null], [undefined]])(
    'anything that is not an ApiError does not stop it (%s)',
    (error) => {
      expect(stopsRun(error)).toBe(false)
    },
  )
})

/**
 * `outcomeOf`: kết cục của một thẻ đã chạy xong, theo đúng hợp đồng gửi lên máy chủ (`POST …/cards/{mã thẻ}/outcome`). `itemIndex` là vị trí của dòng trong
 * `proposal.items`; mã lỗi là `ApiError.code` khi khớp `^[A-Z0-9_]{1,64}$`, mã khác là `OTHER`. Dòng "chưa gửi" không phải thành công cũng không phải lỗi.
 */
describe('outcomeOf', () => {
  const lines = (count: number) => Array.from({ length: count }, (_, index) => ({ ...item, requirementId: 31 + index }))
  const proposalOfLines = (count: number) => {
    const proposal = proposalOf(dto({ items: lines(count) }))
    if (proposal === null) throw new Error('proposal expected')
    return proposal
  }
  const ok = { ok: true } as const
  const failed = (error: unknown) => ({ ok: false, error }) as const

  test('every line in: DONE with the count and no failure', () => {
    expect(outcomeOf(proposalOfLines(3), { 31: ok, 32: ok, 33: ok })).toStrictEqual({ status: 'DONE', okCount: 3, failures: [] })
  })

  test('some in, some not: PARTIAL, each failure at the position of its line on the card, with the code of the error', () => {
    const results = { 31: ok, 32: failed(new ApiError('INVALID_DELIVERY_REQUIREMENT_TRANSITION', { status: 400 })), 33: ok }
    expect(outcomeOf(proposalOfLines(3), results)).toStrictEqual({
      status: 'PARTIAL',
      okCount: 2,
      failures: [{ itemIndex: 1, code: 'INVALID_DELIVERY_REQUIREMENT_TRANSITION' }],
    })
  })

  test('none in: FAILED', () => {
    const results = { 31: failed(new ApiError('SERVER_ERROR', { status: 500 })), 32: failed(new ApiError('BAD_REQUEST', { status: 400 })) }
    expect(outcomeOf(proposalOfLines(2), results)).toStrictEqual({
      status: 'FAILED',
      okCount: 0,
      failures: [{ itemIndex: 0, code: 'SERVER_ERROR' }, { itemIndex: 1, code: 'BAD_REQUEST' }],
    })
  })

  test('the failures come in the order of the card, whatever the order the results arrived in', () => {
    const results = { 33: failed(new ApiError('CONFLICT', { status: 409 })), 31: failed(new ApiError('BAD_REQUEST', { status: 400 })) }
    expect(outcomeOf(proposalOfLines(3), results).failures.map(({ itemIndex }) => itemIndex)).toStrictEqual([0, 2])
  })

  test.each([
    ['an error that is not an ApiError', new TypeError('boom')],
    ['a code in lower case', new ApiError('server error')],
    ['a code with a space', new ApiError('NOT FOUND')],
    ['an empty code', new ApiError('')],
    ['a code of 65 characters', new ApiError('A'.repeat(65))],
    ['nothing', undefined],
  ])('%s is the code OTHER: nothing the server did not define, nothing free-form, is ever sent', (_name, error) => {
    expect(outcomeOf(proposalOfLines(1), { 31: failed(error) }).failures).toStrictEqual([{ itemIndex: 0, code: 'OTHER' }])
  })

  test('a code of 64 characters is still a code', () => {
    const code = 'A'.repeat(64)
    expect(outcomeOf(proposalOfLines(1), { 31: failed(new ApiError(code)) }).failures).toStrictEqual([{ itemIndex: 0, code }])
  })

  test('a line that was never sent is neither in nor failed: after the network went down only the line that met it is a failure', () => {
    const results = { 31: ok, 32: failed(new ApiError('NETWORK_ERROR')) }
    expect(outcomeOf(proposalOfLines(3), results)).toStrictEqual({ status: 'PARTIAL', okCount: 1, failures: [{ itemIndex: 1, code: 'NETWORK_ERROR' }] })
  })

  test('at most ten failures, none of them past position 9, and at most 50 lines counted in', () => {
    const everyLineFailed = Object.fromEntries(lines(12).map(({ requirementId }) => [requirementId, failed(new ApiError('BAD_REQUEST'))]))
    const outcome = outcomeOf(proposalOfLines(12), everyLineFailed)
    expect(outcome.failures.map(({ itemIndex }) => itemIndex)).toStrictEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])

    const everyLineIn = Object.fromEntries(lines(60).map(({ requirementId }) => [requirementId, ok]))
    expect(outcomeOf(proposalOfLines(60), everyLineIn)).toStrictEqual({ status: 'DONE', okCount: 50, failures: [] })
  })

  test('skipping a card is DISMISSED with nothing counted', () => {
    expect(DISMISSED_OUTCOME).toStrictEqual({ status: 'DISMISSED', okCount: 0, failures: [] })
  })
})
