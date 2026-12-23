import { forwardRef, type SelectHTMLAttributes, type ChangeEvent } from 'react'
import * as SelectPrimitive from '@radix-ui/react-select'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

export type SelectOption = {
  value: string
  label: string
  disabled?: boolean
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  options: SelectOption[]
  invalid?: boolean
}

const SelectRoot = SelectPrimitive.Root
const SelectTrigger = SelectPrimitive.Trigger
const SelectValue = SelectPrimitive.Value
const SelectContent = SelectPrimitive.Content
const SelectItem = SelectPrimitive.Item

export const Select = forwardRef<HTMLDivElement, SelectProps>(
  (
    {
      options,
      invalid = false,
      className = '',
      defaultValue,
      value: valueProp,
      onChange,
      id,
    },
    _ref,
  ) => {
    const handleValueChange = (val: string | null) => {
      if (onChange) {
        const event = {
          target: { value: val ?? '' },
          currentTarget: null as HTMLSelectElement | null,
        } as ChangeEvent<HTMLSelectElement>
        onChange(event)
      }
    }

    return (
      <SelectRoot
        defaultValue={defaultValue as string | undefined}
        value={valueProp as string | undefined}
        onValueChange={handleValueChange}
      >
        <SelectTrigger
          id={id}
          className={cn(
            'flex h-10 w-full items-center justify-between rounded-lg border bg-surface px-3 py-2 text-sm text-text placeholder:text-muted/60',
            'transition-colors duration-150 focus:outline-none focus-visible:ring-2',
            'focus-visible:ring-accent focus-visible:ring-offset-2',
            invalid ? 'border-danger' : 'border-slate-300 focus:border-accent',
            className
          )}
        >
          <SelectValue placeholder="" />
          <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
        </SelectTrigger>
        <SelectContent
          className={cn(
            'bg-surface border border-slate-200 rounded-lg py-2 text-sm text-text shadow-md',
            'focus:outline-none'
          )}
        >
          {options.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value}
              disabled={option.disabled}
              className={cn(
                'flex items-center rounded-sm px-2 py-1.5 text-sm outline-none',
                'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
                option.disabled ? 'text-muted' : ''
              )}
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </SelectRoot>
    )
  },
)

Select.displayName = 'Select'
