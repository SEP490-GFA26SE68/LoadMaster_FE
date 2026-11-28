import type { StartLoadingDto } from '@/features/warehouse/warehouse-dto'

/**
 * DTO phiên xếp của máy chủ đủ hình học cho bản nhúng khung 3D kho (`src/embed/position`): 71 đã xếp, 72 xếp kèm sai lệch, 73 hỏng bỏ lại
 * kho, 74 chưa xếp; hai điểm giao.
 */
export const EMBED_SESSION_DTO: StartLoadingDto = {
  executionId: 9, loadPlanId: 50, tripId: 7, tripCode: 'TRIP-EMBED', vehicleInfo: 'Xe tải 1,5 tấn',
  approved: true, stale: false, status: 'IN_PROGRESS', startedAt: '2026-11-28 08:00:00', totalPackages: 4,
  innerLength: 600, innerWidth: 240, innerHeight: 250, doorWidth: 220, doorHeight: 230, maxPayloadKg: 1500,
  bodyStyle: 'TRUCK_BOX', obstacles: [],
  placements: [1, 2, 3, 4].map((n) => ({
    placementId: 70 + n, packageId: n, packageName: `Kiện ${n}`, packageCode: `PK-${n}`,
    trackingBarcode: `BC-${n}`, qrToken: `QR-${n}`,
    posX: (n - 1) * 100, posY: 0, posZ: 0, packedLength: 80, packedWidth: 60, packedHeight: 50,
    rotation: 0, weightKg: 20, sequence: n, stopSequence: n <= 2 ? 2 : 1, stopName: n <= 2 ? 'Điểm B' : 'Điểm A',
    status: ['CONFIRMED', 'DEVIATION', 'DAMAGED', 'PENDING'][n - 1]!,
  })),
}
