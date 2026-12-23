import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Empty } from './Empty'
import { ErrorState } from './ErrorState'
import { Loading } from './Loading'

export interface TableColumn<T> {
  key: string
  header: ReactNode
  render: (row: T) => ReactNode
  className?: string
}

export interface TableProps<T> {
  columns: TableColumn<T>[]
  rows: T[]
  rowKey: (row: T) => string
  loading?: boolean
  error?: string | null
}

export function Table<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  error = null,
}: TableProps<T>) {
  if (loading) {
    return (
      <div className={cn('w-full overflow-x-auto rounded-lg border border-slate-200 bg-surface p-5')}>
        <Loading label="Loading…" />
      </div>
    )
  }

  if (error) {
    return <ErrorState message={error} />
  }

  if (rows.length === 0) {
    return <Empty title="No records found" description="There are no items to show." />
  }

  return (
    <div className={cn('w-full overflow-x-auto rounded-lg border border-slate-200 bg-surface')}>
      <table className="w-full">
        <thead className={cn('bg-slate-50')}>
          <tr>
            {columns.map((col) => (
              <th key={col.key} className={cn('px-4 py-3 text-left text-xs font-semibold text-muted uppercase tracking-wider')}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className={cn('divide-y divide-slate-100')}>
          {rows.map((row) => (
            <tr key={rowKey(row)} className={cn('hover:bg-slate-50')}>
              {columns.map((col) => (
                <td key={col.key} className={cn('px-4 py-3 text-sm text-text', col.className)}>
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
