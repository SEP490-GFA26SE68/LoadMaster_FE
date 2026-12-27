import { useEffect } from 'react'
import type { DriveRun } from './drive-types'

/** Phím ở đây thuộc về chính phần tử đó: ô nhập, hộp thoại, menu, và nhóm nút tự dùng mũi tên. */
const OWN_KEYS = 'input, textarea, select, [contenteditable="true"], [role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]'
const OWN_ARROWS = '[role="radiogroup"], [role="tablist"], [role="slider"]'

/** Việc của một phím khi đang chạy giả định; `null` là không phải phím của chế độ này. Focus ở một nút thì Space bấm chính nút đó. */
export function driveKey(key: string, target: Element | null): 'exit' | 'toggle' | 'next' | 'previous' | 'restart' | null {
  if (target?.closest(OWN_KEYS)) return null
  if (key === 'Escape') return 'exit'
  if (key === ' ') return target?.closest('button, a') ? null : 'toggle'
  if (target?.closest(OWN_ARROWS)) return null
  if (key === 'ArrowRight') return 'next'
  if (key === 'ArrowLeft') return 'previous'
  return key === 'Home' ? 'restart' : null
}

/**
 * Space dừng / chạy tiếp, ← → qua từng điểm, Home chạy lại từ đầu, Esc thoát. Nghe ở pha bắt của `window` và chặn lan tiếp: cùng những phím
 * này là phím phát lại của Planner.
 */
export function useDriveKeys(run: DriveRun | null, close: () => void) {
  useEffect(() => {
    if (!run) return
    const { controls } = run
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return
      const action = driveKey(event.key, event.target instanceof Element ? event.target : null)
      if (!action) return
      event.preventDefault()
      event.stopPropagation()
      if (action === 'exit') close()
      else controls[action]()
    }
    window.addEventListener('keydown', handleKeyDown, true)
    return () => window.removeEventListener('keydown', handleKeyDown, true)
  }, [run, close])
}
