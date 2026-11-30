import { describe, expect, test } from 'vitest'
import { ApiError } from '@/lib/api-client'
import type { ActionProposalDto } from '../assistant-dto'
import { actionCardOf, proposalOf } from '../assistant-proposal'
import { CARD_EXECUTORS, failedOutcome, hasCard } from './card-executors'
import { ACTION_CARD_TYPES, blocksWhileEditing, CARD_PERMISSIONS, wireOutcome } from './card-types'

/**
 * `actionCardOf`: thẻ một việc của máy chủ (`proposal` của câu trả lời) thành kiểu của màn. Chặt ở những gì làm thẻ sai việc — loại lạ, mã chuyến sai dạng, thiếu mã số của thứ thẻ tác động
 * tới (tuyến, phương án xếp hàng, phiếu xin chuyến) thì **không có thẻ**; lỏng ở phần trang trí — dòng chi tiết lạ bị bỏ, cảnh báo lạ là không cảnh báo, bước lạ bị bỏ. Mã số trên đường truyền là số
 * JSON, màn giữ chuỗi.
 */
const dto = (patch: Record<string, unknown> = {}) =>
  ({ id: 'k_7', type: 'OPTIMIZE_ROUTE', tripId: 14, tripCode: 'TRIP-2026-1101', tripName: 'Tuyến Bình Dương sáng', backToDraft: false, details: [], warning: null, target: null, creditCost: null, creditBalance: null, nextSteps: [], ...patch }) as unknown as ActionProposalDto

describe('actionCardOf', () => {
  test('turns the numeric ids of the wire into strings and keeps the rest', () => {
    expect(actionCardOf(dto({
      type: 'APPROVE_ROUTE',
      target: { routePlanId: 91 },
      details: [{ code: 'OPTION', value: 'B' }, { code: 'DISTANCE_KM', value: '42.5' }],
      warning: 'STALES_PLANS',
      nextSteps: ['RUN_OPTIMIZATION'],
    }))).toStrictEqual({
      id: 'k_7',
      type: 'APPROVE_ROUTE',
      tripId: '14',
      tripCode: 'TRIP-2026-1101',
      tripName: 'Tuyến Bình Dương sáng',
      backToDraft: false,
      details: [{ code: 'OPTION', value: 'B' }, { code: 'DISTANCE_KM', value: '42.5' }],
      warning: 'STALES_PLANS',
      target: { routePlanId: '91' },
      creditCost: null,
      creditBalance: null,
      nextSteps: ['RUN_OPTIMIZATION'],
    })
  })

  test('the older keys alone are enough for a card that needs no target: the new ones read as empty', () => {
    const bare = { type: 'OPTIMIZE_ROUTE', tripId: 14, tripCode: 'TRIP-2026-1101' } as unknown as ActionProposalDto
    expect(actionCardOf(bare)).toStrictEqual({
      id: null, type: 'OPTIMIZE_ROUTE', tripId: '14', tripCode: 'TRIP-2026-1101', tripName: '', backToDraft: false,
      details: [], warning: null, target: null, creditCost: null, creditBalance: null, nextSteps: [],
    })
  })

  test.each(ACTION_CARD_TYPES)('%s is a card type it reads', (type) => {
    const target = { routePlanId: 91, loadPlanId: 7, claimId: 5 }
    expect(actionCardOf(dto({ type, target }))?.type).toBe(type)
  })

  test.each([
    ['APPROVE_ROUTE', 'routePlanId'],
    ['APPROVE_PLAN', 'loadPlanId'],
    ['APPROVE_CLAIM', 'claimId'],
  ] as const)('%s without a valid %s is no card', (type, key) => {
    expect(actionCardOf(dto({ type, target: { [key]: 5 } }))).not.toBeNull()
    expect(actionCardOf(dto({ type, target: null }))).toBeNull()
    expect(actionCardOf(dto({ type }))).toBeNull()
    expect(actionCardOf(dto({ type, target: {} }))).toBeNull()
    for (const bad of ['5', 0, -1, 1.5, null, 'abc', Number.MAX_SAFE_INTEGER + 1]) expect(actionCardOf(dto({ type, target: { [key]: bad } }))).toBeNull()
  })

  test('a card needs the id of the thing it works on, not the id of another thing', () => {
    expect(actionCardOf(dto({ type: 'APPROVE_ROUTE', target: { loadPlanId: 7, claimId: 5 } }))).toBeNull()
    expect(actionCardOf(dto({ type: 'APPROVE_PLAN', target: { routePlanId: 91 } }))).toBeNull()
    expect(actionCardOf(dto({ type: 'APPROVE_CLAIM', target: { routePlanId: 91, loadPlanId: 7 } }))).toBeNull()
  })

  test('the target keeps the ids that are well formed and drops the ones that are not', () => {
    expect(actionCardOf(dto({ type: 'APPROVE_PLAN', target: { loadPlanId: 7, routePlanId: 'x', claimId: 0 } }))?.target).toStrictEqual({ loadPlanId: '7' })
  })

  test.each([
    ['an unknown type', { type: 'CANCEL_TRIP' }],
    ['the assign type, which is read by proposalOf', { type: 'ASSIGN_REQUIREMENTS' }],
    ['no type', { type: undefined }],
    ['a malformed trip id', { tripId: 'abc' }],
    ['a trip id of 0', { tripId: 0 }],
    ['a missing trip id', { tripId: undefined }],
    ['a blank trip code', { tripCode: '  ' }],
    ['a missing trip code', { tripCode: undefined }],
  ])('%s is no card', (_name, patch) => {
    expect(actionCardOf(dto(patch))).toBeNull()
  })

  test.each([null, undefined])('%s is no card', (value) => {
    expect(actionCardOf(value)).toBeNull()
  })

  test.each([['missing', undefined], ['null', null], ['empty', ''], ['only spaces', '  '], ['a number', 14]])('a card id that is %s is no id: the card still runs, it just reports nothing', (_name, id) => {
    expect(actionCardOf(dto({ id }))?.id).toBeNull()
  })

  test('the trip name is trimmed, and a name that is missing, null or not text is empty', () => {
    expect(actionCardOf(dto({ tripName: '  Tuyến sáng ' }))?.tripName).toBe('Tuyến sáng')
    for (const tripName of [undefined, null, 14, {}]) expect(actionCardOf(dto({ tripName }))?.tripName).toBe('')
  })

  test('backToDraft is true only for the value true', () => {
    expect(actionCardOf(dto({ backToDraft: true }))?.backToDraft).toBe(true)
    for (const backToDraft of ['true', 1, null, undefined]) expect(actionCardOf(dto({ backToDraft }))?.backToDraft).toBe(false)
  })
})

