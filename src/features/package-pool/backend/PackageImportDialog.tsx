import { Download, FileUp } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Banner } from '@/components/Banner'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/Dialog'
import { Spinner } from '@/components/ui/Spinner'
import { dataErrorMessage, useFormat, useT, type TFunction } from '@/lib/i18n'
import { backendRowErrorOf, backendRowWarningOf, physicalPackageCount, type ImportConfirmResultApi } from './package-import-api'
import { rowIssueText } from '../PackageImportPreview'
import { PackageImportPackingDetails } from './PackageImportPackingDetails'
import { MAX_IMPORT_FILE_MB, MAX_IMPORT_ROWS } from './package-pool-import'
import {
  useConfirmPackageImportMutation,
  useDownloadImportTemplateMutation,
  usePreviewPackageImportMutation,
} from './usePackagePoolQuery'

import { useRequirementsQuery } from '@/features/requirements/backend/useRequirementsQuery'
import { downloadRequirementExcel } from '@/features/requirements/backend/requirement-writes-api'
import { downloadBlob } from '@/features/trips/download-file'
import { toast } from 'sonner'
import { SelectField } from '@/components/ui/SelectField'
import { useForm, useWatch } from 'react-hook-form'

const IMPORT_FIELDS = [
  'packageCode', 'packageName', 'lengthCm', 'widthCm', 'heightCm', 'weightKg', 'quantity', 'handlingClass', 'destination',
  'packageTypeCode', 'orientation', 'priority', 'uprightOnly', 'packingGroup',
] as const

function isImportField(field: string): field is (typeof IMPORT_FIELDS)[number] {
  return (IMPORT_FIELDS as readonly string[]).includes(field)
}

function formatImportFieldLabel(field: string, t: TFunction): string {
  return isImportField(field) ? t(`sourcing.server.import.fields.${field}`) : field
}

