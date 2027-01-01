import type { ReactNode } from 'react'

/**
 * Chỗ của các ô số trong báo cáo chuyến (bản kho mẫu lẫn bản máy chủ): ô đếm và ô thời lượng, mỗi ô đủ rộng để "129 / 129" và
 * "3 giờ 54 phút" nằm trên một dòng. Đủ chỗ thì cả năm ô một hàng, hẹp hơn là hai hàng, điện thoại mỗi ô một hàng; bản in cũng vậy.
 */
export function TripReportKpiLayout({ counts, durations }: { counts: ReactNode; durations: ReactNode }) {
  return (
    <div className="flex flex-wrap gap-3">
      <div className="flex min-w-0 flex-[3_1_43.5rem] flex-wrap gap-3 *:flex-[1_1_14rem]">{counts}</div>
      <div className="flex min-w-0 flex-[2_1_37.75rem] flex-wrap gap-3 *:flex-[1_1_18.5rem]">{durations}</div>
    </div>
  )
}