describe('the detail lines of a card', () => {
  const detailsOf = (details: unknown) => actionCardOf(dto({ details }))?.details

  test('keep the order the server sent, with the value as text', () => {
    expect(detailsOf([
      { code: 'STOPS', value: '5' }, { code: 'OBJECTIVE', value: 'AVOID_CONGESTION' }, { code: 'DURATION_MIN', value: '95' }, { code: 'VEHICLE', value: '51C-123.45' }, { code: 'DEPARTURE', value: '2026-11-28T07:30:00' },
    ])).toStrictEqual([
      { code: 'STOPS', value: '5' }, { code: 'OBJECTIVE', value: 'AVOID_CONGESTION' }, { code: 'DURATION_MIN', value: '95' }, { code: 'VEHICLE', value: '51C-123.45' }, { code: 'DEPARTURE', value: '2026-11-28T07:30:00' },
    ])
  })

  test.each([
    ['an unknown code', { code: 'WEATHER', value: 'sunny' }],
    ['a code in lower case', { code: 'stops', value: '5' }],
    ['a value that is a number, not text', { code: 'STOPS', value: 5 }],
    ['a missing value', { code: 'STOPS' }],
    ['a whole number with a sign', { code: 'STOPS', value: '-5' }],
    ['a whole number with a decimal point', { code: 'PACKAGES', value: '4.5' }],
    ['a decimal with a comma', { code: 'DISTANCE_KM', value: '42,5' }],
    ['a decimal with text after it', { code: 'VOLUME_PERCENT', value: '80%' }],
    ['an option that is not one letter', { code: 'OPTION', value: 'AB' }],
    ['an option in lower case', { code: 'OPTION', value: 'b' }],
    ['an objective the app does not know', { code: 'OBJECTIVE', value: 'CHEAPEST' }],
    ['a departure that is not a time', { code: 'DEPARTURE', value: 'tomorrow' }],
    ['a vehicle of spaces', { code: 'VEHICLE', value: '   ' }],
    ['a driver that is empty', { code: 'DRIVER', value: '' }],
    ['not an object', 'STOPS'],
    ['null', null],
  ])('a line with %s is dropped, and the others stay', (_name, line) => {
    expect(detailsOf([{ code: 'PLACED', value: '12' }, line])).toStrictEqual([{ code: 'PLACED', value: '12' }])
  })

  test('a code that comes twice keeps its first line', () => {
    expect(detailsOf([{ code: 'STOPS', value: '5' }, { code: 'STOPS', value: '9' }])).toStrictEqual([{ code: 'STOPS', value: '5' }])
  })

  test('a value is kept without the spaces around it', () => {
    expect(detailsOf([{ code: 'DRIVER', value: '  Trần Văn Bình ' }])).toStrictEqual([{ code: 'DRIVER', value: 'Trần Văn Bình' }])
  })

  test.each([['missing', undefined], ['null', null], ['an object', {}], ['a string', 'STOPS']])('details that are %s are no lines', (_name, details) => {
    expect(detailsOf(details)).toStrictEqual([])
  })
})

