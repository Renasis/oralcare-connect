import type { ReactNode } from 'react'

export interface EmptyProps {
  title: string
  description: string
  action?: ReactNode
  className?: string
}

export function Empty({ title, description, action, className = '' }: EmptyProps) {
  return (
    <div className={`text-center py-20 ${className}`}>
      <svg
        className="mx-auto mb-4 h-12 w-12 text-muted/50"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-1.414 1.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-1.414-1.414A1 1 0 009.586 13H4m16 0H4"
        />
      </svg>
      <h2 className="mb-2 text-base font-semibold text-text">{title}</h2>
      <p className="mb-6 text-sm text-muted">{description}</p>
      {action && <div className="flex justify-center">{action}</div>}
    </div>
  )
}
