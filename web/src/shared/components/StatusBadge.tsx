import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export type BadgeVariant = 'neutral' | 'info' | 'success' | 'warning' | 'danger'

const statusMap: Record<string, BadgeVariant> = {
  pending: 'warning',
  confirmed: 'info',
  'checked-in': 'info',
  'in-treatment': 'info',
  completed: 'success',
  cancelled: 'neutral',
  'no-show': 'danger',
  waiting: 'warning',
  called: 'info',
  serving: 'info',
  skipped: 'neutral',
  active: 'success',
  disabled: 'neutral',
  rejected: 'danger',
}

export function statusVariant(status: string): BadgeVariant {
  return statusMap[status] ?? 'neutral'
}

export interface StatusBadgeProps {
  variant?: BadgeVariant
  status?: string
  children: ReactNode
  className?: string
}

const variantClasses: Record<BadgeVariant, string> = {
  neutral: 'bg-slate-100 text-slate-700',
  info: 'bg-accent/15 text-[color-mix(in_srgb,var(--brand-accent)_75%,black)]',
  success: 'bg-success/15 text-[color-mix(in_srgb,var(--brand-success)_75%,black)]',
  warning: 'bg-warning/15 text-[color-mix(in_srgb,var(--brand-warning)_75%,black)]',
  danger: 'bg-danger/15 text-[color-mix(in_srgb,var(--brand-danger)_75%,black)]',
}

export function StatusBadge({
  variant,
  status,
  children,
  className = '',
}: StatusBadgeProps) {
  const effectiveVariant = status ? statusVariant(status) : (variant ?? 'neutral')

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        variantClasses[effectiveVariant],
        className
      )}
    >
      {children}
    </span>
  )
}
