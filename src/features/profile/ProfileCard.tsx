import { useId, type ReactNode } from 'react'
import { Card, CardActions, CardBody, CardHeader, CardMeta, CardTitle } from '@/components/ui/Card'
import { cn } from '@/lib/utils'
import { SECTION_TEXT } from './profile-styles'

/** Vỏ của các thẻ chỉ đọc trong Hồ sơ: vùng có tên là tiêu đề thẻ, cùng đầu thẻ với hai thẻ form. */
export function ProfileCard({
  title,
  description,
  aside,
  children,
  className,
}: {
  title: string
  description?: string
  /** Nhãn ngắn ở cuối đầu thẻ. */
  aside?: ReactNode
  children: ReactNode
  className?: string
}) {
  const titleId = useId()
  return (
    <section aria-labelledby={titleId} className="min-w-0">
      <Card>
        <CardHeader>
          <CardTitle as="h2" id={titleId}>
            {title}
          </CardTitle>
          {description ? <CardMeta className={SECTION_TEXT}>{description}</CardMeta> : null}
          {aside ? <CardActions>{aside}</CardActions> : null}
        </CardHeader>
        <CardBody className={cn('p-5', className)}>{children}</CardBody>
      </Card>
    </section>
  )
}

export type ProfileFact = { readonly label: string; readonly value: string | undefined }

/** Danh sách nhãn – giá trị; dòng không có giá trị thì bỏ. */
export function ProfileFacts({ facts }: { facts: readonly ProfileFact[] }) {
  return (
    <dl className="m-0 flex flex-col gap-3">
      {facts.map(({ label, value }) =>
        value ? (
          <div key={label} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-caption text-ink-3 pointer-coarse:text-body-lg">{label}</dt>
            <dd className="m-0 break-words text-ink-1">{value}</dd>
          </div>
        ) : null,
      )}
    </dl>
  )
}
