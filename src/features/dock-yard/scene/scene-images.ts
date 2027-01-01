import type { CSSProperties } from 'react'
import belt from '@/assets/dock-yard/belt.webp'
import doorLamp from '@/assets/dock-yard/door-lamp.webp'
import leafHandle from '@/assets/dock-yard/leaf-handle.webp'
import leafInside from '@/assets/dock-yard/leaf-inside.webp'
import leafOutside from '@/assets/dock-yard/leaf-outside.webp'
import parcel from '@/assets/dock-yard/parcel.webp'
import shutter from '@/assets/dock-yard/shutter.webp'
import tailLights from '@/assets/dock-yard/tail-lights.webp'
import truckRear from '@/assets/dock-yard/truck-rear.webp'
import wallDark from '@/assets/dock-yard/wall-dark.webp'
import wallLit from '@/assets/dock-yard/wall-lit.webp'
import wallTruck from '@/assets/dock-yard/wall-truck.webp'
import wheelFront from '@/assets/dock-yard/wheel-front.webp'
import wheelRear from '@/assets/dock-yard/wheel-rear.webp'
import type { Light } from './yard/yard-view'

/** Địa chỉ ảnh của các cảnh và cách đưa chúng vào CSS (`--img-…`). Ảnh dựng bằng Blender, xem kích thước theo mét ở `yard.css`. */

type ImageVars = CSSProperties & Record<`--img-${string}`, string>

const vars = (images: Readonly<Record<string, string>>): ImageVars =>
  Object.fromEntries(Object.entries(images).map(([name, url]) => [`--img-${name}`, `url("${url}")`]))

const sorted = (found: Record<string, string>) => Object.keys(found).sort().map((path) => found[path])

/** Mười hai mức hàng trong thùng và ba mức khu chờ: chỉ tải mức nào đang vẽ. */
const LOADS = sorted(import.meta.glob<string>('/src/assets/dock-yard/load-*.webp', { eager: true, import: 'default' }))
const QUEUES = sorted(import.meta.glob<string>('/src/assets/dock-yard/queue-*.webp', { eager: true, import: 'default' }))

export const loadImage = (step: number): CSSProperties => ({ backgroundImage: `url("${LOADS[step - 1]}")` })
export const queueImage = (step: number): CSSProperties => ({ backgroundImage: `url("${QUEUES[step - 1]}")` })

/** Phải có đủ mới bật đèn sân. */
export const YARD_IMAGES = [wallDark, wallLit, wallTruck, shutter, truckRear, doorLamp]

export const YARD_VARS = vars({
  'wall-dark': wallDark,
  'wall-lit': wallLit,
  'wall-truck': wallTruck,
  shutter,
  'truck-rear': truckRear,
  'door-lamp': doorLamp,
  'tail-lights': tailLights,
  'leaf-outside': leafOutside,
  'leaf-inside': leafInside,
  'leaf-handle': leafHandle,
  belt,
  parcel,
  'wheel-front': wheelFront,
  'wheel-rear': wheelRear,
})

const ROADS = import.meta.glob<string>('/src/assets/dock-yard/road-*.webp', { eager: true, import: 'default' })
const ROAD_LAYERS = ['sky', 'ridge', 'hills', 'houses', 'fields', 'lane', 'truck'] as const

/** Phong cảnh của một ánh sáng. Trình duyệt chỉ tải lớp đang vẽ, nên mỗi lúc chỉ có một bộ ánh sáng được tải. */
const roadUrl = (layer: (typeof ROAD_LAYERS)[number], light: Light) => ROADS[`/src/assets/dock-yard/road-${layer}-${light}.webp`] ?? ''
export const roadVars = (light: Light) => vars(Object.fromEntries(ROAD_LAYERS.map((layer) => [`road-${layer}`, roadUrl(layer, light)])))
