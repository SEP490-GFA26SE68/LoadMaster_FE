import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { PlanName } from './PlanName'

const show = (name: string, tier: string | null) => render(<I18nProvider><PlanName name={name} tier={tier} /></I18nProvider>)

test('the tier shows beside the plan name only when the name does not already say it', () => {
  const { container, unmount } = show('Pro', 'PRO')
  expect(container).toHaveTextContent(/^Pro$/)
  unmount()
  show('Gói vận tải lớn', 'ULTIMATE')
  expect(screen.getByText('Ultimate')).toBeInTheDocument()
})

test('a tier code the app does not know is left out instead of printed raw', () => {
  const { container } = show('Gói thử', 'TIER_X9')
  expect(container).toHaveTextContent(/^Gói thử$/)
})
