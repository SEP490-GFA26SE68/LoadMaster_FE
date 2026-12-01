import { useFormat } from '@/lib/i18n'

/** Số đếm theo ngôn ngữ; chưa có số thì `undefined` để dòng hiện "—". */
export function useCountText() {
  const format = useFormat()
  return (count: number | undefined) => (count === undefined ? undefined : format.integer(count))
}
