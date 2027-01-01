import { Badge } from '@/components/ui/Badge'

/** Nhãn của số do bộ mô phỏng tính, màu đọc được trên nền tối (như Planner). Không dịch. */
export function MockTag() {
  return <Badge shape="tag" tone="mock" className="border-amber-500/45 text-amber-500">MOCK RESULT</Badge>
}
