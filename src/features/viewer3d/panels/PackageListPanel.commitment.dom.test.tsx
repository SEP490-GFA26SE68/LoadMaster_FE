import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test } from 'vitest'
import type { VehicleConfig } from '@/domain/models'
import type { LoadPlan, LoadUnplaced } from '@/features/optimization/load-plan-dto'
import { I18nProvider } from '@/lib/i18n'
import { backendPlanScene } from '../backend-plan-scene'
import { PackageListPanel } from './PackageListPanel'

/**
 * Review 2 commitment (BM04 WF-04, F-12, DS-04b): the "Unplaced" block of the Planner shows, for every box the solver left out, the
 * exact reason of that box — not one shared sentence. Data goes through the real server-plan adapter (`backendPlanScene`).
 */
const VEHICLE: VehicleConfig = {
  id: '7', name: 'Xe tải F12', innerLengthCm: 400, innerWidthCm: 200, innerHeightCm: 200, maxPayloadKg: 1500,
  doorWidthCm: 200, doorHeightCm: 200, doorPosition: 'REAR', clearanceCm: 0, obstacles: [],
}

const unplaced = (code: string, reason: string | null, violatedConstraints?: string[]): LoadUnplaced => ({
  packageId: code, code, reason, size: null, weightKg: null, ...(violatedConstraints ? { violatedConstraints } : {}),
})

const PLAN: LoadPlan = {
  id: '501', tripId: '42', jobId: 'job-1', planType: 'GON_NHAT', complete: null, metrics: null, unfit: null, label: 'A', algorithmName: 'EP_DBLF', runAlgorithm: 'EP_DBLF',
  computationMs: null, name: null, volumePercent: null, payloadPercent: null, approved: false, approvedByName: null, centerOfGravityCm: null,
  frontAxleLoadKg: null, rearAxleLoadKg: null, manuallyEdited: false, stale: false, placements: [],
  unplaced: [
    unplaced('PK-OVER', 'OVER_WEIGHT', ['WEIGHT_LIMIT_EXCEEDED']),
    unplaced('PK-AXLE', 'CONSTRAINT_VIOLATED', ['AXLE_LOAD_EXCEEDED']),
    unplaced('PK-TOP', 'CONSTRAINT_VIOLATED', ['STACK_PRESSURE_EXCEEDED']),
    unplaced('PK-SUPPORT', 'CONSTRAINT_VIOLATED', ['INSUFFICIENT_SUPPORT_AREA']),
    unplaced('PK-DOOR', 'PACKAGE_CANNOT_PASS_DOOR'),
    unplaced('PK-NEW', 'SOMETHING_NEW'),
  ],
}

test('TC-F12-W06 – every unplaced box shows its own reason and the sentence of the constraint that stopped it', () => {
  const scene = backendPlanScene({ tripCode: 'TRIP-F12', plan: PLAN, vehicle: VEHICLE, stops: [] })
  render(
    <MemoryRouter>
      <I18nProvider>
        <PackageListPanel unplaced={scene.unplaced} pinned={[]} placements={scene.placements} vehicle={scene.vehicle} selectedId={null}
          onSelect={() => undefined} stops={scene.stops} issues={[]} tripId="TRIP-F12" />
      </I18nProvider>
    </MemoryRouter>,
  )
  const section = within(screen.getByRole('region', { name: 'Kiện chưa xếp' }))
  const row = (code: string) => within(section.getByText(code).closest('li')!)

  expect(row('PK-OVER').getByText('Vượt tải trọng tối đa của xe')).toBeInTheDocument()
  expect(row('PK-OVER').getByText('Tổng khối lượng hàng vượt tải trọng tối đa của xe.')).toBeInTheDocument()

  expect(row('PK-AXLE').getByText('Xếp kiện này sẽ vi phạm ràng buộc')).toBeInTheDocument()
  expect(row('PK-AXLE').getByText('Tải trên một trục vượt giới hạn khai của loại xe.')).toBeInTheDocument()

  expect(row('PK-TOP').getByText('Vi phạm luật xếp chồng')).toBeInTheDocument()
  expect(row('PK-TOP').getByText('Hàng đè lên kiện vượt sức chịu nén mặt trên đã khai của kiện (kiện dễ vỡ không chịu đè).')).toBeInTheDocument()

  expect(row('PK-SUPPORT').getByText('Xếp kiện này sẽ vi phạm ràng buộc')).toBeInTheDocument()
  expect(row('PK-SUPPORT').getByText('Đáy kiện không được đỡ đủ diện tích.')).toBeInTheDocument()
  // The axle sentence belongs to the axle box only
  expect(row('PK-SUPPORT').queryByText('Tải trên một trục vượt giới hạn khai của loại xe.')).not.toBeInTheDocument()

  expect(row('PK-DOOR').getByText('Không lọt cửa thùng')).toBeInTheDocument()
  expect(row('PK-NEW').getByText('Chưa xếp được, không rõ lý do')).toBeInTheDocument()
  // No raw i18n key leaks into the list
  expect(section.queryByText(/viewer\.unplacedReasons/)).not.toBeInTheDocument()
})
