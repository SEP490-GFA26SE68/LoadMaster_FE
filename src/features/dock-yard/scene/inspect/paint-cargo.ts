import type { IsoSize } from '@/lib/isometric'
import { paintOrder, stopOnBox, type StageBox } from './inspect-view'
import { fade, mix, parseHex, shade, type Palette, type Rgb } from './palette'
import { boxFrame } from './truck-parts'

/** Khung vẽ: `x(u)`, `y(v)` đổi mét của hình xe ra px, `metre` là số px của một mét. */
export type Frame = { readonly metre: number; readonly x: (u: number) => number; readonly y: (v: number) => number }

/** Quá số kiện này thì bỏ bóng mờ quanh từng kiện: thứ tốn nhất của một lượt vẽ, và kiện nhỏ thì không còn thấy. */
const SOFT_SHADOW_BOXES = 400
const SEED = 11
const dice = (seed: number) => {
  let state = seed
  return () => (state = (state * 16807) % 2147483647) / 2147483647
}

let paperGrain: HTMLCanvasElement | null = null
/** Sợi giấy của thùng carton, dựng một lần. */
function grain(palette: Palette): HTMLCanvasElement {
  if (paperGrain) return paperGrain
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 160
  const pen = canvas.getContext('2d')
  const roll = dice(7)
  for (let index = 0; pen && index < 1500; index += 1) {
    pen.fillStyle = fade(roll() > 0.5 ? palette.tape : palette.ink, roll() * 0.16)
    pen.fillRect(roll() * 160, roll() * 160, 3 + roll() * 22, 0.8)
  }
  paperGrain = canvas
  return canvas
}

type Face = { left: number; top: number; width: number; lid: number; front: number }

function paintTape(pen: CanvasRenderingContext2D, { left, top, width, lid, front }: Face, metre: number, along: boolean, color: string) {
  pen.fillStyle = color
  if (!along) return pen.fillRect(left, top + lid * 0.44, width, lid * 0.16)
  const strip = 0.055 * metre
  const middle = left + (width - strip) / 2
  pen.fillRect(middle, top, strip, lid + Math.min(front * 0.3, 0.11 * metre))
  const tail = Math.min(front * 0.22, 0.07 * metre)
  pen.fillRect(middle, top + lid + front - tail, strip, tail)
}

/** Nhãn giấy có số điểm giao và vài vạch mã; kiện nhỏ hơn nhãn thì không dán. */
function paintLabel(pen: CanvasRenderingContext2D, face: Face, metre: number, stop: number, palette: Palette, place: { left: boolean; low: boolean; light: number }) {
  const width = Math.max(0.175 * metre, 12)
  const height = width * 0.77
  if (face.width < width * 1.35 || face.front < height * 1.3) return
  const inset = 0.035 * metre
  const x = place.left ? face.left + inset : face.left + face.width - width - inset
  const y = place.low ? face.top + face.lid + face.front - height - inset : face.top + face.lid + (face.front - height) * 0.4
  pen.fillStyle = fade(palette.ink, 0.3)
  pen.fillRect(x + 0.6, y + 0.8, width, height)
  pen.fillStyle = fade(palette.paper, 0.55 + 0.41 * place.light)
  pen.fillRect(x, y, width, height)
  pen.fillStyle = shade(palette.ink, 1)
  pen.font = `700 ${height * 0.92}px 'Archivo Variable', sans-serif`
  pen.fillText(String(stop), x + width * 0.3, y + height * 0.56)
  for (let bar = 0; bar < 6; bar += 1) pen.fillRect(x + width * (0.56 + bar * 0.065), y + height * 0.2, width * (bar % 3 ? 0.022 : 0.04), height * 0.6)
}

function paintBox(pen: CanvasRenderingContext2D, face: Face, tone: (light: number) => string, palette: Palette, options: { soft: number; paper: CanvasPattern | null; roll: () => number; light: number }) {
  const { left, top, width, lid, front } = face
  const edge = top + lid
  const bottom = edge + front
  pen.save()
  if (options.soft > 0) {
    pen.shadowColor = fade(palette.ink, 0.6)
    pen.shadowBlur = options.soft
    pen.shadowOffsetY = options.soft * 0.2
  }
  pen.fillStyle = tone(0.9)
  pen.fillRect(left, top, width, lid + front)
  pen.restore()

  const side = pen.createLinearGradient(0, edge, 0, bottom)
  side.addColorStop(0, tone(1))
  side.addColorStop(0.7, tone(0.86))
  side.addColorStop(1, tone(0.7))
  pen.fillStyle = side
  pen.fillRect(left, edge, width, front)
  const cover = pen.createLinearGradient(0, top, 0, edge)
  cover.addColorStop(0, tone(0.98))
  cover.addColorStop(1, tone(1.24))
  pen.fillStyle = cover
  pen.fillRect(left, top, width, lid)

  if (options.paper) {
    const [dx, dy] = [options.roll() * 90, options.roll() * 90]
    pen.save()
    pen.translate(dx, dy)
    pen.globalAlpha = 0.9
    pen.fillStyle = options.paper
    pen.fillRect(left - dx, top - dy, width, lid + front)
    pen.restore()
  }
  // Gờ sáng ở mép nóc, khe tối ở cạnh và đáy
  pen.fillStyle = fade(palette.tape, 0.5 * options.light)
  pen.fillRect(left + 0.5, edge - 0.5, Math.max(0, width - 1), 1)
  pen.fillStyle = fade(palette.ink, 0.5)
  pen.fillRect(left + width - 0.8, top, 0.8, lid + front)
  pen.fillRect(left, bottom - 0.8, width, 0.8)
}

/** Vẽ các kiện của một phương án đúng chỗ đã lưu. Màu là màu định danh của điểm giao, pha một chút màu giấy. */
export function paintCargo(pen: CanvasRenderingContext2D, frame: Frame, hold: IsoSize, boxes: readonly StageBox[], stops: number, palette: Palette) {
  const roll = dice(SEED)
  const { metre } = frame
  const paper = metre >= 24 ? pen.createPattern(grain(palette), 'repeat') : null
  const soft = boxes.length <= SOFT_SHADOW_BOXES ? 0.09 * metre : 0
  pen.textBaseline = 'middle'
  pen.textAlign = 'center'
  for (const box of paintOrder(boxes)) {
    const at = boxFrame(box, hold)
    const face: Face = { left: frame.x(at.left), top: frame.y(at.front + at.lid), width: box.length * metre, lid: at.lid * metre, front: (at.front - at.bottom) * metre }
    // Kiện sát vách xa tối hơn; mỗi kiện lệch nhau một chút cho khỏi phẳng
    const light = 1 - 0.36 * (box.y / hold.width)
    const own = light * (0.93 + roll() * 0.12)
    const color: Rgb = mix(parseHex(box.color) ?? palette.kraft, palette.kraft, 0.24)
    const tone = (value: number) => shade(color, value * own)
    paintBox(pen, face, tone, palette, { soft, paper, roll, light })
    const along = roll() < 0.7
    if (face.lid > 2) paintTape(pen, face, metre, along, fade(palette.tape, 0.34 * light))
    const stop = box.y < hold.width * 0.4 ? stopOnBox(box.color, stops) : null
    const place = { left: along && roll() < 0.45, low: roll() < 0.6, light }
    if (stop !== null) paintLabel(pen, face, metre, stop, palette, place)
  }
}
