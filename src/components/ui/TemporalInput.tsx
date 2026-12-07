import { CalendarDays } from 'lucide-react'
import type { ChangeEvent, ComponentProps, FocusEvent, ReactNode } from 'react'
import { useId, useRef, useState } from 'react'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { formatDateText, formatMonthText, parseDateText, parseMonthText, parseTimeText } from './date-text'
import { disabledClass, FieldLabel, FieldMessage, fieldBoxClass, focusClass, readOnlyClass } from './field-styles'

type Kind = 'date' | 'time' | 'month'

type Spec = {
  parse: (text: string) => string | null
  format: (value: string) => string
  /** Dấu ngăn tự chèn khi gõ số liền: "08" → "08/" */
  separator: string
  /** Độ dài của từng nhóm số đứng trước một dấu ngăn */
  groups: readonly number[]
  placeholder: 'datePlaceholder' | 'timePlaceholder' | 'monthPlaceholder'
  picker: 'openCalendar' | 'openMonths' | null
}

const SPECS: Record<Kind, Spec> = {
  date: { parse: parseDateText, format: formatDateText, separator: '/', groups: [2, 5], placeholder: 'datePlaceholder', picker: 'openCalendar' },
  time: { parse: parseTimeText, format: (value) => value, separator: ':', groups: [2], placeholder: 'timePlaceholder', picker: null },
  month: { parse: parseMonthText, format: formatMonthText, separator: '/', groups: [2], placeholder: 'monthPlaceholder', picker: 'openMonths' },
}

/** Trình duyệt có bảng chọn của `<input type>` này không (Firefox chưa có ô tháng; jsdom không có `showPicker`). */
function pickerSupported(kind: Kind): boolean {
  if (typeof document === 'undefined' || !('showPicker' in HTMLInputElement.prototype)) return false
  const probe = document.createElement('input')
  probe.type = kind
  return probe.type === kind
}

/** Gõ số liền thì tự chèn dấu ngăn ngay sau nhóm vừa đủ; chỉ khi chữ dài thêm, để xoá lùi không bị chèn lại. */
function withSeparator(spec: Spec, previous: string, next: string): string {
  if (next.length !== previous.length + 1 || !next.startsWith(previous)) return next
  // Gõ thêm dấu ngăn ngay sau dấu đã tự chèn thì bỏ, không thành "08//"
  if (next.endsWith(spec.separator) && previous.endsWith(spec.separator)) return previous
  return spec.groups.includes(next.length) && /^[\d/:]+$/.test(next) && /\d$/.test(next) ? next + spec.separator : next
}

type TemporalInputProps = Omit<ComponentProps<'input'>, 'size' | 'type' | 'value' | 'defaultValue' | 'onChange'> & {
  label?: ReactNode
  hint?: ReactNode
  error?: ReactNode
  required?: boolean
  /** Giá trị chuẩn như ô của trình duyệt: `YYYY-MM-DD`, `HH:mm`, `YYYY-MM`; rỗng khi chưa có */
  value?: string
  defaultValue?: string
  /** Nhận giá trị chuẩn, hoặc `''` khi chữ đang gõ chưa thành một ngày / giờ / tháng có thật — như ô của trình duyệt */
  onChange?: (value: string) => void
}

