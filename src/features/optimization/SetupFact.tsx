import type { ReactNode } from 'react'

/** Một số liệu của phần "Hàng và xe" (trong `<dl>`): nhãn nhỏ trên, giá trị đậm dưới. */
export function SetupFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-small text-ink-3">{label}</dt>
      <dd className="m-0 text-body font-semibold text-ink-strong">{children}</dd>
    </div>
  )
}
