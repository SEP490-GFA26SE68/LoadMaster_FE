/** `planMetrics` và `unfit` mẫu của `LoadPlanDetailResponse`: hai điểm giao, ba kiện đã xếp trên bốn, kiện 303 không lọt cửa. */
export const SERVER_PLAN_METRICS = {
  usedLengthCm: 459, usedLengthRatio: 0.74, volumeFill: '0.61', weightFill: 0.4, packedCount: 3, totalCount: 4, stopOverlapCm: 12.5,
  weightHeightKgcm: 123456, minSupportRatio: 0.82,
  stops: [
    { stopId: 92, stopName: 'Bách Hoá Xanh Thủ Đức', stopSequence: 2, packageCount: 1, volumeCm3: 200000, weightKg: 20, startXCm: 0, endXCm: 312.5, farthestFromDoorCm: 520, unloadOrder: null },
    { stopId: 91, stopName: 'Kho Dĩ An', stopSequence: 1, packageCount: 2, volumeCm3: 400000, weightKg: 40, startXCm: 300, endXCm: 459, farthestFromDoorCm: 220, unloadOrder: [302, 301] },
  ],
  packageTypes: [],
  restraint: {
    looseCount: 2, tipCount: 1, slideCount: 2, brakingG: 0.8, corneringG: 0.5, friction: 0.3, maxGapCm: 15, frictionAssumed: true,
    packages: [
      { packageId: 301, tipsWhen: ['BRAKING', 'CORNERING'], slidesWhen: ['BRAKING'] },
      { packageId: 302, tipsWhen: [], slidesWhen: ['CORNERING'] },
    ],
  },
  reference: { cogXCm: 230, cogYCm: 110, cogZCm: 60, frontAxleKg: 1500, rearAxleKg: null },
}

export const SERVER_UNFIT = {
  kind: 'CANNOT_FIT',
  reasons: [{ code: 'TOTAL_WEIGHT_EXCEEDS_PAYLOAD', packageIds: [] }, { code: 'PACKAGE_CANNOT_PASS_DOOR', packageIds: [303] }],
  unplacedPackageIds: [303],
}