describe('the warning, the credit and the next steps of a card', () => {
  test.each(['STALES_PLANS', 'BACK_TO_DRAFT', 'NO_UNDO', 'USES_CREDIT'])('the warning %s is kept', (warning) => {
    expect(actionCardOf(dto({ warning }))?.warning).toBe(warning)
  })

  test.each([['an unknown code', 'EXPLODES'], ['lower case', 'no_undo'], ['a number', 1], ['an empty string', ''], ['missing', undefined]])('a warning that is %s is no warning', (_name, warning) => {
    expect(actionCardOf(dto({ warning }))?.warning).toBeNull()
  })

  test('the credit cost and the balance are whole numbers from zero up, and anything else is unknown', () => {
    expect(actionCardOf(dto({ creditCost: 1, creditBalance: 0 }))).toMatchObject({ creditCost: 1, creditBalance: 0 })
    for (const bad of [-1, 1.5, '1', NaN, Number.MAX_SAFE_INTEGER + 1, undefined]) expect(actionCardOf(dto({ creditCost: bad, creditBalance: bad }))).toMatchObject({ creditCost: null, creditBalance: null })
  })

  test('the next steps are card types the app knows, in order, without repeats, at most four', () => {
    expect(actionCardOf(dto({ nextSteps: ['APPROVE_ROUTE', 'RUN_OPTIMIZATION', 'APPROVE_PLAN'] }))?.nextSteps).toStrictEqual(['APPROVE_ROUTE', 'RUN_OPTIMIZATION', 'APPROVE_PLAN'])
    expect(actionCardOf(dto({ nextSteps: ['APPROVE_ROUTE', 'FLY_AWAY', 'APPROVE_ROUTE', 7, null, 'APPROVE_PLAN'] }))?.nextSteps).toStrictEqual(['APPROVE_ROUTE', 'APPROVE_PLAN'])
    expect(actionCardOf(dto({ nextSteps: ['ASSIGN_REQUIREMENTS', 'OPTIMIZE_ROUTE', 'APPROVE_ROUTE', 'RUN_OPTIMIZATION', 'APPROVE_PLAN', 'APPROVE_CLAIM'] }))?.nextSteps)
      .toStrictEqual(['ASSIGN_REQUIREMENTS', 'OPTIMIZE_ROUTE', 'APPROVE_ROUTE', 'RUN_OPTIMIZATION'])
  })

  test.each([['missing', undefined], ['null', null], ['a string', 'APPROVE_ROUTE'], ['an object', {}]])('next steps that are %s are none', (_name, nextSteps) => {
    expect(actionCardOf(dto({ nextSteps }))?.nextSteps).toStrictEqual([])
  })

  test('the assign card carries its next steps the same way', () => {
    const assign = { type: 'ASSIGN_REQUIREMENTS', tripId: 14, tripCode: 'TRIP-2026-1101', backToDraft: false, items: [{ requirementId: 31, customerName: 'A', destination: 'B', deadline: null, packages: 1 }], nextSteps: ['OPTIMIZE_ROUTE', 'NOPE', 'OPTIMIZE_ROUTE'] }
    expect(proposalOf(assign as unknown as ActionProposalDto)?.nextSteps).toStrictEqual(['OPTIMIZE_ROUTE'])
    expect(proposalOf({ ...assign, nextSteps: undefined } as unknown as ActionProposalDto)?.nextSteps).toStrictEqual([])
  })
})

