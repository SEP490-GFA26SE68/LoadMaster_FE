import { createContext, useContext } from 'react'
import type { Group } from 'three'
import type { WheelTravel } from './VehicleWheels'

/**
 * Tay cầm của xe cho hoạt ảnh chạy theo khung hình (Chạy giả định, nhịp đóng cửa sau khi duyệt). Hoạt ảnh ghi thẳng vào các ô này rồi
 * xin khung kế; cửa, bánh và bóng đọc chúng trong `useFrame` — không có state React nào đổi theo khung hình. Một đối tượng dựng một lần
 * cho mỗi khung 3D; màn không truyền `rig` thì không phần nào của cảnh đổi cách chạy.
 */
export type SceneRig = {
  /** Nhóm `vehicle-body`: thùng, cabin, cửa, hàng, vật cản, nhãn. Bánh và mặt đất đứng ngoài nên thân nhún được trên bánh. */
  readonly body: { current: Group | null }
  /** Quãng xe đã đi (m), bánh lăn theo. */
  readonly wheels: WheelTravel
  /** Cửa sau: 0 đóng → 1 mở, theo thời gian (nhịp quay ở `door-swing`); `null` là cửa đứng theo `doorsClosed` như mọi màn. */
  readonly door: { value: number | null }
  /** Khoá: bản đồ bóng không vẽ lại, ma trận tra bóng đi theo thân xe (`shadow-follow`). */
  readonly shadows: { locked: boolean }
}

export const createSceneRig = (): SceneRig => ({
  body: { current: null }, wheels: { value: 0 }, door: { value: null }, shadows: { locked: false },
})

/** `null`: màn không lái xe. */
export const SceneRigContext = createContext<SceneRig | null>(null)
export const useSceneRig = () => useContext(SceneRigContext)
