'use client'

import { useActionState } from 'react'
import type { CafeSettings } from '@cafepos/backend-contract'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SectionCard } from '@/components/ui/section-card'
import { Textarea } from '@/components/ui/textarea'
import { ManagementFormActions } from '@/features/management-ui'
import {
  initialCafeSettingsFormState,
  type CafeSettingsFormState
} from '@/features/cafe-settings/types'
import { hasReceiptUpiId, missingUpiIdMessage } from '@/lib/receipt-print'

type CafeSettingsFormProps = {
  action: (
    previousState: CafeSettingsFormState,
    formData: FormData
  ) => Promise<CafeSettingsFormState>
  settings: CafeSettings
}

type FieldProps = {
  error?: string
  label: string
  name: Extract<keyof CafeSettings, string>
  required?: boolean
  type?: string
  value: number | string | null
}

function FieldError({ message }: { message?: string }) {
  return message ? <p className="text-sm text-destructive">{message}</p> : null
}

function TextField({
  error,
  label,
  name,
  required = false,
  type = 'text',
  value
}: FieldProps) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} type={type} defaultValue={value ?? ''} required={required} />
      <FieldError message={error} />
    </div>
  )
}

function TextAreaField({
  error,
  label,
  name,
  value
}: Omit<FieldProps, 'required' | 'type'>) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={name}>{label}</Label>
      <Textarea id={name} name={name} defaultValue={value ?? ''} />
      <FieldError message={error} />
    </div>
  )
}

function HiddenReceiptPaymentFields({ settings }: { settings: CafeSettings }) {
  return (
    <>
      <input type="hidden" name="upiId" value={settings.upiId ?? ''} />
      <input type="hidden" name="taxPercentage" value={settings.taxPercentage ?? ''} />
      <input
        type="hidden"
        name="taxRegistrationLabel"
        value={settings.taxRegistrationLabel ?? ''}
      />
      <input
        type="hidden"
        name="taxRegistrationNumber"
        value={settings.taxRegistrationNumber ?? ''}
      />
      <input type="hidden" name="receiptHeader" value={settings.receiptHeader ?? ''} />
      <input type="hidden" name="receiptFooter" value={settings.receiptFooter ?? ''} />
    </>
  )
}

function HiddenCafeDetailsFields({ settings }: { settings: CafeSettings }) {
  return (
    <>
      <input type="hidden" name="name" value={settings.name} />
      <input type="hidden" name="displayName" value={settings.displayName ?? ''} />
      <input type="hidden" name="phone" value={settings.phone ?? ''} />
      <input type="hidden" name="timezone" value={settings.timezone} />
      <input type="hidden" name="currencyCode" value={settings.currencyCode} />
      <input type="hidden" name="address" value={settings.address ?? ''} />
    </>
  )
}

export function CafeSettingsForm({ action, settings }: CafeSettingsFormProps) {
  const [state, formAction, isPending] = useActionState(action, initialCafeSettingsFormState)
  const errors = state.fieldErrors ?? {}

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {state.message ? (
        <Alert variant={state.ok ? 'success' : 'destructive'}>{state.message}</Alert>
      ) : null}

      <SectionCard as="section" className="flex flex-col gap-4">
        <div>
          <h2 className="text-xl font-semibold">Cafe details</h2>
          <p>These details identify the active cafe workspace.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="displayName" value={settings.displayName ?? ''} />
          <TextField
            label="Cafe name"
            name="name"
            value={settings.name}
            required
            error={errors.name}
          />
          <TextField label="Phone" name="phone" value={settings.phone} error={errors.phone} />
          <TextField
            label="Timezone"
            name="timezone"
            value={settings.timezone}
            required
            error={errors.timezone}
          />
          <TextField
            label="Currency code"
            name="currencyCode"
            value={settings.currencyCode}
            required
            error={errors.currencyCode}
          />
        </div>
        <TextAreaField
          label="Address"
          name="address"
          value={settings.address}
          error={errors.address}
        />
      </SectionCard>
      <HiddenReceiptPaymentFields settings={settings} />

      <ManagementFormActions isPending={isPending} submitLabel="Save settings" />
    </form>
  )
}

export function CafeReceiptPaymentsForm({ action, settings }: CafeSettingsFormProps) {
  const [state, formAction, isPending] = useActionState(action, initialCafeSettingsFormState)
  const errors = state.fieldErrors ?? {}
  const isUpiMissing = !hasReceiptUpiId({ receiptSettings: settings })

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {state.message ? (
        <Alert variant={state.ok ? 'success' : 'destructive'}>{state.message}</Alert>
      ) : null}
      <HiddenCafeDetailsFields settings={settings} />
      <SectionCard as="section" className="flex flex-col gap-4">
        <div>
          <h2 className="text-xl font-semibold">Receipt and payments</h2>
          <p>These values appear on receipts and payment instructions where supported.</p>
        </div>
        {isUpiMissing ? (
          <Alert variant="warning">
            <AlertTitle>{missingUpiIdMessage}</AlertTitle>
            <AlertDescription>
              Receipt printing will still work, but the payment QR code will not be generated.
            </AlertDescription>
          </Alert>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="UPI ID" name="upiId" value={settings.upiId} error={errors.upiId} />
          <TextField
            label="Tax label"
            name="taxRegistrationLabel"
            value={settings.taxRegistrationLabel}
            error={errors.taxRegistrationLabel}
          />
          <TextField
            label="Tax percentage (%)"
            name="taxPercentage"
            type="number"
            value={settings.taxPercentage}
            error={errors.taxPercentage}
          />
          <TextField
            label="Tax number"
            name="taxRegistrationNumber"
            value={settings.taxRegistrationNumber}
            error={errors.taxRegistrationNumber}
          />
        </div>
        <TextAreaField
          label="Receipt header"
          name="receiptHeader"
          value={settings.receiptHeader}
          error={errors.receiptHeader}
        />
        <TextAreaField
          label="Receipt footer"
          name="receiptFooter"
          value={settings.receiptFooter}
          error={errors.receiptFooter}
        />
      </SectionCard>
      <ManagementFormActions isPending={isPending} submitLabel="Save receipt settings" />
    </form>
  )
}
