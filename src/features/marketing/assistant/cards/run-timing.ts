/**
 * Nhịp theo dõi lần chạy tối ưu 3D của thẻ Lumo: đọc trạng thái job `POLL_MS` một lần (như màn Thiết lập tối ưu), tối đa `POLL_LIMIT_MS`. Quá giới hạn mà job chưa xong thì thẻ nói "vẫn đang chạy" và
 * không báo gì về máy chủ. Tệp riêng để test thu nhỏ được hai con số này.
 */
export const POLL_MS = 2000
export const POLL_LIMIT_MS = 5 * 60_000
