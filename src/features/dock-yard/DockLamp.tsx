import { cn } from '@/lib/utils'
import type { BayLamp } from './dock-types'

const LAMPS: Readonly<Record<BayLamp, string>> = {
  off: 'border-2 border-sky-text-3 bg-transparent',
  ready: 'bg-cyan-400 ring-4 ring-cyan-400/20',
  attention: 'bg-amber-500 ring-4 ring-amber-500/25',
  running: 'bg-azure-500 ring-4 ring-azure-500/35',
  done: 'bg-green-500 ring-4 ring-green-500/25',
}

/** Đèn của cửa. Chỉ là hình: chip trạng thái bên cạnh luôn nói bằng chữ. */
export function DockLamp({ lamp, className }: { lamp: BayLamp; className?: string }) {
  return <span aria-hidden className={cn('block size-2.5 flex-none rounded-full', LAMPS[lamp], className)} />
}
