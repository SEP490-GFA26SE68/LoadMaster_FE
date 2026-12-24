/**
 * Cửa duy nhất vào gói tải lười của "Chạy giả định" (`drive-chunk.ts`). Phần ở gói Planner — `useDrive`, `useDriveView`, `useDriveFacts` — chỉ
 * biết các tên dưới đây và chỉ import **kiểu** từ những file còn lại của thư mục.
 */
export { createDriveRun } from './drive-run'
export { computeLegs } from './drive-facts-client'
export { warnedIds } from './drive-semantics'
export { createDriveQuality, driveDress, driveFlags, observeDrive, settleTierDrop } from './drive-quality'
export { createDriveStage } from './drive-stage'
export { DriveBody, DriveWorld } from './DriveScene'
export { DriveBar } from './DriveBar'
export { DriveStatus } from './DriveStatus'
