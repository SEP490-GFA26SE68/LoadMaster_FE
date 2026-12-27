import { useId, useRef, useState } from 'react'
import { Download, FileSpreadsheet, FileUp, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'
import { FieldLabel, FieldMessage } from '@/components/ui/field-styles'
import { Spinner } from '@/components/ui/Spinner'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { downloadBlob } from '@/features/trips/download-file'
import {
  downloadRequirementExcelTemplate,
  previewRequirementExcel,
  type RequirementExcelPreview,
} from './requirement-writes-api'

const ACCEPT = '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

export function RequirementExcelField({
  disabled,
  file,
  required = false,
  error,
  onPreview,
  onClear,
}: {
  disabled?: boolean
  file: File | null
  required?: boolean
  error?: string
  onPreview: (file: File, preview: RequirementExcelPreview) => void
  onClear: () => void
}) {
  const t = useT()
  const inputId = useId()
  const input = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState(false)
  const [dragging, setDragging] = useState(false)
  const busy = disabled || pending

  async function downloadTemplate() {
    try {
      downloadBlob(await downloadRequirementExcelTemplate(), 'mau-yeu-cau-giao.xlsx')
    } catch (error) {
      toast.error(dataErrorMessage(error, t))
    }
  }

  async function onFile(next: File | undefined) {
    if (!next || busy) return
    if (!/\.xlsx$/i.test(next.name)) {
      toast.error(t('requirements.excel.xlsxOnly'))
      return
    }
    setPending(true)
    try {
      onPreview(next, await previewRequirementExcel(next))
    } catch (error) {
      toast.error(dataErrorMessage(error, t))
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border p-4 md:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">
          <FieldLabel htmlFor={inputId} required={required}>{t('requirements.excel.title')}</FieldLabel>
        </h3>
        <Button type="button" variant="ghost" size="sm" onClick={() => void downloadTemplate()}>
          <Download strokeWidth={1.5} />
          {t('requirements.excel.downloadTemplate')}
        </Button>
      </div>
      <p className="text-small text-text-2">{t('requirements.excel.hint')}</p>

      <input
        ref={input}
        id={inputId}
        type="file"
        accept={ACCEPT}
        disabled={busy}
        className="sr-only"
        tabIndex={-1}
        aria-label={t('requirements.excel.choose')}
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        onChange={(event) => {
          void onFile(event.target.files?.[0])
          event.target.value = ''
        }}
      />

      <div
        className={cn(
          'flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-4 py-6 text-center transition-colors',
          dragging ? 'border-primary bg-surface' : error ? 'border-red-500 bg-bg' : 'border-border bg-bg',
          busy ? 'pointer-events-none opacity-60' : '',
        )}
        onDragEnter={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={(event) => {
          event.preventDefault()
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false)
        }}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          void onFile(event.dataTransfer.files?.[0])
        }}
      >
        {pending ? (
          <div className="flex items-center gap-2 text-small text-text-2">
            <Spinner label={t('requirements.excel.reading')} />
            {t('requirements.excel.reading')}
          </div>
        ) : file ? (
          <div className="flex max-w-full items-center gap-2 rounded-md border border-border bg-surface px-3 py-2">
            <FileSpreadsheet className="size-5 shrink-0 text-text-2" strokeWidth={1.5} aria-hidden />
            <span className="min-w-0 truncate font-mono text-caption">{file.name}</span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8"
              aria-label={t('requirements.excel.clear')}
              onClick={onClear}
            >
              <X strokeWidth={1.5} />
            </Button>
          </div>
        ) : (
          <>
            <FileSpreadsheet className="size-8 text-text-2" strokeWidth={1.5} aria-hidden />
            <p className="text-small text-text-2">{t('requirements.excel.drop')}</p>
          </>
        )}
        <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={() => input.current?.click()}>
          <FileUp strokeWidth={1.5} />
          {file ? t('requirements.excel.change') : t('requirements.excel.choose')}
        </Button>
      </div>
      {error ? <FieldMessage id={`${inputId}-loi`} error={error} /> : null}
    </section>
  )
}
