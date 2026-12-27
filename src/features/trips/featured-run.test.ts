import { expect, test } from 'vitest'
import type { LoadPlan } from '@/features/optimization/load-plans-backend-api'
import { featuredRun } from './featured-run'

const plan = (id: string, jobId: string, label: 'A' | 'B' | 'C', extra: Partial<LoadPlan> = {}) =>
  ({ id, jobId, label, approved: false, stale: false, ...extra }) as LoadPlan

test('chưa có phương án nào thì không có gì để đứng đầu', () => {
  expect(featuredRun([])).toBeNull()
})

test('chưa duyệt bản nào thì lấy lần chạy mới nhất, mở sẵn phương án A', () => {
  const run = featuredRun([plan('1', 'cu', 'A'), plan('3', 'moi', 'B'), plan('2', 'moi', 'A')])
  expect(run?.jobId).toBe('moi')
  expect(run?.plans.map((item) => item.id)).toEqual(['2', '3'])
  expect(run?.initial.id).toBe('2')
})

test('bản đã duyệt còn hiệu lực kéo lần chạy của nó lên đầu và là bản mở sẵn', () => {
  const run = featuredRun([plan('1', 'cu', 'A'), plan('2', 'cu', 'B', { approved: true }), plan('3', 'moi', 'A')])
  expect(run?.jobId).toBe('cu')
  expect(run?.initial.id).toBe('2')
})

test('bản đã duyệt nhưng lỗi thời nhường chỗ cho lần chạy mới nhất', () => {
  const run = featuredRun([plan('1', 'cu', 'A', { approved: true, stale: true }), plan('2', 'moi', 'A')])
  expect(run?.jobId).toBe('moi')
})

test('duyệt sinh bản sao cùng tên thì mỗi tên chỉ còn bản đã duyệt', () => {
  const run = featuredRun([plan('1', 'j', 'A'), plan('2', 'j', 'B'), plan('9', 'j', 'B', { approved: true })])
  expect(run?.plans.map((item) => item.id)).toEqual(['1', '9'])
})
