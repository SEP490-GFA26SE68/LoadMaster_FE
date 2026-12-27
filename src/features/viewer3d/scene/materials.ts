import { Color } from 'three'
import { readToken } from '@/lib/tokens'

/**
 * Màu vật liệu của thùng xe và đầu kéo, suy ra từ token vùng 3D
 * (`--canvas-*`, `--panel-dark`, `--border-dark`) thay vì hex tự đặt.
 */
export type SceneMaterials = {
  floor: string
  wall: string
  skirt: string
  cab: string
  /** Sơn thân van: trắng ngà, sáng hơn cabin xe tải để mặt cong nhận bóng rõ */
  vanPaint: string
  chassis: string
  wheel: string
  windshield: string
  outline: string
  metal: string
  light: string
  tailLight: string
  /** Đèn cờ, đèn phản quang hông */
  marker: string
  /** Biển số đuôi xe: nền trắng, chữ đen như biển thật */
  plate: string
  plateInk: string
  /** Nhựa sẫm của cản, ốp hông — kiểu xe nào không có thì trùng màu sơn (`paintedMaterials`) */
  trim: string
  /** Bạt mui của thân mui bạt: sắc cyan sẫm của `--info`, đọc được trên nền 3D tối */
  tarp: string
  /** Vách cách nhiệt trắng của thân đông lạnh */
  insulated: string
  /** Tôn vách ngoài và cánh cửa của thùng kín */
  panel: string
}

/** Một màu pha từ token: token, màu dự phòng khi chưa có CSS, hệ số sáng (nhân trong không gian tuyến tính). */
export type TokenTone = readonly [token: `--${string}`, fallback: string, factor: number]

export function derive(token: `--${string}`, fallback: string, factor: number): string {
  const color = new Color(readToken(token) || fallback).multiplyScalar(factor)
  return `#${color.getHexString()}`
}

/**
 * `lift` > 1 làm sáng sàn, vách và gờ thùng: xem trước ở form xe không có kiện nào tô màu bên trong, thùng tối trên nền tối
 * thì không còn nhìn ra hình khối.
 */
export function sceneMaterials(lift = 1): SceneMaterials {
  const info = new Color(readToken('--info') || '#0891b2')
  const bg = new Color(readToken('--bg') || '#ffffff')

  return {
    floor: derive('--border-dark', '#2d323b', 1.55 * lift),
    wall: derive('--border-dark', '#2d323b', 1.25 * lift),
    skirt: derive('--border-dark', '#2d323b', 1.9 * lift),
    cab: derive('--bg', '#ffffff', 0.62),
    vanPaint: derive('--bg', '#ffffff', 0.8),
    chassis: derive('--panel-dark', '#1e2228', 0.9),
    wheel: derive('--canvas-2', '#0f1115', 1.1),
    windshield: `#${info.multiplyScalar(0.24).getHexString()}`,
    outline: derive('--canvas-2', '#0f1115', 1),
    metal: derive('--text-disabled', '#9ca3af', 0.8),
    light: `#${bg.getHexString()}`,
    tailLight: readToken('--danger'),
    marker: readToken('--warning') || '#d97706',
    plate: `#${bg.getHexString()}`,
    plateInk: readToken('--text') || '#0e1c21',
    trim: derive('--panel-dark', '#1e2228', 1.4),
    tarp: derive('--info', '#006f81', 0.72 * lift),
    insulated: derive('--bg', '#ffffff', 0.8),
    panel: derive('--n-300', '#c6d4d8', 0.62),
  }
}
