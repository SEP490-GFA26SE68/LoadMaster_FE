/**
 * Nhịp chung của mọi chuyển động trong hộp chạy ở máy không có card đồ hoạ (`data-run-light`, `useRunLight`). Ở máy đó mỗi khung hình là
 * một lần bộ xử lý tô lại hợp của mọi vùng đang đổi; số đang đếm, kiện đang rơi, khung trượt mỗi phần một nhịp riêng thì cộng lại vẫn là
 * 60 khung mỗi giây. Cùng một nhịp thì chúng đổi trong cùng một khung. Cùng số với `run-stage/run-stage.css`.
 */
export const BEAT_MS = 100

/** Nhịp gần nhất không muộn hơn `ms`. */
export const onBeat = (ms: number) => Math.floor(ms / BEAT_MS) * BEAT_MS

export const runsLight = (element: Element) => element.closest('[data-run-light]') !== null
