import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/utils'

export interface DialogProps {
  open: boolean
  onClose: () => void
  title?: ReactNode
  children: ReactNode
  footer?: ReactNode
}

export function Dialog({ open, onClose, title, children, footer }: DialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', handleKeyDown)
    dialogRef.current?.focus()

    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div className={cn('fixed inset-0 z-50 flex items-center justify-center p-4')}>
      <div
        className={cn('absolute inset-0 bg-black/40')}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        className={cn(
          'relative z-10 w-full max-w-md rounded-xl bg-surface shadow-xl',
          'focus:outline-none'
        )}
      >
        {title && (
          <div className={cn('border-b border-slate-200 px-5 py-4')}>
            <h2 className={cn('text-base font-semibold text-text')}>{title}</h2>
          </div>
        )}
        <div className={cn('px-5 py-4 text-sm text-muted')}>{children}</div>
        {footer && (
          <div className={cn('flex justify-end gap-2 border-t border-slate-200 px-5 py-4')}>
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
