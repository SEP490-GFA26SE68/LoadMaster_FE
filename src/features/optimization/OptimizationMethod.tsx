import type { ReactNode } from 'react'
import { HowComputed } from '@/components/HowComputed'
import { DEFAULT_MIN_SUPPORT_RATIO } from '@/domain/constraints'
import { RESTRAINT_ASSUMPTIONS } from '@/domain/plan-metrics'
import { useFormat, useT } from '@/lib/i18n'

/** Thứ tự trên màn. Luật chỉ gồm điều bộ tối ưu của máy chủ thật sự kiểm trước khi lưu phương án. */
const RULES = ['inside', 'overlap', 'rotation', 'payload', 'support', 'balance', 'topLoad', 'door', 'unload'] as const
const ASSUMPTIONS = ['shape', 'weight', 'stacking', 'vehicle', 'unloading', 'motion', 'order', 'oneVehicle', 'axle'] as const

/** Cách nói bước 2 và 3 theo hạng thuật toán đang được dùng; hạng lạ hay chưa đọc được thì câu đúng cho mọi hạng. */
const TIER_VOICE: Readonly<Record<string, 'basic' | 'search'>> = { EP_DBLF: 'basic', EP_DBLF_GA: 'search', EP_DBLF_GA_AI: 'search' }

/**
 * "Cách hệ thống tính": ba bước của một lần chạy, luật bắt buộc và giả định, thu gọn tới khi điều phối viên mở. `tier` là hạng đang được
 * dùng (gói hết hạn là `EP_DBLF`), hay hạng máy chủ ghi trên lần chạy. `lead`, `hint`: xem `HowComputed`.
 */
export function OptimizationMethod({ tier, lead, hint, className }: { tier: string | null | undefined; lead?: ReactNode; hint?: ReactNode; className?: string }) {
  const t = useT()
  const format = useFormat()
  const voice = (tier && Object.hasOwn(TIER_VOICE, tier) ? TIER_VOICE[tier] : undefined) ?? 'any'
  const percent = format.integer(DEFAULT_MIN_SUPPORT_RATIO * 100)
  const forces = {
    braking: format.decimal(RESTRAINT_ASSUMPTIONS.brakingG),
    cornering: format.decimal(RESTRAINT_ASSUMPTIONS.corneringG),
    friction: format.decimal(RESTRAINT_ASSUMPTIONS.friction),
  }
  const groups = [
    { key: 'steps', title: t('optimizationMethod.groups.steps'), entries: [
      { key: 'build', label: t('optimizationMethod.steps.build.label'), text: t('optimizationMethod.steps.build.text') },
      { key: 'improve', label: t('optimizationMethod.steps.improve.label'), text: t(`optimizationMethod.steps.improve.${voice}`) },
      { key: 'select', label: t('optimizationMethod.steps.select.label'), text: t(`optimizationMethod.steps.select.${voice}`) },
    ] },
    { key: 'rules', title: t('optimizationMethod.groups.rules'), entries: RULES.map((key) => ({
      key,
      label: t(`optimizationMethod.rules.${key}.label`),
      text: key === 'support' ? t('optimizationMethod.rules.support.text', { percent }) : t(`optimizationMethod.rules.${key}.text`),
    })) },
    { key: 'assumptions', title: t('optimizationMethod.groups.assumptions'), entries: ASSUMPTIONS.map((key) => ({
      key,
      label: t(`optimizationMethod.assumptions.${key}.label`),
      text: key === 'motion' ? t('optimizationMethod.assumptions.motion.text', forces) : t(`optimizationMethod.assumptions.${key}.text`),
    })) },
  ]
  return <HowComputed groups={groups} toggleLabel={t('optimizationMethod.title')} lead={lead} hint={hint} className={className} />
}
