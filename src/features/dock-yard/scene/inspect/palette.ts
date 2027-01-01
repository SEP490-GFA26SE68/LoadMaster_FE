/** Màu để vẽ lên canvas, đọc từ token của trang. Canvas không hiểu `var(--…)` nên đổi sẵn ra ba số. */
export type Rgb = readonly [number, number, number]
export type Palette = { readonly ink: Rgb; readonly deep: Rgb; readonly paper: Rgb; readonly kraft: Rgb; readonly tape: Rgb }

export function parseHex(text: string): Rgb | null {
  const hex = text.trim().replace('#', '')
  const full = hex.length === 3 ? [...hex].map((digit) => digit + digit).join('') : hex
  if (!/^[0-9a-f]{6}$/i.test(full)) return null
  return [Number.parseInt(full.slice(0, 2), 16), Number.parseInt(full.slice(2, 4), 16), Number.parseInt(full.slice(4, 6), 16)]
}

export const mix = (a: Rgb, b: Rgb, share: number): Rgb => [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share, a[2] + (b[2] - a[2]) * share]
const channel = (value: number) => Math.round(Math.min(255, Math.max(0, value)))
export const shade = (color: Rgb, light: number): string => `rgb(${color.map((value) => channel(value * light)).join(',')})`
export const fade = (color: Rgb, alpha: number): string => `rgba(${color.map(channel).join(',')},${alpha})`

export function readPalette(element: Element): Palette {
  const style = getComputedStyle(element)
  const token = (name: string): Rgb => parseHex(style.getPropertyValue(name)) ?? [128, 128, 128]
  return {
    ink: token('--n-900'),
    deep: token('--cyan-950'),
    paper: token('--n-0'),
    kraft: mix(token('--amber-200'), token('--amber-700'), 0.5),
    tape: token('--amber-50'),
  }
}
