import { Pause, Play } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { SceneMotion } from './useSceneMotion'

/** Nút dừng chuyển động lặp của cảnh (WCAG 2.2.2). Người chọn giảm chuyển động không có gì để dừng nên không thấy nút. */
export function MotionToggle({ motion, className }: { motion: SceneMotion; className?: string }) {
  const t = useT()
  if (motion.reduced) return null
  const label = t(motion.stopped ? 'dockYard.scene.play' : 'dockYard.scene.pause')
  const Icon = motion.stopped ? Play : Pause
  return (
    <Button variant="glass" size="icon" aria-label={label} title={label} onClick={motion.toggle} className={cn('size-11 focus-visible:outline-cyan-300 pointer-coarse:size-14', className)}>
      <Icon aria-hidden strokeWidth={1.5} />
    </Button>
  )
}
