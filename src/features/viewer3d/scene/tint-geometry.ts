import { BufferAttribute, Color, type BufferGeometry } from 'three'

/**
 * Gán màu theo đỉnh cho một phần hình học để nhiều phần gộp chung một vật liệu, một draw call. `weight` thêm kênh thứ tư: vật liệu mờ
 * (`RimMaterial`) nhân nó vào độ đậm, nên một lưới có phần đậm phần nhạt.
 */
export function tintGeometry(geometry: BufferGeometry, value: string, weight?: number) {
  const color = new Color(value), count = geometry.getAttribute('position').count
  const item = weight === undefined ? [color.r, color.g, color.b] : [color.r, color.g, color.b, weight]
  const colors = new Float32Array(count * item.length)
  for (let i = 0; i < count; i++) colors.set(item, i * item.length)
  geometry.setAttribute('color', new BufferAttribute(colors, item.length))
  return geometry
}
