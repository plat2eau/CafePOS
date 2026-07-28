import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ManagementEmptyState } from '@/features/management-ui/ManagementEmptyState'
import { ManagementPageHeader } from '@/features/management-ui/ManagementPageHeader'
import { ManagementTable, type ManagementTableColumn } from '@/features/management-ui/ManagementTable'
import { ManagementToolbar } from '@/features/management-ui/ManagementToolbar'

type ExampleRecord = {
  id: string
  name: string
  status: 'active' | 'inactive'
  updatedAt: string
}

const exampleRows: ExampleRecord[] = [
  {
    id: 'example-1',
    name: 'Morning menu',
    status: 'active',
    updatedAt: 'Today'
  }
]

const columns: Array<ManagementTableColumn<ExampleRecord>> = [
  {
    key: 'name',
    header: 'Name',
    render: (row) => <strong>{row.name}</strong>
  },
  {
    key: 'status',
    header: 'Status',
    render: (row) => <Badge variant={row.status === 'active' ? 'success' : 'muted'}>{row.status}</Badge>
  },
  {
    key: 'updatedAt',
    header: 'Updated',
    render: (row) => row.updatedAt
  }
]

export function ManagementPatternExample() {
  return (
    <section className="hero heroShell">
      <ManagementPageHeader
        eyebrow="Management pattern"
        title="Example records"
        description="A small reference composition for owner/admin list screens."
        actions={<Button type="button">Add record</Button>}
      />
      <ManagementToolbar searchPlaceholder="Search example records" />
      <ManagementTable
        rows={exampleRows}
        columns={columns}
        getRowKey={(row) => row.id}
        emptyState={
          <ManagementEmptyState
            title="No example records"
            description="Create a record to see it listed here."
          />
        }
      />
    </section>
  )
}
