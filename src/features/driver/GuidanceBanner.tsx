import {
  ArrowUp, CornerUpLeft, CornerUpRight, MapPinCheck, MoveUpLeft, MoveUpRight, Navigation, RotateCcw, RotateCw, Undo2, Redo2, type LucideIcon,
} from 'lucide-react'

/** Mũi tên của từng hướng rẽ; hướng không có trong bảng (và lúc chưa có bước chỉ đường) dùng mũi tên định hướng chung. */
const MANEUVER_ICONS: Readonly<Record<string, LucideIcon>> = {
  'turn-right': CornerUpRight,
  'turn-left': CornerUpLeft,
  straight: ArrowUp,
  merge: ArrowUp,
  'uturn-right': Redo2,
  'uturn-left': Undo2,
  arrive: MapPinCheck,
  'ramp-right': MoveUpRight,
  'ramp-left': MoveUpLeft,
  'fork-right': MoveUpRight,
  'fork-left': MoveUpLeft,
  'roundabout-right': RotateCw,
  'roundabout-left': RotateCcw,
}

/**
 * Biển chỉ đường trên bản đồ của tài xế: nền tối đặc như biển đường, mũi tên lớn theo hướng rẽ rồi câu chỉ dẫn. Không phải nút — nền đặc
 * tối và ô mũi tên tách nó khỏi các nút của màn.
 */
export function GuidanceBanner({ maneuver, text }: { maneuver?: string; text: string }) {
  const Icon = (maneuver === undefined ? undefined : MANEUVER_ICONS[maneuver]) ?? Navigation
  return (
    <div className="flex items-center gap-3 rounded-lg bg-cyan-950 p-3 text-white">
      <span aria-hidden className="grid size-12 flex-none place-items-center rounded-md bg-cyan-400 text-cyan-950">
        <Icon className="size-7" strokeWidth={2} />
      </span>
      <p className="m-0 min-w-0 font-display text-h3 font-[650] text-pretty">{text}</p>
    </div>
  )
}
