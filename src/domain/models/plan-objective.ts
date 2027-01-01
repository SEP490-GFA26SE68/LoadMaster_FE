/**
 * Ba mục tiêu của một lần chạy tối ưu, ngoài type Spec: gọn nhất (dùng ít chiều dài thùng nhất), gom theo điểm giao (hàng các điểm
 * ít nằm chồng lên nhau theo chiều dài thùng nhất), vững nhất (hàng nặng nằm thấp nhất). Mỗi lần chạy ra một tới ba phương án theo
 * đúng thứ tự này; mục tiêu nào chọn trùng cách xếp của phương án đứng trước thì không có phương án riêng.
 */
export const PLAN_OBJECTIVES = ['GON_NHAT', 'GOM_DIEM_GIAO', 'VUNG_NHAT'] as const
export type PlanObjective = (typeof PLAN_OBJECTIVES)[number]

/** Nhãn của phương án trong một lần chạy, theo thứ tự — không gắn với mục tiêu: lần chạy hai phương án luôn là A và B. */
export const PLAN_LABELS = ['A', 'B', 'C'] as const
export type PlanLabel = (typeof PLAN_LABELS)[number]

/** Nhãn của phương án đứng thứ `index` (từ 0) trong lần chạy. */
export function planLabelAt(index: number): PlanLabel {
  const label = PLAN_LABELS[index]
  if (label === undefined) throw new Error(`Một lần chạy có tối đa ${PLAN_LABELS.length} phương án, không có phương án thứ ${index + 1}`)
  return label
}
