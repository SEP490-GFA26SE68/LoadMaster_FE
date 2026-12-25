import { describe, expect, test } from 'vitest'
import { FLASH_LIMIT, flashEdges, flashOpacity, rejectionOf, RETURN_SLIDE_MS, returnSlideLeft } from '@/features/viewer3d/editor/drop-rejected'
import type { GeometryResult } from '@/features/viewer3d/editor/geometry'
import type { EditorPreview } from '@/features/viewer3d/editor/preview-store'
import { benchmarkScene } from '@/test/scene'

describe('kiện thả sai chỗ trượt về chỗ cũ', () => {
  test('đi từ chỗ thả (còn nguyên quãng đường) tới đúng chỗ cũ trong 180 ms, không vượt quá hai đầu', () => {
    expect(RETURN_SLIDE_MS).toBe(180)
    expect([returnSlideLeft(-5), returnSlideLeft(0), returnSlideLeft(180), returnSlideLeft(4_000)]).toStrictEqual([1, 1, 0, 0])
  })

  test('nhanh lúc đầu rồi chậm dần: nửa thời gian đầu đã đi hơn bốn phần năm quãng đường, không lùi lại', () => {
    expect(returnSlideLeft(90)).toBeLessThan(0.2)
    const steps = Array.from({ length: 19 }, (_, index) => returnSlideLeft(index * 10))
    expect(steps.every((left, index) => index === 0 || left < steps[index - 1]!)).toBe(true)
  })
})

describe('nhịp viền đỏ ở kiện vướng', () => {
  const result = (over: Partial<GeometryResult>): GeometryResult =>
    ({ valid: false, errors: ['Chồng lấn'], advisories: [], manual: true, supportRatio: 1, overlapIds: [], blockerIds: ['B'], obstacleIds: [], ...over })
  const preview = (over: Partial<EditorPreview> = {}): EditorPreview =>
    ({ id: 'A', position: { x: 0, y: 0, z: 0 }, result: result({}), sources: [], dragging: false, ...over })

  test('chỉ có khi thao tác vừa bị từ chối và có kiện khác vướng: đang kéo, đặt được, hay chỉ ra ngoài thùng thì không', () => {
    const rejected = preview()
    expect(rejectionOf(rejected)).toBe(rejected)
    expect(rejectionOf(null)).toBeNull()
    expect(rejectionOf(preview({ dragging: true }))).toBeNull()
    expect(rejectionOf(preview({ result: result({ valid: true }) }))).toBeNull()
    expect(rejectionOf(preview({ result: result({ blockerIds: [] }) }))).toBeNull()
  })

  test('sáng lên rồi tắt đúng một nhịp; giảm chuyển động thì hiện yên rồi thôi, không mờ dần', () => {
    expect([flashOpacity(0, false), flashOpacity(0.5, false), flashOpacity(1, false)].map((value) => Number(value.toFixed(3)))).toStrictEqual([0, 1, 0])
    expect([flashOpacity(0, true), flashOpacity(0.5, true), flashOpacity(0.99, true), flashOpacity(1, true)]).toStrictEqual([1, 1, 1, 0])
  })

  test('mỗi kiện vướng là mười hai cạnh ôm đúng hộp của nó, gộp chung một hình; mã lạ thì bỏ', () => {
    const { placements, vehicle } = benchmarkScene(132)
    const [first, second] = placements
    const points = flashEdges(placements, [first!.id, 'KHONG-CO', second!.id], vehicle.innerWidthCm)
    expect(points).toHaveLength(2 * 24)
    const along = (axis: 0 | 1 | 2) => points.slice(0, 24).map((point) => point[axis])
    const size = ([0, 1, 2] as const).map((axis) => Number(((Math.max(...along(axis)) - Math.min(...along(axis))) * 100).toFixed(1)))
    // Trục của khung 3D: dài, cao, rộng; nở 0,4 cm mỗi phía để viền không lẫn vào mặt kiện
    expect(size).toStrictEqual([first!.lengthCm + 0.8, first!.heightCm + 0.8, first!.widthCm + 0.8])
  })

  test('nhiều kiện vướng thì chỉ vẽ một số cố định, nên hình không lớn theo số kiện', () => {
    const { placements, vehicle } = benchmarkScene(132)
    expect(flashEdges(placements, placements.map(({ id }) => id), vehicle.innerWidthCm)).toHaveLength(FLASH_LIMIT * 24)
  })
})
