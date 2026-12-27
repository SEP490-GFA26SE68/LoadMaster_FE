import { render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { getMockDb } from '@/lib/mock-db'
import { revisionCards } from './revision-comparison'
import { RevisionPicker } from './RevisionPicker'

const TRIP = 'TRIP-2026-0914'

/** Mọi kết quả mock phải mang MOCK RESULT (Spec): ghi một lần cho cả nhóm chỉ khi cả nhóm là mock. */
test('MOCK RESULT: một lần ở đầu thẻ khi mọi bản là mock; có bản không phải mock thì ghi đúng ở từng ô', async () => {
  const db = getMockDb()
  const cards = revisionCards(await db.getTrip(TRIP), await db.listRevisions(TRIP))
  const show = (list: typeof cards) => render(<I18nProvider><RevisionPicker cards={list} selectedId={list[0]?.id} onSelect={() => {}} footer={null} /></I18nProvider>)
  const tagged = () => [...document.querySelectorAll<HTMLElement>('[data-revision]')].map((option) => within(option).queryByText('MOCK RESULT') !== null)

  const all = show(cards)
  expect(screen.getAllByText('MOCK RESULT')).toHaveLength(1)
  expect(tagged()).toStrictEqual(cards.map(() => false))
  all.unmount()

  show(cards.map((card, index) => (index === 1 ? { ...card, isMockResult: false } : card)))
  expect(tagged()).toStrictEqual(cards.map((_, index) => index !== 1))
  expect(screen.getAllByText('MOCK RESULT')).toHaveLength(cards.length - 1)
})