export function PackageImportDialog({
  onClose,
  onDone,
}: {
  onClose: () => void
  onDone: () => void
}) {
  const t = useT()
  const format = useFormat()
  const inputId = useId()
  const input = useRef<HTMLInputElement>(null)

  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [fromRequirement, setFromRequirement] = useState(false)
  const [requirementFileLoading, setRequirementFileLoading] = useState(false)
  const [imported, setImported] = useState<ImportConfirmResultApi | null>(null)
  const requirementForm = useForm<{ deliveryRequirementId: string }>({
    defaultValues: {
      deliveryRequirementId: '',
    },
  })

  const requirementsQuery = useRequirementsQuery()

  const deliveryRequirementId = useWatch({ control: requirementForm.control, name: 'deliveryRequirementId' })

  const availableRequirements = (requirementsQuery.data ?? [])
    .map((row) => row.requirement)
    .filter(
      (requirement) =>
        requirement.status === 'PENDING' &&
        requirement.tripId === undefined,
    )

  const requirementOptions = availableRequirements.map((requirement) => ({
    value: requirement.id,
    label:
      `#${requirement.id} — ${requirement.customerName ?? '—'}` +
      ` — ${requirement.address}` +
      ` (${t('sourcing.server.packageCount', { received: requirement.receivedPackageCount ?? 0, expected: requirement.expectedPackageCount ?? '—' })})`,
  }))
  const preview = usePreviewPackageImportMutation()
  const confirm = useConfirmPackageImportMutation()
  const template = useDownloadImportTemplateMutation()

  const result = preview.data
  const errorCount = result?.errors.length ?? 0
  const warningCount = result?.warnings.length ?? 0
  const packageCount = physicalPackageCount(result?.validRows)
  const blocked = errorCount > 0
  const pending = confirm.isPending

  useEffect(() => {
    if (!deliveryRequirementId) {
      setFromRequirement(false)
      return
    }
    const requirement = availableRequirements.find((row) => row.id === deliveryRequirementId)
    if (!requirement?.hasExcelFile) {
      setFromRequirement(false)
      setSelectedFile(null)
      preview.reset()
      return
    }

    let cancelled = false
    setRequirementFileLoading(true)
    preview.reset()
    confirm.reset()
    setImported(null)
    setFileError(null)
    void downloadRequirementExcel(deliveryRequirementId)
      .then((blob) => {
        if (cancelled) return
        const file = new File([blob], 'yeu-cau-giao.xlsx', {
          type: blob.type || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        })
        setSelectedFile(file)
        setFromRequirement(true)
        preview.mutate(file)
      })
      .catch((error) => {
        if (cancelled) return
        setFromRequirement(false)
        toast.error(dataErrorMessage(error, t))
      })
      .finally(() => {
        if (!cancelled) setRequirementFileLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [deliveryRequirementId])

  function handleFile(file: File | undefined) {
    if (!file) return

    if (input.current) {
      input.current.value = ''
    }

    preview.reset()
    confirm.reset()
    setImported(null)
    setSelectedFile(null)
    setFromRequirement(false)
    setFileError(null)

    if (!/\.(csv|xlsx)$/i.test(file.name)) {
      setFileError(t('sourcing.server.import.xlsxOnly'))
      return
    }

    if (file.size === 0) {
      setFileError(t('sourcing.server.import.emptyFile'))
      return
    }

    if (file.size > MAX_IMPORT_FILE_MB * 1024 * 1024) {
      setFileError(t('sourcing.server.import.tooLarge', { maxMb: MAX_IMPORT_FILE_MB }))
      return
    }

    setSelectedFile(file)
    preview.mutate(file)
  }

  function handleConfirm() {
    if (
      !deliveryRequirementId ||
      !selectedFile ||
      !result ||
      blocked ||
      pending ||
      preview.isPending ||
      requirementsQuery.isPending ||
      requirementsQuery.isError
    ) {
      return
    }

    confirm.mutate(
      {
        file: selectedFile,
        deliveryRequirementId,
      },
      {
        onSuccess: (data) => {
          setImported(data)
        },
      },
    )
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) (imported ? onDone() : onClose())
      }}
    >
      <DialogContent className="w-240">
        <DialogHeader
          icon={FileUp}
          title={t('sourcing.import.title')}
          description={t('sourcing.import.description', {
            maxRows: MAX_IMPORT_ROWS,
            maxMb: MAX_IMPORT_FILE_MB,
          })}
        />

        <div className="flex max-h-[64vh] flex-col gap-3 overflow-y-auto px-7 pt-5 pb-6">
          {imported ? (
            <>
              <Banner tone="info">
                {t('sourcing.import.doneWithCodes', { count: imported.totalImported })}
              </Banner>
              {(imported.packages ?? []).length > 0 ? (
                <div className="overflow-x-auto rounded-md border border-border">
                  <table className="w-full text-left text-small">
                    <thead className="border-b border-border bg-n-50 text-caption font-semibold text-ink-2">
                      <tr>
                        <th className="px-3 py-2">{t('sourcing.import.importedColumns.customer')}</th>
                        <th className="px-3 py-2">{t('sourcing.import.importedColumns.system')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {(imported.packages ?? []).map((pkg) => (
                        <tr key={pkg.id}>
                          <td className="px-3 py-2 font-mono">{pkg.customerPackageCode || '—'}</td>
                          <td className="px-3 py-2 font-mono font-medium">{pkg.packageCode}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </>
          ) : null}
          {imported ? null : (
          <>
          <div className="flex flex-col gap-2">
            {requirementsQuery.isPending ? (
              <div className="flex items-center gap-2">
                <Spinner />
                <span>{t('sourcing.import.loadingRequirements')}</span>
              </div>
            ) : requirementsQuery.isError ? (
              <Banner tone="danger">
                {dataErrorMessage(requirementsQuery.error, t)}
              </Banner>
            ) : availableRequirements.length === 0 ? (
              <Banner tone="info">
                {t('sourcing.import.noRequirements')}
              </Banner>
            ) : (
              <SelectField
                control={requirementForm.control}
                name="deliveryRequirementId"
                label={t('sourcing.import.deliveryRequirement')}
                options={requirementOptions}
                disabled={preview.isPending || confirm.isPending}
              />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={input}
              id={inputId}
              type="file"
              accept=".csv,.xlsx"
              className="sr-only"
              tabIndex={-1}
              aria-label={t('sourcing.import.fileInput')}
              onChange={(event) => handleFile(event.target.files?.[0])}
            />

            <Button
              type="button"
              variant="secondary"
              disabled={pending || preview.isPending}
              onClick={() => input.current?.click()}
            >
              <FileUp strokeWidth={1.5} />
              {selectedFile
                ? t('sourcing.import.change')
                : t('sourcing.import.choose')}
            </Button>

            <Button
              type="button"
              variant="ghost"
              disabled={template.isPending || pending}
              onClick={() => template.mutate()}
            >
              <Download strokeWidth={1.5} />
              {t('sourcing.import.templateXlsx')}
            </Button>
            {deliveryRequirementId && availableRequirements.find((row) => row.id === deliveryRequirementId)?.hasExcelFile ? (
              <Button
                type="button"
                variant="ghost"
                disabled={pending}
                onClick={() => {
                  void downloadRequirementExcel(deliveryRequirementId)
                    .then((blob) => downloadBlob(blob, 'yeu-cau-giao.xlsx'))
                    .catch((error) => toast.error(dataErrorMessage(error, t)))
                }}
              >
                <Download strokeWidth={1.5} />
                {t('sourcing.import.requirementExcel')}
              </Button>
            ) : null}
          </div>

          {selectedFile ? (
            <p className="min-w-0 truncate font-mono text-caption text-ink-2">
              {selectedFile.name}
            </p>
          ) : null}

          {fileError ? (
            <Banner tone="danger">{fileError}</Banner>
          ) : null}

          {template.error ? (
            <Banner tone="danger">
              {dataErrorMessage(template.error, t)}
            </Banner>
          ) : null}

          {requirementFileLoading || (fromRequirement && preview.isPending) ? (
            <p
              role="status"
              className="flex items-center gap-2 text-body text-ink-2"
            >
              <Spinner />
              {t('sourcing.import.fromRequirementLoading')}
            </p>
          ) : preview.isPending ? (
            <p
              role="status"
              className="flex items-center gap-2 text-body text-ink-2"
            >
              <Spinner />
              {t('sourcing.import.reading')}
            </p>
          ) : preview.error ? (
            <Banner tone="danger">
              {dataErrorMessage(preview.error, t)}
            </Banner>
          ) : result ? (
            <>
              {fromRequirement ? <Banner tone="info">{t('sourcing.import.fromRequirement')}</Banner> : null}
              <div className="grid grid-cols-4 gap-3 max-sm:grid-cols-2">
                {[
                  { label: t('sourcing.server.import.totalRows'), value: result.totalRows },
                  { label: t('sourcing.server.import.packages'), value: packageCount },
                  { label: t('sourcing.server.import.errors'), value: errorCount },
                  { label: t('sourcing.server.import.warnings'), value: warningCount },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-md border border-border px-3 py-2"
                  >
                    <p className="text-caption text-ink-3">{item.label}</p>
                    <p className="font-display text-h2 font-bold tabular-nums">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>

              {blocked ? (
                <Banner tone="danger">
                  {t('sourcing.import.blockedExcel', {
                    count: errorCount,
                  })}
                </Banner>
              ) : null}

              {result.errors.map((issue, index) => (
                <Banner
                  key={`error-${issue.rowIndex}-${issue.field}-${index}`}
                  tone="danger"
                >
                  {t('sourcing.import.rowErrorDetail', {
                    row: issue.rowIndex,
                    field: formatImportFieldLabel(issue.field, t),
                    message: rowIssueText(backendRowErrorOf(issue), t, format),
                  })}
                </Banner>
              ))}

              {result.warnings.map((issue, index) => (
                <Banner
                  key={`warning-${issue.rowIndex}-${issue.field}-${index}`}
                  tone="warning"
                >
                  {t('sourcing.import.rowWarningDetail', {
                    row: issue.rowIndex,
                    field: formatImportFieldLabel(issue.field, t),
                    message: rowIssueText(backendRowWarningOf(issue), t, format),
                  })}
                </Banner>
              ))}

              {result.validRows.length > 0 ? (
                <div className="overflow-x-auto rounded-md border border-border">
                  <table className="w-full text-left text-small">
                    <thead className="border-b border-border bg-n-50 text-caption font-semibold text-ink-2">
                      <tr>
                        <th className="px-3 py-2">{t('sourcing.server.import.columns.line')}</th>
                        <th className="px-3 py-2">{t('sourcing.server.import.columns.packageCode')}</th>
                        <th className="px-3 py-2">{t('sourcing.server.import.columns.quantity')}</th>
                        <th className="px-3 py-2">{t('sourcing.server.import.columns.dimensions')}</th>
                        <th className="px-3 py-2">{t('sourcing.server.import.columns.weight')}</th>
                        <th className="px-3 py-2">{t('sourcing.server.import.columns.handlingClass')}</th>
                        <th className="px-3 py-2">{t('sourcing.server.import.columns.destination')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {result.validRows.map((row) => (
                        <tr key={`valid-row-${row.rowIndex}-${row.packageCode}`}>
                          <td className="px-3 py-2 font-mono tabular-nums">{row.rowIndex}</td>
                          <td className="px-3 py-2">
                            <span className="font-mono font-medium">{row.packageCode}</span>
                            <PackageImportPackingDetails row={row} />
                          </td>
                          <td className="px-3 py-2 font-mono tabular-nums">{row.quantity ?? 1}</td>
                          <td className="px-3 py-2 tabular-nums">
                            {format.dimensions(row.lengthCm, row.widthCm, row.heightCm)}
                          </td>
                          <td className="px-3 py-2 tabular-nums">
                            {format.weight(row.weightKg)}
                          </td>
                          <td className="px-3 py-2 font-mono">{row.handlingClass || 'STANDARD'}</td>
                          <td className="px-3 py-2">{row.destination}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}

              <p className="text-body text-ink-2">
                {t('sourcing.import.previewResult', {
                  total: result.totalRows,
                  valid: result.validCount,
                  packages: packageCount,
                })}
              </p>
            </>
          ) : null}

          {confirm.error ? (
            <Banner tone="danger">
              {dataErrorMessage(confirm.error, t)}
            </Banner>
          ) : null}
          </>
          )}
        </div>

        <DialogFooter>
          {imported ? (
            <Button type="button" variant="primary" onClick={onDone}>
              {t('sourcing.import.close')}
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="secondary"
                disabled={pending}
                onClick={onClose}
              >
                {t('sourcing.import.cancel')}
              </Button>

              <Button
                type="button"
                variant="primary"
                loading={pending}
                disabled={
                  !deliveryRequirementId ||
                  requirementsQuery.isPending ||
                  requirementsQuery.isError ||
                  !selectedFile ||
                  !result ||
                  blocked ||
                  preview.isPending ||
                  pending
                }
                onClick={handleConfirm}
              >
                {result && !blocked
                  ? t('sourcing.import.confirmCount', {
                    count: packageCount,
                  })
                  : t('sourcing.import.confirm')}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
