import type { CSSProperties } from 'react'
import yardPhoto from '@/assets/auth/kho.webp'
import { ROLE_ICON } from '@/components/RoleBadge'
import type { Role } from '@/types/user'

/** Khung cắt của ảnh sân kho: phóng mấy lần bề ngang thẻ và tâm nhìn (phần trăm của ảnh, ngang rồi dọc). */
type Shot = readonly [zoom: number, x: number, y: number]

/** Cùng một sân kho, mỗi vai trò đứng ở chỗ làm việc của mình. Vai trò nền tảng không làm ở kho nên không có ảnh. */
const SHOTS: Partial<Record<Role, Shot>> = {
  // Kệ hàng
  warehouse: [3, 17, 31],
  // Kiện đi vào thùng xe theo thứ tự của phương án
  dispatcher: [2.5, 34, 47],
  // Cabin và cửa kho mở ra đường
  driver: [2.3, 72, 47],
  // Cả sân kho
  companyManager: [1.15, 52, 46],
  // Cửa kho và hàng của công ty
  companyAdmin: [2.4, 79, 57],
}

/** Ảnh đầu thẻ nhận diện, chỉ để nhìn: chỗ làm việc của vai trò, hoặc nền trời mang hình vai trò ở ba vai trò nền tảng. */
export function RoleScene({ role }: { role: Role }) {
  const shot = SHOTS[role]
  const Icon = ROLE_ICON[role]
  if (shot === undefined) {
    return (
      <div aria-hidden className="profile-scene-platform relative h-full overflow-hidden">
        <Icon className="absolute -right-3 -bottom-7 size-44 text-cyan-300/45" strokeWidth={0.75} />
      </div>
    )
  }
  const [zoom, x, y] = shot
  const style: CSSProperties = { width: `${zoom * 100}%`, transform: `translate(-${x}%, -${y}%)` }
  return (
    <div aria-hidden className="relative h-full overflow-hidden bg-cyan-950">
      <img src={yardPhoto} alt="" width={1440} height={1080} style={style} className="absolute top-1/2 left-1/2 h-auto max-w-none" />
    </div>
  )
}
