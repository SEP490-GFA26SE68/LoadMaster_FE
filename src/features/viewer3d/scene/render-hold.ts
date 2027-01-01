import type { RootState } from '@react-three/fiber'

/**
 * Khung này không được vẽ: `ShaderWarmup` đang giữ quyền vẽ (R3F chạy mọi `useFrame` nhưng bỏ qua `gl.render` khi có `useFrame` ưu
 * tiên lớn hơn 0). Ai đếm khung hay chờ khung đầu thì hỏi hàm này, để quãng chờ dịch shader không bị tính là khung đã vẽ hay cảnh nghỉ.
 */
export const isRenderHeld = (state: RootState): boolean => state.internal.priority > 0
