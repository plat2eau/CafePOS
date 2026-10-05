import { FormField, FormLabel } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import type { useAdminOrderComposer } from './useAdminOrderComposer'
import type { OrderType } from './types'

type AdminOrderTargetFieldsProps = {
  orderType: OrderType
  composer: Pick<
    ReturnType<typeof useAdminOrderComposer>,
    | 'tables'
    | 'sessions'
    | 'outChecks'
    | 'selectedOutCheckId'
    | 'selectedOutCheck'
    | 'selectedTableId'
    | 'customerName'
    | 'customerPhone'
  >
  actions: {
    onOrderTypeChange: (value: OrderType) => void
    onSelectedOutCheckChange: (value: string | null) => void
    onSelectedTableChange: (value: string) => void
    onCustomerNameChange: (value: string) => void
    onCustomerPhoneChange: (value: string) => void
  }
}

const NEW_OUT_CHECK_VALUE = '__new_out_check__'
const NO_TABLE_VALUE = '__no_table__'

export function AdminOrderTargetFields({
  orderType,
  composer,
  actions
}: AdminOrderTargetFieldsProps) {
  const {
    tables,
    sessions,
    outChecks,
    selectedOutCheckId,
    selectedOutCheck,
    selectedTableId,
    customerName,
    customerPhone
  } = composer
  const {
    onOrderTypeChange,
    onSelectedOutCheckChange,
    onSelectedTableChange,
    onCustomerNameChange,
    onCustomerPhoneChange
  } = actions

  function handleOrderTypeChange(value: string) {
    if (value === 'table') {
      onSelectedOutCheckChange(null)
      onOrderTypeChange('table')
      return
    }

    onOrderTypeChange('out')
  }

  return (
    <>
      <FormField>
        <FormLabel>Order type</FormLabel>
        <RadioGroup
          className="requestTypeRow"
          value={orderType}
          onValueChange={handleOrderTypeChange}
        >
          <label className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2.5 rounded-[14px] border border-border bg-[var(--card-bg-strong)] px-3 py-2.5">
            <RadioGroupItem
              value="table"
              disabled={tables.length === 0 || selectedOutCheckId !== null}
            />
            <span>Table order</span>
          </label>
          <label className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2.5 rounded-[14px] border border-border bg-[var(--card-bg-strong)] px-3 py-2.5">
            <RadioGroupItem value="out" />
            <span>Out check</span>
          </label>
        </RadioGroup>
      </FormField>

      {orderType === 'table' ? (
        <FormField>
          <FormLabel htmlFor="admin-order-table">Table</FormLabel>
          <Select
            value={selectedTableId || NO_TABLE_VALUE}
            onValueChange={(value) => {
              if (value !== NO_TABLE_VALUE) {
                onSelectedTableChange(value)
              }
            }}
          >
            <SelectTrigger id="admin-order-table">
              <SelectValue placeholder="Choose table" />
            </SelectTrigger>
            <SelectContent>
              {tables.length === 0 ? (
                <SelectItem value={NO_TABLE_VALUE} disabled>
                  No tables available
                </SelectItem>
              ) : null}
              {tables.map((table) => {
                const session = sessions.find((entry) => entry.table_id === table.id)

                return (
                  <SelectItem key={table.id} value={table.id}>
                    {session
                      ? `${table.label} - ${session.guest_name}`
                      : `${table.label} - No active session`}
                  </SelectItem>
                )
              })}
            </SelectContent>
          </Select>
        </FormField>
      ) : (
        <>
          <FormField>
            <FormLabel htmlFor="admin-order-out-check">Out check</FormLabel>
            <Select
              value={selectedOutCheckId ?? NEW_OUT_CHECK_VALUE}
              onValueChange={(value) =>
                onSelectedOutCheckChange(value === NEW_OUT_CHECK_VALUE ? null : value)
              }
            >
              <SelectTrigger id="admin-order-out-check">
                <SelectValue placeholder="New out check" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NEW_OUT_CHECK_VALUE}>New out check</SelectItem>
                {outChecks.map((outCheck) => (
                  <SelectItem key={outCheck.id} value={outCheck.id}>
                    {outCheck.customer_name}
                    {outCheck.customer_phone ? ` - ${outCheck.customer_phone}` : ''}
                    {` - ${outCheck.orders.length} order${outCheck.orders.length === 1 ? '' : 's'}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="finePrint">
              {selectedOutCheck
                ? 'This order will be added to the selected open out check.'
                : 'A new out check will be created with this first order.'}
            </p>
          </FormField>
        </>
      )}
      {(orderType === 'out' || (selectedTableId && !sessions.some((session) => session.table_id === selectedTableId))) ? (
        <>
          <FormField>
            <FormLabel htmlFor="admin-order-customer-name">Name</FormLabel>
            <Input
              id="admin-order-customer-name"
              name="admin-order-customer-name"
              type="text"
              value={customerName}
              onChange={(event) => onCustomerNameChange(event.target.value)}
              disabled={orderType === 'out' && selectedOutCheckId !== null}
              required={orderType === 'out'}
              placeholder={orderType === 'table' ? 'Optional' : undefined}
            />
          </FormField>
          <FormField>
            <FormLabel htmlFor="admin-order-customer-phone">Phone number</FormLabel>
            <Input
              id="admin-order-customer-phone"
              name="admin-order-customer-phone"
              type="tel"
              inputMode="tel"
              placeholder="Optional"
              value={customerPhone}
              onChange={(event) => onCustomerPhoneChange(event.target.value)}
              disabled={orderType === 'out' && selectedOutCheckId !== null}
            />
          </FormField>
        </>
      ) : null}
    </>
  )
}
