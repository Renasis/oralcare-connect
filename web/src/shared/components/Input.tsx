import { forwardRef, type InputHTMLAttributes } from 'react'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ invalid = false, className = '', ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={`
          flex h-10 w-full rounded-lg border bg-surface px-3 text-sm text-text
          placeholder:text-muted/60 transition-colors duration-150
          focus:outline-none focus-visible:ring-2
          focus-visible:ring-accent focus-visible:ring-offset-2
          ${invalid ? 'border-danger' : 'border-slate-300 focus:border-accent'}
          ${className}
        `}
        {...props}
      />
    )
  },
)

Input.displayName = 'Input'
