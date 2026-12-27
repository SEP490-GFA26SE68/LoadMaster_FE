import { CARGO_MARKS } from './cargo-marks'
import { MARK_BOX, MARK_SHAPES, PLATE, platePath } from './cargo-mark-shapes'

/**
 * Ảnh dùng chung của mọi kiện: 4 × 4 ô 128 điểm. Ảnh là **mặt nạ**, không phải màu: kênh đỏ là hạt của vật liệu (0,5 trung tính) hoặc
 * mực (0) trên giấy (1), kênh lục là phần nằm trong tấm trắng của dấu. Màu mực, giấy và gỗ do shader lấy từ token. Ô hạt lặp theo chu
 * kỳ `GRAIN_PERIOD` và chừa lề mỗi phía nên các mức thu nhỏ của ảnh không lem sang ô bên cạnh.
 */
export const ATLAS_CELLS = 4
export const GRAIN_PERIOD = 112
const SIZE = MARK_BOX

/** Bốn ô hạt đầu, năm ô dấu theo thứ tự `CARGO_MARKS`, rồi nhãn địa chỉ và màng quấn. */
export const ATLAS_CELL = { paper: 0, wood: 1, foam: 2, fabric: 3, marks: 4, label: 9, film: 10 } as const

const wrap = (value: number) => ((value % GRAIN_PERIOD) + GRAIN_PERIOD) % GRAIN_PERIOD
const TURN = (Math.PI * 2) / GRAIN_PERIOD
/** Nhiễu tất định trong [-1, 1] cho một điểm nguyên của chu kỳ. */
function noise(x: number, y: number) {
  let hash = Math.imul(wrap(x) + wrap(y) * 131 + 7, 0x27d4eb2d)
  hash = Math.imul(hash ^ (hash >>> 15), 0x85ebca6b)
  return ((hash ^ (hash >>> 13)) >>> 0) / 0x7fffffff - 1
}
/** Nhiễu kéo dài theo trục x thành sợi. */
const strand = (x: number, y: number, length: number) => {
  const at = wrap(x) / length, start = Math.floor(at), part = at - start
  return noise(start * length, y) * (1 - part) + noise((start + 1) * length, y) * part
}

const GRAIN: Partial<Record<number, (x: number, y: number) => number>> = {
  [ATLAS_CELL.paper]: (x, y) => noise(x, y) * 0.35 + strand(x, y, 16) * 0.4,
  // Vân gỗ: vòng năm uốn quanh một mắt gỗ, cộng thớ mảnh
  [ATLAS_CELL.wood]: (x, y) => {
    const dx = wrap(x) - 70, dy = wrap(y) - 48
    const knot = Math.exp(-(dx * dx) / 220 - (dy * dy) / 60)
    const rings = Math.sin(TURN * (wrap(y) * 6) + Math.sin(TURN * wrap(x)) * 1.6 + knot * 7)
    return rings * 0.42 + strand(x, y, 28) * 0.38 - knot * 0.7
  },
  // Xốp: hạt tròn ép sát nhau, sẫm ở khe giữa các hạt
  [ATLAS_CELL.foam]: (x, y) => {
    const step = 14, column = Math.floor(wrap(x) / step), row = Math.floor(wrap(y) / step)
    let nearest = Infinity, second = Infinity
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const cx = (column + i) * step, cy = (row + j) * step
      const distance = Math.hypot(wrap(x) - cx - step * (0.5 + 0.32 * noise(cx, cy)), wrap(y) - cy - step * (0.5 + 0.32 * noise(cy + 3, cx)))
      if (distance < nearest) { second = nearest; nearest = distance } else if (distance < second) second = distance
    }
    return Math.min(1, (second - nearest) / 4) * 1.2 - 0.85
  },
  // Vải bao dệt: sợi ngang và dọc đè lên nhau
  [ATLAS_CELL.fabric]: (x, y) => {
    const over = (Math.floor(wrap(x) / 7) + Math.floor(wrap(y) / 7)) % 2 === 0
    const across = ((over ? wrap(y) : wrap(x)) % 7) / 7
    return Math.sin(across * Math.PI) * 1.1 - 0.72 + noise(x, y) * 0.12
  },
  // Màng quấn: vệt căng dài, thưa
  [ATLAS_CELL.film]: (x, y) => strand(x, Math.round(y / 2) * 2, 56) * 0.55 + Math.sin(TURN * (wrap(y) * 3 + wrap(x))) * 0.35,
}

/** Giá trị hạt 0–255 tại một điểm của ô; trung bình cả ô gần 128 nên hạt không làm lệch màu điểm giao. */
export function grainValue(cell: number, x: number, y: number) {
  const value = GRAIN[cell]?.(x, y) ?? 0
  return Math.max(0, Math.min(255, Math.round(128 + value * 127)))
}

const PAPER = 'rgb(255,255,0)', INK = 'rgb(0,255,0)', OUTSIDE = 'rgb(255,0,0)', LINE = 'rgb(140,255,0)'

function drawGrain(context: CanvasRenderingContext2D, cell: number) {
  const pixels = context.createImageData(SIZE, SIZE)
  const pad = (SIZE - GRAIN_PERIOD) / 2
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    // Ảnh lật dọc khi lên GPU, hạt không có chiều trên dưới nên không cần đổi
    pixels.data.set([grainValue(cell, x - pad, y - pad), 0, 0, 255], (y * SIZE + x) * 4)
  }
  context.putImageData(pixels, (cell % ATLAS_CELLS) * SIZE, Math.floor(cell / ATLAS_CELLS) * SIZE)
}

function inCell(context: CanvasRenderingContext2D, cell: number, draw: () => void) {
  context.save()
  context.translate((cell % ATLAS_CELLS) * SIZE, Math.floor(cell / ATLAS_CELLS) * SIZE)
  context.beginPath(); context.rect(0, 0, SIZE, SIZE); context.clip()
  context.fillStyle = OUTSIDE; context.fillRect(0, 0, SIZE, SIZE)
  draw()
  context.restore()
}

/** Vẽ cả ảnh lên một canvas mới. */
export function drawCargoAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = SIZE * ATLAS_CELLS; canvas.height = SIZE * ATLAS_CELLS
  const context = canvas.getContext('2d')!
  context.fillStyle = 'rgb(128,0,0)'; context.fillRect(0, 0, canvas.width, canvas.height)
  for (const cell of Object.keys(GRAIN)) drawGrain(context, Number(cell))
  context.lineJoin = 'round'
  CARGO_MARKS.forEach((mark, index) => inCell(context, ATLAS_CELL.marks + index, () => {
    context.fillStyle = PAPER; context.fill(new Path2D(platePath(mark)))
    context.fillStyle = INK; context.strokeStyle = INK
    for (const { d, width } of MARK_SHAPES[mark]) {
      if (width) { context.lineWidth = width; context.stroke(new Path2D(d)) } else context.fill(new Path2D(d))
    }
  }))
  inCell(context, ATLAS_CELL.label, () => {
    context.fillStyle = PAPER; context.fill(new Path2D(PLATE))
    context.fillStyle = LINE
    // Vài vạch xám thay chữ: nhãn không ghi điều gì mà dữ liệu không có
    for (const [y, width] of [[24, 62], [46, 88], [64, 74], [96, 40]] as const) context.fillRect(16, y, width, y === 24 ? 12 : 8)
  })
  return canvas
}
