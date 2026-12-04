import { ChevronDown } from 'lucide-react'
import { useId, type ComponentProps, type ReactNode } from 'react'
import { disabledClass, FieldLabel, FieldMessage, fieldBoxClass, focusClass } from '@/components/ui/field-styles'
import { cn } from '@/lib/utils'
import { TOUCH_CONTROL } from './touch-control'

/**
 * Ô chọn gốc của trình duyệt tô theo ô nhập V2.3 (`field-styles.tsx`): nhãn phía trên, cao 40 px trên máy bàn, 56 px và chữ 16 px trên
 * máy cảm ứng (`TOUCH_CONTROL`), mũi tên Lucide thay mũi tên của trình duyệt. Dùng cho danh sách ngắn đọc từ máy chủ (kho được phân
 * công, trạng thái điều chuyển); ô chọn khác dùng `SelectField` (Radix). Tên truy cập là chữ nhãn — dấu `*` chỉ để nhìn.
 */
export function NativeSelectField({
  label,
  hint,
  required,
  className,
  id,
  children,
  ...props
}: Omit<ComponentProps<'select'>, 'size'> & { label: ReactNode; hint?: ReactNode }) {
  const generatedId = useId()
  const selectId = id ?? generatedId
  const hintId = `${selectId}-mo-ta`
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <FieldLabel htmlFor={selectId} required={required}>{label}</FieldLabel>
      <div className="relative">
        <select
          id={selectId}
          required={required}
          aria-describedby={hint ? hintId : undefined}
          className={cn(
            'h-10 w-full cursor-pointer appearance-none truncate pr-9 pl-3 disabled:cursor-not-allowed',
            fieldBoxClass(false),
            focusClass,
            disabledClass,
            TOUCH_CONTROL,
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-n-600" strokeWidth={1.5} />
      </div>
      <FieldMessage id={hintId} hint={hint} />
    </div>
  )
}