function TemporalInput({ kind, label, hint, error, required, id, className, value, defaultValue, onChange, onBlur, readOnly, disabled, min, max, ...props }: TemporalInputProps & { kind: Kind }) {
  const t = useT()
  const spec = SPECS[kind]
  const generatedId = useId()
  const inputId = id ?? generatedId
  const describedById = `${inputId}-mo-ta`
  const invalid = Boolean(error)
  const pickerRef = useRef<HTMLInputElement>(null)
  const [uncontrolled, setUncontrolled] = useState(defaultValue ?? '')
  const committed = value ?? uncontrolled
  const [text, setText] = useState(() => spec.format(committed))
  const [shown, setShown] = useState(committed)
  const [canPick] = useState(() => spec.picker !== null && pickerSupported(kind))

  // Giá trị đổi từ ngoài (reset form, chọn trên lịch, URL đổi): viết lại chữ, trừ khi chữ đang gõ đã mang đúng giá trị đó
  if (committed !== shown) {
    setShown(committed)
    if ((spec.parse(text) ?? '') !== committed) setText(spec.format(committed))
  }

  function commit(next: string) {
    if (next === committed) return
    if (value === undefined) setUncontrolled(next)
    onChange?.(next)
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const next = withSeparator(spec, text, event.currentTarget.value)
    setText(next)
    commit(spec.parse(next) ?? '')
  }

  function handleBlur(event: FocusEvent<HTMLInputElement>) {
    const parsed = spec.parse(text)
    if (parsed) setText(spec.format(parsed))
    onBlur?.(event)
  }

  function openPicker() {
    try {
      pickerRef.current?.showPicker()
    } catch {
      // Trình duyệt từ chối mở bảng chọn (khung nhúng khác nguồn…): vẫn gõ được ngày vào ô
    }
  }

  // Ô của trình duyệt luôn có (giữ min / max), nút mở bảng chọn chỉ khi trình duyệt mở được
  const hasPicker = spec.picker !== null && !readOnly && !disabled
  const showPicker = hasPicker && canPick

  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <FieldLabel htmlFor={inputId} required={required}>
          {label}
        </FieldLabel>
      ) : null}

      <div className="relative">
        <input
          id={inputId}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder={t(`common.temporalInput.${spec.placeholder}`)}
          value={text}
          onChange={handleChange}
          onBlur={handleBlur}
          readOnly={readOnly}
          disabled={disabled}
          aria-invalid={invalid || undefined}
          aria-required={required || undefined}
          aria-describedby={hint || error ? describedById : undefined}
          className={cn(
            'h-10 w-full min-w-0 py-0 pl-3 font-mono tabular-nums placeholder:text-text-3',
            showPicker ? 'pr-11 pointer-coarse:pr-15' : 'pr-3',
            fieldBoxClass(invalid),
            focusClass,
            disabledClass,
            readOnlyClass,
            className,
          )}
          {...props}
        />
        {hasPicker ? (
          <>
            {/* Ô của trình duyệt chỉ để mở bảng chọn: bảng trả về giá trị chuẩn nên không nhầm ngày với tháng như khi gõ */}
            <input
              ref={pickerRef}
              type={kind}
              tabIndex={-1}
              aria-hidden
              // Không thuộc form nào: không gửi đi, không chặn form bằng min / max của trình duyệt
              form=""
              value={committed}
              min={min}
              max={max}
              onChange={(event) => commit(event.currentTarget.value)}
              className="pointer-events-none absolute inset-0 opacity-0"
            />
            {showPicker && spec.picker ? (
              <button
                type="button"
                aria-label={t(`common.temporalInput.${spec.picker}`)}
                onClick={openPicker}
                className="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-r-md text-ink-3 outline-none hover:text-ink-strong focus-visible:text-ink-strong focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary pointer-coarse:w-14"
              >
                <CalendarDays aria-hidden className="size-5" strokeWidth={1.5} />
              </button>
            ) : null}
          </>
        ) : null}
      </div>

      <FieldMessage id={describedById} error={error} hint={hint} />
    </div>
  )
}

/**
 * Ô ngày, giờ, tháng của app thay `<input type="date|time|month">` của trình duyệt. Ô của trình duyệt hiện theo ngôn ngữ của
 * máy: máy tiếng Anh (Mỹ) hiện "08/12/2026" là ngày 12 tháng 8 và giờ "06:00 PM". Ô của app luôn hiện `dd/mm/yyyy`, `hh:mm`
 * (24 giờ), `mm/yyyy` ở mọi ngôn ngữ; giá trị đưa ra giữ dạng của ô trình duyệt (`YYYY-MM-DD`, `HH:mm`, `YYYY-MM`) và là `''`
 * khi chữ chưa thành ngày có thật, như ô của trình duyệt — luật kiểm của form không đổi. Nút lịch mở bảng chọn của trình duyệt.
 * Dùng với react-hook-form qua `Controller` (`{...field}`): `onChange` nhận giá trị, không nhận sự kiện.
 */
export function DateInput(props: TemporalInputProps) {
  return <TemporalInput kind="date" {...props} />
}

export function TimeInput(props: TemporalInputProps) {
  return <TemporalInput kind="time" {...props} />
}

export function MonthInput(props: TemporalInputProps) {
  return <TemporalInput kind="month" {...props} />
}
