import { expect, test } from 'vitest'
import { assistantLearning } from '@/lib/i18n/vi/assistantLearning'

/**
 * Chữ của màn Lumo học (tiếng Việt) gọi mọi thứ bằng tiếng Việt cho nhân viên hỗ trợ: "eval" chỉ còn là tên nút "Chép ca eval" theo brief, ở
 * chỗ khác nói "câu hỏi kiểm tra" / "ca kiểm tra"; người dùng cuối là "nhân viên", không phải "người".
 */
function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  return value !== null && typeof value === 'object' ? Object.values(value).flatMap(strings) : []
}

const ALL = strings(assistantLearning)

test('the word "eval" appears only in the name of the copy button', () => {
  expect(ALL.filter((text) => /eval/i.test(text))).toStrictEqual(['Chép ca eval'])
})

test('a handoff is "chuyển cho nhân viên", never "chuyển cho người"', () => {
  expect(ALL.filter((text) => /chuyển cho người/i.test(text))).toStrictEqual([])
  expect(assistantLearning.signals.handoffs).toBe('Chuyển cho nhân viên')
  expect(assistantLearning.weak.kinds.HANDOFF).toBe('Chuyển cho nhân viên')
})

test('the invalid-approval message quotes the marker the server looks for, as a placeholder filled from one constant', () => {
  expect(assistantLearning.approve.invalid).toContain('"{marker}"')
})
