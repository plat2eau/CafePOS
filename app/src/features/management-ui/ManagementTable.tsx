import type { ReactNode } from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { cn } from '@/lib/utils'

export type ManagementTableColumn<Row> = {
  key: string
  header: string
  className?: string
  render: (row: Row) => ReactNode
}

type ManagementTableProps<Row> = {
  columns: Array<ManagementTableColumn<Row>>
  getRowKey: (row: Row) => string
  rows: Row[]
  emptyState: ReactNode
  rowClassName?: (row: Row) => string | undefined
}

export function ManagementTable<Row>({
  columns,
  emptyState,
  getRowKey,
  rowClassName,
  rows
}: ManagementTableProps<Row>) {
  if (rows.length === 0) {
    return <>{emptyState}</>
  }

  return (
    <div className="rounded-lg border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((column) => (
              <TableHead key={column.key} className={column.className}>
                {column.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={getRowKey(row)} className={cn(rowClassName?.(row))}>
              {columns.map((column) => (
                <TableCell key={column.key} className={column.className}>
                  {column.render(row)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
