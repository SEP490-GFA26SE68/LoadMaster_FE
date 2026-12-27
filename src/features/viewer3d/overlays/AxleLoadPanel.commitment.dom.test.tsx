import { render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { VehicleConfig } from '@/domain/models'
import type { LoadPlan, LoadPlacement } from '@/features/optimization/load-plan-dto'
import { I18nProvider } from '@/lib/i18n'
import { backendPlanScene } from '../backend-plan-scene'
import { cargoAtStep } from '../operations/cargo-at-step'
import { AxleLoadPanel } from './AxleLoadPanel'

/**
 * Review 2 commitment (BM04 WF-04, F-12): the axle gauge of the Planner follows the loading step. Same fixture as
 * `operations/step-playback.commitment.test.ts`: front axle at x −100 (empty 1,000 kg), rear at x 300 (empty 800 kg), both max 2,000 kg.
 */
const VEHICLE: VehicleConfig = {
  id: '7', name: 'Xe tải F12', innerLengthCm: 400, innerWidthCm: 200, innerHeightCm: 200, maxPayloadKg: 3000,
  doorWidthCm: 200, doorHeightCm: 200, doorPosition: 'REAR', clearanceCm: 0, obstacles: [],
  axles: [
    { id: 'AX-1', name: 'Trục trước', positionXCm: -100, emptyLoadKg: 1000, maxLoadKg: 2000 },
    { id: 'AX-2', name: 'Trục sau', positionXCm: 300, emptyLoadKg: 800, maxLoadKg: 2000 },
  ],
}

const box = (step: number, stop: number, weightKg: number, x: number, y = 0): LoadPlacement => ({
  id: String(10 + step), packageId: String(300 + step), code: `PK-0${step}`, weightKg, x, y, z: 0, lengthCm: 100, widthCm: 100, heightCm: 100,
  rotationType: 0, step, pinned: false, stopId: null, stopSequence: stop,
})

const PLAN: LoadPlan = {
  id: '501', tripId: '42', jobId: 'job-1', planType: 'GON_NHAT', complete: null, metrics: null, unfit: null, label: 'A', algorithmName: 'EP_DBLF', runAlgorithm: 'EP_DBLF',
  computationMs: null, name: null, volumePercent: null, payloadPercent: null, approved: false, approvedByName: null, centerOfGravityCm: null,
  frontAxleLoadKg: null, rearAxleLoadKg: null, manuallyEdited: false, stale: false, unplaced: [],
  placements: [box(1, 3, 200, 0), box(2, 3, 200, 0, 100), box(3, 2, 400, 100), box(4, 1, 400, 200), box(5, 1, 800, 300)],
}

const STOPS = [1, 2, 3].map((n) => ({ id: String(90 + n), sequence: n, name: `Điểm ${n}`, deadline: null }))
const scene = backendPlanScene({ tripCode: 'TRIP-F12', plan: PLAN, vehicle: VEHICLE, stops: STOPS })

function renderAtStep(step: number) {
  const cargo = cargoAtStep(scene.placements, { kind: 'loading', step, totalSteps: 5, unloadedIds: new Set(), unloadTotal: 5 })
  render(
    <I18nProvider>
      <AxleLoadPanel vehicle={VEHICLE} placements={cargo.placements} at={cargo.at} tag="estimate" />
    </I18nProvider>,
  )
  const panel = within(screen.getByRole('region', { name: 'Tải trục' }))
  return { panel, row: (label: string) => within(panel.getByText(label).closest('div')!) }
}

test('TC-F12-W08 – at loading step 3 of 5 the gauge says which step it is and both axles are inside their limits', () => {
  const { panel, row } = renderAtStep(3)
  expect(panel.getByText('Tại bước 3 / 5')).toBeInTheDocument()
  expect(row('Trục trước').getByText('1.400 kg / 2.000 kg')).toBeInTheDocument()
  expect(row('Trục sau').getByText('1.200 kg / 2.000 kg')).toBeInTheDocument()
  expect(panel.queryByText(/Vượt/)).not.toBeInTheDocument()
})

test('TC-F12-W08 – at the last step the gauge shows the whole plan and states the rear overload in words, not only colour', () => {
  const { panel, row } = renderAtStep(5)
  expect(panel.queryByText(/Tại bước/)).not.toBeInTheDocument()
  expect(row('Trục trước').getByText('1.350 kg / 2.000 kg')).toBeInTheDocument()
  expect(row('Trục sau').getByText('2.450 kg / 2.000 kg')).toBeInTheDocument()
  expect(row('Trục sau').getByText('Vượt 450 kg')).toBeInTheDocument()
  expect(row('Trục trước').queryByText(/Vượt/)).not.toBeInTheDocument()
})