describe('which types have a card', () => {
  test('the executor table is the single source: the four jobs of this release have one, RUN_OPTIMIZATION has none yet', () => {
    expect(ACTION_CARD_TYPES.filter(hasCard)).toStrictEqual(['OPTIMIZE_ROUTE', 'APPROVE_ROUTE', 'APPROVE_PLAN', 'APPROVE_CLAIM'])
    expect(Object.keys(CARD_EXECUTORS).sort()).toStrictEqual(['APPROVE_CLAIM', 'APPROVE_PLAN', 'APPROVE_ROUTE', 'OPTIMIZE_ROUTE'])
  })

  test('RUN_OPTIMIZATION is still read by actionCardOf, so the type is known when its executor arrives', () => {
    expect(actionCardOf(dto({ type: 'RUN_OPTIMIZATION' }))?.type).toBe('RUN_OPTIMIZATION')
  })

  test('each type asks for the permission of the screen that does the same job', () => {
    expect(CARD_PERMISSIONS).toStrictEqual({
      OPTIMIZE_ROUTE: 'trips.edit',
      APPROVE_ROUTE: 'trips.edit',
      RUN_OPTIMIZATION: 'optimization.run',
      APPROVE_PLAN: 'plans.approve',
      APPROVE_CLAIM: 'trips.edit',
    })
  })

  test('only a card that stales the load plan or sends the trip back to Draft waits for the 3D view', () => {
    expect(blocksWhileEditing({ warning: 'STALES_PLANS' })).toBe(true)
    expect(blocksWhileEditing({ warning: 'BACK_TO_DRAFT' })).toBe(true)
    expect(blocksWhileEditing({ warning: 'NO_UNDO' })).toBe(false)
    expect(blocksWhileEditing({ warning: 'USES_CREDIT' })).toBe(false)
    expect(blocksWhileEditing({ warning: null })).toBe(false)
  })
})

describe('the outcome of a card', () => {
  test('a failed call is FAILED with nothing done and one failure at position 0, carrying the code of the error', () => {
    expect(failedOutcome(new ApiError('ROUTE_PLAN_ALREADY_APPROVED'))).toMatchObject({ status: 'FAILED', okCount: 0, failures: [{ itemIndex: 0, code: 'ROUTE_PLAN_ALREADY_APPROVED' }] })
  })

  test.each([
    ['a network failure keeps its own code, since the call may have reached the server', new ApiError('NETWORK_ERROR'), 'NETWORK_ERROR'],
    ['a timeout keeps its own code', new ApiError('TIMEOUT'), 'TIMEOUT'],
    ['a code that is not in the agreed form is OTHER', new ApiError('khong hop le'), 'OTHER'],
    ['an error that is not an ApiError is OTHER', new Error('boom'), 'OTHER'],
    ['nothing is OTHER', undefined, 'OTHER'],
  ])('%s', (_name, error, code) => {
    expect(failedOutcome(error).failures).toStrictEqual([{ itemIndex: 0, code }])
  })

  test('what goes to the server is only the status, the count and the codes — never the error itself', () => {
    const outcome = failedOutcome(new ApiError('PLAN_STALE', { status: 409, params: { detail: 'NullPointerException at LoadPlanService.java:88' } }))
    expect(outcome.error).toBeInstanceOf(ApiError)
    expect(wireOutcome(outcome)).toStrictEqual({ status: 'FAILED', okCount: 0, failures: [{ itemIndex: 0, code: 'PLAN_STALE' }] })
    expect(JSON.stringify(wireOutcome(outcome))).not.toContain('NullPointer')
  })
})
