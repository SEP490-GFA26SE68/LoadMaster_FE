import { driveCargo } from '@/features/viewer3d/drive/drive-cargo'
import { driveStops, legFacts } from '@/features/viewer3d/drive/drive-facts'
import { heaviestAxle, situationCounts, tripTotals } from '@/features/viewer3d/drive/drive-panel-facts'
import { packagesLeft } from '@/features/viewer3d/drive/drive-progress'
import { driveRoute, mockRouteLegs, type DriveDistance } from '@/features/viewer3d/drive/drive-route'
import { distanceText } from '@/features/viewer3d/drive/drive-text'
import { gravityLines } from '@/features/viewer3d/operations/gravity-lines'
import { formatRoundedDuration } from '@/features/viewer3d/operations/handling-format'
import { adaptResult } from '@/features/viewer3d/scene-input'
import type { AxleGroupLoad } from '@/domain/metrics'
import { createFormatter } from '@/lib/format'
import { createTranslator } from '@/lib/i18n'
import { getMockDb } from '@/lib/mock-db'

const t = createTranslator('vi')
const format = createFormatter('vi-VN')

const distance = ({ km, seconds }: DriveDistance) =>
  `${t('plannerDrive.summary.km', { km: format.decimal(km) })} · ${formatRoundedDuration(seconds, t, format)}`

function loadOf({ loadKg, limitKg }: AxleGroupLoad): string {
  if (limitKg === undefined) throw new Error('chuyến dùng cho kiểm thử phải khai đủ giới hạn trục')
  return t('viewer.axles.loadOfLimit', { load: format.weight(loadKg), limit: format.weight(limitKg) })
}

/**
 * Chữ mà bảng số từng chặng và bảng tổng kết của "Chạy giả định" phải hiện (tiếng Việt), dựng từ phương án đã duyệt và tuyến của kho **đang mở trong
 * tab** qua chính các hàm thuần của domain. E2E gọi trong trang để so với màn, không ghi số tay.
 */
export async function expectedDrive(tripId: string) {
  const db = getMockDb()
  const trip = await db.getTrip(tripId)
  const revision = (await db.listRevisions(tripId)).findLast(({ approvedAt }) => approvedAt !== undefined)
  if (!revision) throw new Error(`${tripId} chưa có phương án đã duyệt`)
  const model = adaptResult({ trip, revision })
  const cargo = driveCargo(model, model.placements)
  const stops = driveStops(cargo)
  const route = driveRoute(stops, trip.stops.map(({ id }, index) => ({ number: index + 1, id })), mockRouteLegs(trip))
  if (route.status !== 'ready') throw new Error(`${tripId} chưa có tuyến`)
  const totals = tripTotals(stops, route.legs)
  return {
    stops: stops.map((stop, index) => {
      const leg = legFacts(cargo, stops, index)
      const counts = situationCounts(leg)
      const heaviest = heaviestAxle(leg.axles)
      const gravity = gravityLines(leg.centerOfMass, cargo.vehicle, t, format)
      if (leg.axles.status !== 'computed' || !leg.restraint || !counts || !heaviest || !gravity) throw new Error(`${tripId} thiếu dữ liệu trục hay ổn định`)
      const total = format.integer(leg.onBoard)
      return {
        number: stop.stopNumber,
        name: stop.stopName,
        panel: [
          t('plannerDrive.statusLine', {
            number: format.integer(stop.stopNumber), total: format.integer(cargo.stops.length),
            count: format.integer(packagesLeft(stops, { stopIndex: index, unloaded: 0 })),
          }),
          distanceText(route, index, t, format), loadOf(leg.axles.front), loadOf(leg.axles.rear), ...gravity,
          t('plannerDrive.atRisk', { count: counts.CORNERING, total }), t('plannerDrive.atRisk', { count: counts.BRAKING, total }),
        ],
        summary: [
          stop.stopName, format.integer(stop.order.length), `${format.integer(leg.restraint.looseCount)} / ${total}`, loadOf(heaviest.load),
          distance(route.legs[index]!),
        ],
      }
    }),
    total: [t('plannerDrive.summary.total', { count: stops.length }), format.integer(totals.unloaded), distance(totals.distance!)],
  }
}
