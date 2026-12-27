import { legFacts, type DriveCargo } from './drive-facts'
import type { DriveLeg, DriveStop } from './drive-types'

/** Việc gửi sang luồng phụ của "Chạy giả định" và trả lời của nó — thuần, luồng nào gọi cũng ra cùng số. */
export type FactsRequest = { readonly cargo: DriveCargo; readonly stops: readonly DriveStop[] }

/** Số của các chặng liền nhau, bắt đầu từ chặng `from`. */
export type FactsResponse = { readonly from: number; readonly legs: readonly DriveLeg[] }

/** Chặng 1 đi riêng và đi trước vì xe chờ đúng nó để lăn bánh; các chặng sau gom một lần để màn chỉ vẽ lại thêm một lượt. */
export function answerFacts({ cargo, stops }: FactsRequest, post: (response: FactsResponse) => void): void {
  post({ from: 0, legs: [legFacts(cargo, stops, 0)] })
  if (stops.length > 1) post({ from: 1, legs: stops.slice(1).map((_stop, at) => legFacts(cargo, stops, at + 1)) })
}
