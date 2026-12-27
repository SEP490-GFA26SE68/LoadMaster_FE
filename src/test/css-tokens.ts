/** Token của `src/index.css` cho test chạy ở node, nơi không có `getComputedStyle` để `readToken` đọc. */

/** Biến của khối `:root` đầu tiên (giao diện sáng), `var(--x)` đã thay bằng giá trị. */
export function rootTokens(css: string): Map<string, string> {
  const root = css.slice(css.indexOf(':root {'), css.indexOf('\n}', css.indexOf(':root {')))
  const raw = new Map([...root.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]))
  const resolve = (value: string): string => value.replace(/var\((--[\w-]+)\)/g, (_, name: string) => resolve(raw.get(name) ?? ''))
  return new Map([...raw].map(([name, value]) => [name, resolve(value)]))
}
