import { act, render, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { PlannerViewer } from './PlannerViewer'

/** Gói khung 3D về lúc nào do test quyết. */
const chunk = vi.hoisted(() => {
  let arrive = (): void => undefined
  const landed = new Promise<void>((resolve) => { arrive = resolve })
  return { landed, arrive: () => arrive() }
})
vi.mock('./LoadPlanViewer', async () => {
  await chunk.landed
  return { LoadPlanViewer: () => <div role="img" aria-label="Khung 3D" /> }
})

test('khung xương đứng chỗ của khung 3D cho tới lúc gói về', async () => {
  const props = { state: { sceneModel: { placements: [], stops: [] } } } as unknown as ComponentProps<typeof PlannerViewer>
  render(<I18nProvider><PlannerViewer {...props} /></I18nProvider>)
  expect(screen.getByRole('status')).toBeInTheDocument()
  expect(screen.queryByRole('img', { name: 'Khung 3D' })).not.toBeInTheDocument()
  await act(async () => { chunk.arrive() })
  expect(await screen.findByRole('img', { name: 'Khung 3D' })).toBeInTheDocument()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})
