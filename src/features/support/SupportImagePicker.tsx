import { useId, useState, type ChangeEvent, type KeyboardEvent } from 'react'
import { ChevronLeft, ChevronRight, ImagePlus, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@/components/ui/Dialog'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { MAX_SUPPORT_IMAGES } from './support-chat'

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read image'))
    reader.onerror = () => reject(reader.error ?? new Error('Could not read image'))
    reader.onabort = () => reject(new Error('Image read was cancelled'))
    reader.readAsDataURL(file)
  })
}

export function SupportImagePicker({ images, onChange, disabled = false }: {
  images: readonly string[]
  onChange: (images: string[]) => void
  disabled?: boolean
}) {
  const t = useT()
  const inputId = useId()
  const [error, setError] = useState<string | null>(null)

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? [])
    event.currentTarget.value = ''
    if (files.length === 0) return
    if (images.length + files.length > MAX_SUPPORT_IMAGES) {
      setError(t('support.attachments.maxReached', { max: MAX_SUPPORT_IMAGES }))
      return
    }
    if (files.some((file) => !file.type.startsWith('image/'))) {
      setError(t('support.attachments.invalidType'))
      return
    }

    setError(null)
    try {
      onChange([...images, ...(await Promise.all(files.map(readAsDataUrl)))])
    } catch {
      setError(t('support.attachments.readFailed'))
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <label
          htmlFor={inputId}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-md border border-border bg-bg px-3 py-2 text-small font-medium text-text shadow-e1 hover:bg-surface ${disabled ? 'pointer-events-none opacity-50' : ''}`}
        >
          <ImagePlus className="size-4" strokeWidth={1.5} aria-hidden />
          {t('support.attachments.choose')}
          <input
            id={inputId}
            type="file"
            accept="image/*"
            multiple
            aria-label={t('support.attachments.choose')}
            disabled={disabled}
            className="sr-only"
            onChange={(event) => void handleFiles(event)}
          />
        </label>
        <span className="text-caption text-ink-3">{t('support.attachments.count', { count: images.length, max: MAX_SUPPORT_IMAGES })}</span>
      </div>
      <p className="m-0 text-caption text-ink-3">{t('support.attachments.hint', { max: MAX_SUPPORT_IMAGES })}</p>
      {error ? <p role="alert" className="m-0 text-caption text-badge-danger-fg">{error}</p> : null}
      {images.length > 0 ? (
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
          {images.map((image, index) => (
            <li key={`${index}-${image.slice(0, 32)}`} className="relative size-16 overflow-hidden rounded-md border border-border bg-n-50">
              <img src={image} alt={t('support.attachments.preview', { index: index + 1 })} className="size-full object-cover" />
              <Button
                type="button"
                variant="secondary"
                size="icon"
                aria-label={t('support.attachments.remove', { index: index + 1 })}
                disabled={disabled}
                onClick={() => onChange(images.filter((_, imageIndex) => imageIndex !== index))}
                className="absolute right-0.5 top-0.5 size-6 rounded-full bg-bg/90 p-1"
              >
                <X className="size-3.5" strokeWidth={1.75} aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

/**
 * Ảnh đính kèm đã gửi (nội dung yêu cầu, từng câu trả lời, "Trao đổi gần đây" của `/ho-tro`): một hàng ảnh nhỏ cùng cỡ nằm ngang, nhiều
 * ảnh thì cuộn ngang, không xuống dòng. Bấm một ảnh mở `SupportImageViewer` — ảnh lớn, nút trước / sau, phím ← → Home End.
 */
export function SupportImages({ images }: { images: readonly string[] | undefined }) {
  const t = useT()
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  if (!images || images.length === 0) return null
  return (
    <>
      <ul
        aria-label={t('support.attachments.list')}
        className="m-0 mt-2 flex list-none flex-nowrap gap-2 overflow-x-auto p-0 pb-1"
      >
        {images.map((image, index) => (
          <li key={`${index}-${image.slice(0, 32)}`} className="flex-none">
            <button
              type="button"
              aria-label={t('support.attachments.open', { index: index + 1 })}
              onClick={() => setOpenIndex(index)}
              className="block size-20 cursor-zoom-in overflow-hidden rounded-md border border-border bg-n-50 transition-shadow hover:shadow-e2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary pointer-coarse:size-24"
            >
              <img src={image} alt={t('support.attachments.preview', { index: index + 1 })} className="size-full object-cover" />
            </button>
          </li>
        ))}
      </ul>
      {openIndex === null ? null : (
        <SupportImageViewer images={images} index={openIndex} onIndexChange={setOpenIndex} onClose={() => setOpenIndex(null)} />
      )}
    </>
  )
}

function SupportImageViewer({ images, index, onIndexChange, onClose }: {
  images: readonly string[]
  index: number
  onIndexChange: (index: number) => void
  onClose: () => void
}) {
  const t = useT()
  const last = images.length - 1
  const name = t('support.attachments.preview', { index: index + 1 })
  const go = (next: number) => onIndexChange(Math.min(last, Math.max(0, next)))

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const target = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: last }[event.key]
    if (target === undefined) return
    event.preventDefault()
    go(target)
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent
        aria-describedby={undefined}
        onKeyDown={handleKeyDown}
        className="w-[min(64rem,100%)] bg-panel-dark text-white"
        overlayClassName="p-4"
      >
        <div className="flex items-center gap-3 px-4 py-3">
          <DialogTitle className="m-0 min-w-0 flex-1 truncate text-small font-medium">{name}</DialogTitle>
          <span className="text-small tabular-nums text-white/70">{t('support.attachments.counter', { index: index + 1, total: images.length })}</span>
          <DialogClose asChild>
            <Button type="button" variant="ghost" size="icon" aria-label={t('support.attachments.close')} className="text-white hover:bg-white/10 hover:text-white">
              <X className="size-5" strokeWidth={1.75} aria-hidden />
            </Button>
          </DialogClose>
        </div>
        <div className="relative flex items-center justify-center bg-black px-14 py-4">
          <img src={images[index]} alt={name} className="max-h-[75dvh] max-w-full object-contain" />
          {images.length > 1 ? (
            <>
              <Button
                type="button"
                variant="secondary"
                size="icon"
                aria-label={t('support.attachments.previous')}
                disabled={index === 0}
                onClick={() => go(index - 1)}
                className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-bg/90 pointer-coarse:size-12"
              >
                <ChevronLeft className="size-5" strokeWidth={1.75} aria-hidden />
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="icon"
                aria-label={t('support.attachments.next')}
                disabled={index === last}
                onClick={() => go(index + 1)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-bg/90 pointer-coarse:size-12"
              >
                <ChevronRight className="size-5" strokeWidth={1.75} aria-hidden />
              </Button>
            </>
          ) : null}
        </div>
        {images.length > 1 ? (
          <ul aria-hidden className="m-0 flex list-none justify-center gap-2 overflow-x-auto p-3">
            {images.map((image, thumbIndex) => (
              <li key={`${thumbIndex}-${image.slice(0, 32)}`} className="flex-none">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => go(thumbIndex)}
                  className={cn(
                    'block size-12 overflow-hidden rounded-sm border-2',
                    thumbIndex === index ? 'border-cyan-300' : 'border-transparent opacity-60 hover:opacity-100',
                  )}
                >
                  <img src={image} alt="" className="size-full object-cover" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
