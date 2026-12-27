import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { restrictToHorizontalAxis, restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers'
import { SortableContext, arrayMove, horizontalListSortingStrategy, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { useLayoutEffect, useRef, type MouseEvent, type ReactNode } from 'react'
import { useT } from '@/lib/i18n'
import type { StopItem } from './trip-summary'

/** Đưa một điểm lên trước (`-1`) hoặc ra sau (`1`) một lượt giao. */
export type StopMove = (id: string, delta: -1 | 1) => void

/**
 * Vỏ `<ol>` kéo thả đổi thứ tự điểm giao (dnd-kit, chuột và bàn phím), chung cho hàng điểm nằm ngang của sơ đồ tuyến và danh sách dọc của
 * chuyến máy chủ: lời đọc cho trình đọc màn hình, và trả tiêu điểm về nút dời (`MoveButton`) sau khi điểm đổi chỗ. Kéo hay bấm chỉ đổi
 * bản nháp của nơi gọi.
 */
export function SortableStops({ stops, vertical = false, className, onReorder, children }: {
  stops: readonly StopItem[]
  /** Danh sách dọc: kéo lên xuống. */
  vertical?: boolean
  className?: string
  /** Thả một điểm ở chỗ mới: mã các điểm theo thứ tự mới. */
  onReorder?: (ids: readonly string[]) => void
  children: ReactNode
}) {
  const t = useT()
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const ids = stops.map((stop) => stop.id)
  const indexOf = (id: UniqueIdentifier) => ids.indexOf(String(id))

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id || !onReorder) return
    const from = indexOf(active.id)
    const to = indexOf(over.id)
    if (from !== -1 && to !== -1) onReorder(arrayMove(ids, from, to))
  }

  /** Tên điểm đang kéo và lượt giao của chỗ nó đang đứng, cho câu đọc của trình đọc màn hình. */
  const place = (id: UniqueIdentifier, at: UniqueIdentifier) => ({ name: stops[indexOf(id)]?.name ?? '', number: indexOf(at) + 1, total: ids.length })
  const announcements: Announcements = {
    onDragStart: ({ active }) => t('stopOrder.drag.picked', place(active.id, active.id)),
    onDragOver: ({ active, over }) => (over ? t('stopOrder.drag.over', place(active.id, over.id)) : undefined),
    onDragEnd: ({ active, over }) => t('stopOrder.drag.dropped', place(active.id, over?.id ?? active.id)),
    onDragCancel: ({ active }) => t('stopOrder.drag.cancelled', { name: place(active.id, active.id).name }),
  }

  // Điểm đổi chỗ thì React dời cả thẻ nên nút vừa bấm mất tiêu điểm: trả về đúng nút đó, hết chỗ để dời thì sang nút bên kia
  const listRef = useRef<HTMLOListElement>(null)
  const pressed = useRef<{ id: string; move: string | undefined } | null>(null)
  const orderKey = ids.join(' ')
  useLayoutEffect(() => {
    const target = pressed.current
    if (!target) return
    pressed.current = null
    const buttons = [...(listRef.current?.querySelectorAll<HTMLButtonElement>('button[data-move]') ?? [])]
      .filter((button) => button.dataset.stop === target.id && !button.disabled)
    const same = buttons.find((button) => button.dataset.move === target.move)
    ;(same ?? buttons[0])?.focus()
  }, [orderKey])

  function handleClickCapture({ target }: MouseEvent) {
    const button = target instanceof Element ? target.closest<HTMLButtonElement>('button[data-move]') : null
    pressed.current = button?.dataset.stop ? { id: button.dataset.stop, move: button.dataset.move } : null
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[vertical ? restrictToVerticalAxis : restrictToHorizontalAxis, restrictToParentElement]}
      accessibility={{ announcements, screenReaderInstructions: { draggable: t(vertical ? 'stopOrder.drag.instructionsVertical' : 'stopOrder.drag.instructions') } }}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={ids} strategy={vertical ? verticalListSortingStrategy : horizontalListSortingStrategy}>
        <ol ref={listRef} aria-label={t('trips.route.label', { count: stops.length })} onClickCapture={handleClickCapture} className={className}>
          {children}
        </ol>
      </SortableContext>
    </DndContext>
  )
}
