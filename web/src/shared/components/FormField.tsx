import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface FormFieldProps {
  label: string
  htmlFor?: string
  required?: boolean
  hint?: string
  error?: string
  children: ReactNode
}

export function FormField({
  label,
  htmlFor,
  required = false,
  hint,
  error,
  children,
}: FormFieldProps) {
  return (
    <div className={cn('mb-4 text-left')}>
      <label
        htmlFor={htmlFor}
        className={cn('block mb-1.5 text-sm font-medium text-text')}
      >
        {label}
        {required && <span className={cn('ml-1 text-danger')}> *</span>}
      </label>
      {children}
      {error ? (
        <p
          className={cn('mt-1.5 text-sm text-danger')}
          id={htmlFor ? `${htmlFor}-error` : undefined}
        >
          {error}
        </p>
      ) : hint ? (
        <p
          className={cn('mt-1.5 text-sm text-muted')}
          id={htmlFor ? `${htmlFor}-hint` : undefined}
        >
          {hint}
        </p>
      ) : null}
    </div>
  )
}
