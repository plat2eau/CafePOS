'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { SectionCard } from '@/components/ui/section-card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import type { AdminTabsData } from '@/lib/admin-data'
import { toPrice } from './helpers'

type TabsListViewProps = {
  data?: AdminTabsData
  totalDue: number
  onOpenCreate: () => void
}

export function TabsListView({ data, totalDue, onOpenCreate }: TabsListViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(data?.tabs[0]?.id ?? null)
  const selectedTab = data?.tabs.find((tab) => tab.id === selectedId) ?? null

  return (
    <>
      <div className="adminConsoleHeader">
        <div className="heroHeader compact">
          <p className="eyebrow">Daily Operations</p>
          <h1>Customer tabs</h1>
          <p className="lead">Track customer dues transferred from table sessions and out-checks.</p>
        </div>
      </div>

      <div className="compactGrid">
        <SectionCard>
          <p className="eyebrow">Open tabs</p>
          <h2>{data?.tabs.length ?? 0}</h2>
        </SectionCard>
        <SectionCard>
          <p className="eyebrow">Total due</p>
          <h2>{toPrice(totalDue)}</h2>
        </SectionCard>
      </div>

      <SectionCard>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Button type="button" onClick={onOpenCreate}>
            New tab
          </Button>
          <span className="ml-auto text-sm text-muted-foreground">
            {selectedTab ? `Selected: ${selectedTab.name}` : 'Select a tab'}
          </span>
        </div>
        {data?.tabs.length === 0 ? (
          <p className="finePrint">No tab accounts yet.</p>
        ) : (
          <div className="rounded-lg border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10" />
                  <TableHead>Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Orders</TableHead>
                  <TableHead>Due</TableHead>
                  <TableHead>Last payment</TableHead>
                  <TableHead>State</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.tabs.map((tab) => (
                  <TableRow key={tab.id} data-state={selectedId === tab.id ? 'selected' : undefined}>
                    <TableCell>
                      <input
                        type="radio"
                        name="selectedTab"
                        checked={selectedId === tab.id}
                        aria-label={`Select ${tab.name}`}
                        onChange={() => setSelectedId(tab.id)}
                      />
                    </TableCell>
                    <TableCell>
                      <Link
                        className="font-semibold text-primary underline decoration-transparent underline-offset-4 transition-colors hover:decoration-current focus-visible:decoration-current"
                        href={`/admin/tabs/${tab.id}`}
                      >
                        {tab.name}
                      </Link>
                    </TableCell>
                    <TableCell>{tab.phone}</TableCell>
                    <TableCell>{tab.total_orders}</TableCell>
                    <TableCell className="font-semibold">{toPrice(tab.due_cents)}</TableCell>
                    <TableCell>{tab.last_payment_cents === null ? 'None' : toPrice(tab.last_payment_cents)}</TableCell>
                    <TableCell>{tab.is_active ? 'Active' : 'Inactive'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </SectionCard>
    </>
  )
}
