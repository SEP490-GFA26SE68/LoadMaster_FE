/**
 * Nhịp chung của mọi chuyển động trong hộp chạy ở máy không có card đồ hoạ (`data-run-light`, `useRunLight`). Ở máy đó mỗi khung hình là
 * một lần bộ xử lý tô lại hợp của mọi vùng đang đổi; số đang đếm, kiện đang rơi, khung trượt mỗi phần một nhịp riêng thì cộng lại vẫn là
 * 60 khung mỗi giây. Cùng một nhịp thì chúng đổi trong cùng một khung. Cùng số với `run-stage/run-stage.css`.
 */
const BEATS_PER_SECOND = 15

/** Nhân trước, chia sau: chia cho 66,666… ms thì mốc đúng nhịp tụt lại một nhịp vì sai số dấu phẩy động. */
export const beatsOf = (ms: number) => (ms * BEATS_PER_SECOND) / 1000
export const msOf = (beats: number) => (beats * 1000) / BEATS_PER_SECOND

/** Nhịp gần nhất không muộn hơn `ms`. */
export const onBeat = (ms: number) => msOf(Math.floor(beatsOf(ms)))

export const runsLight = (element: Element) => element.closest('[data-run-light]') !== null
