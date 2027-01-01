import { useState } from 'react'
import { cn } from '@/lib/utils'
import { loadImage } from '../scene-images'

/** Hàng trong thùng: mức mới hiện dần đè lên mức cũ, nên kiện dày lên chứ không nhấp nháy. Lần vẽ đầu thì hiện ngay. */
export function LoadLayer({ step }: { step: number }) {
  const [shown, setShown] = useState<{ now: number; before: number | null }>({ now: step, before: null })
  if (shown.now !== step) setShown({ now: step, before: shown.now })

  return (
    <>
      {shown.before ? <i className="yard-l yard-load" style={loadImage(shown.before)} /> : null}
      {shown.now > 0 ? <i key={shown.now} className={cn('yard-l yard-load', shown.before !== null && 'yard-load-new')} style={loadImage(shown.now)} /> : null}
    </>
  )
}
