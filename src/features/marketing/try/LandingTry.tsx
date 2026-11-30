import { zodResolver } from '@hookform/resolvers/zod'
import { Calculator, ShieldCheck } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { PUBLIC_TOUCH } from '../public-chrome'
import { Reveal, useRevealMotion } from '../reveal'
import { SectionHeading } from '../SectionHeading'
import { TRY_ANCHOR } from './try-anchor'
import { TRY_THINK_MS } from './try-build'
import { TryAxleTab } from './TryAxleTab'
import { toTryInput, TRY_DEFAULTS, tryFormSchema, type TryFormValues } from './try-form'
import { TryCartonFields } from './TryCartonFields'
import { TryDescribe } from './TryDescribe'
import { TRY_NOTE } from './TryNumberInput'
import { TryResults } from './TryResults'
import { TryTruckFields } from './TryTruckFields'
import { TRY_DESCRIBE_AVAILABLE, useTryDescribe } from './useTryExtract'
import { useTryRun } from './useTryRun'

/** Tab 56 px, chữ 16 px trên máy cảm ứng (AGENTS mục 10). */
const TAB = 'pointer-coarse:h-14 pointer-coarse:text-body-lg'
/** Vùng nội dung của tab nhận focus bằng bàn phím (Radix): vòng focus theo token. */
const PANEL = 'mt-6 rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary'

/**
 * "Thử với hàng của bạn" (`#thu-ngay`) có hai tab — "Xếp thử xe của bạn" (mở sẵn) và "Tải trục" (`TryAxleTab`: kéo khối lượng và trọng tâm
 * hàng, xem tải hai trục của xe mẫu). Tab chưa mở thì nội dung của nó không dựng; form và kết quả của tab xếp thử nằm ở đây, trên cả hai
 * tab, nên đổi tab rồi quay lại số đang nhập và ba phương án vừa tính vẫn còn. Tab xếp thử: khách nhập lòng thùng xe (cm, kg) và một tới bốn loại kiện (kèm điểm giao), bấm "Tính ba phương
 * án" — nút phụ, vì nút chính duy nhất của trang nằm ở phần mở đầu — và bộ tối ưu mô phỏng của ứng dụng chạy **một lần** ngay trên trình
 * duyệt (Web Worker khi có), ra ba phương án A · B · C theo ba mục tiêu. Không tài khoản, không credit, không máy chủ; chỉ chạy khi bấm,
 * bấm lại trong lúc đang tính thì lần cũ bị bỏ. Từ 1.280 px form trái, kết quả phải; hẹp hơn xếp chồng. Form có thể cao hơn một màn hình
 * (tới bốn loại kiện): cột kết quả dính dưới đầu trang (khi màn cao từ 768 px), và tính xong thì cột được cuộn vào khung nhìn nếu đang bị
 * cắt (`try-scroll.ts`) — nút chạy nằm cuối form nên cột dính bị đáy form kéo lên. Trong lúc tính, nút giữ nguyên chiều rộng (icon đổi thành vòng quay) và vẫn bấm được.
 * Khi trợ lý AI chạy trên máy chủ (nhóm `assistant`), đầu cột form có ô "Mô tả hàng bằng lời" (`TryDescribe`): máy chủ đọc mô tả ra số và
 * điền form, khách vẫn tự bấm "Tính ba phương án". Ô và lượt điền của nó cũng giữ ở đây (`useTryDescribe`) để còn nguyên khi đổi tab.
 */
export function LandingTry() {
  const t = useT()
  const form = useForm<TryFormValues>({ resolver: zodResolver(tryFormSchema), defaultValues: TRY_DEFAULTS, mode: 'onTouched' })
  // Chuyển động bật: lần tính có pha "đang tính" 3 giây (các bước ở cột kết quả). Tắt (giảm chuyển động, jsdom): kết quả về ngay
  const run = useTryRun({ minMs: useRevealMotion() ? TRY_THINK_MS : 0 })
  const describe = useTryDescribe(form)
  const running = run.isPending

  const handleValid = (values: TryFormValues) => {
    const input = toTryInput(values)
    if (input !== null) run.mutate(input)
  }

  return (
    <section id={TRY_ANCHOR} aria-labelledby="landing-try" className="scroll-mt-24 px-4 py-8 sm:py-12 md:px-shell lg:py-16">
      <SectionHeading id="landing-try" title={t('landingTry.title')} lede={t('landingTry.lede')} />
      <Tabs defaultValue="pack" className="mt-6">
        <TabsList aria-label={t('landingTry.tabs.label')} className="px-0">
          <TabsTrigger value="pack" className={TAB}>{t('landingTry.tabs.pack')}</TabsTrigger>
          <TabsTrigger value="axle" className={TAB}>{t('landingTry.tabs.axle')}</TabsTrigger>
        </TabsList>
        <TabsContent value="pack" className={cn(PANEL, 'grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] xl:items-start')}>
          <Reveal className="min-w-0">
            <Card className="flex flex-col gap-5 p-4 sm:p-5">
              {TRY_DESCRIBE_AVAILABLE ? <TryDescribe describe={describe} /> : null}
              <form noValidate aria-label={t('landingTry.form.label')} onSubmit={form.handleSubmit(handleValid)} className="flex flex-col gap-5">
                <TryTruckFields form={form} />
                <TryCartonFields form={form} />
                <div className="flex flex-col gap-3 border-t border-line-soft pt-4">
                  <Button type="submit" variant="secondary" aria-busy={running || undefined} className={cn('self-start', PUBLIC_TOUCH)}>
                    {running ? (
                      // Vùng `status` của cột kết quả đã đọc "đang tính": vòng quay chỉ là hình
                      <span aria-hidden className="contents"><Spinner /></span>
                    ) : (
                      <Calculator aria-hidden strokeWidth={1.5} />
                    )}
                    {t('landingTry.form.run')}
                  </Button>
                  <p className={cn(TRY_NOTE, 'flex items-start gap-2')}>
                    <ShieldCheck aria-hidden strokeWidth={1.5} className="mt-0.5 size-4 flex-none text-primary" />
                    {t(TRY_DESCRIBE_AVAILABLE ? 'landingTry.form.privacyWithDescribe' : 'landingTry.form.privacy')}
                  </p>
                </div>
              </form>
            </Card>
          </Reveal>
          <Reveal index={1} className="min-w-0 xl:[@media(min-height:48rem)]:sticky xl:[@media(min-height:48rem)]:top-20">
            <TryResults control={form.control} run={run} />
          </Reveal>
        </TabsContent>
        <TabsContent value="axle" className={PANEL}>
          <TryAxleTab />
        </TabsContent>
      </Tabs>
    </section>
  )
}
