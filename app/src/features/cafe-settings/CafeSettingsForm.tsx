'use client'

import { useActionState, useEffect, useState } from 'react'
import type { CafeColorScheme, CafeSettings } from '@cafepos/backend-contract'
import { Pencil, Save } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { CafeColorSchemeProvider } from '@/components/CafeColorSchemeProvider'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SectionCard } from '@/components/ui/section-card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { CafeLogoField } from '@/features/cafe-settings/CafeLogoField'
import { SettingsDetailGrid } from '@/features/cafe-settings/SettingsDetailGrid'
import { cafeColorSchemes, getCafeColorSchemeLabel } from '@/lib/cafe-color-schemes'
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

type Option = {
  label: string
  value: string
}

const timezoneOptions: Option[] = [
  { label: 'Asia/Kolkata', value: 'Asia/Kolkata' },
  { label: 'UTC', value: 'UTC' },
  { label: 'America/New_York', value: 'America/New_York' },
  { label: 'Europe/London', value: 'Europe/London' },
  { label: 'Asia/Singapore', value: 'Asia/Singapore' }
]

const currencyOptions: Option[] = [
  { label: 'INR', value: 'INR' },
  { label: 'USD', value: 'USD' },
  { label: 'EUR', value: 'EUR' },
  { label: 'GBP', value: 'GBP' },
  { label: 'SGD', value: 'SGD' }
]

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

function SelectField({
  error,
  label,
  name,
  options,
  value
}: Omit<FieldProps, 'required' | 'type'> & { options: Option[] }) {
  const selectOptions = options.some((option) => option.value === value)
    ? options
    : [{ label: String(value), value: String(value) }, ...options]

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={name}>{label}</Label>
      <Select name={name} defaultValue={String(value)}>
        <SelectTrigger id={name}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {selectOptions.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FieldError message={error} />
    </div>
  )
}

function ColorSchemeSelectField({
  error,
  label,
  name,
  mode,
  onChange,
  value
}: {
  error?: string
  label: string
  mode: 'dark' | 'light'
  name: 'darkColorScheme' | 'lightColorScheme'
  onChange: (value: CafeColorScheme) => void
  value: string
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={name}>{label}</Label>
      <Select
        name={name}
        value={value}
        onValueChange={(nextValue) => onChange(nextValue as CafeColorScheme)}
      >
        <SelectTrigger id={name}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {cafeColorSchemes.map((scheme) => {
            const tokens = scheme[mode]

            return (
              <SelectItem key={scheme.id} value={scheme.id}>
                <span className="inline-flex min-w-0 items-center gap-2">
                  <span
                    className="size-3 shrink-0 rounded-full border border-border"
                    style={{ backgroundColor: tokens.accent }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{scheme.label}</span>
                </span>
              </SelectItem>
            )
          })}
        </SelectContent>
      </Select>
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
        name="serviceChargePercentage"
        value={settings.serviceChargePercentage ?? ''}
      />
      <input type="hidden" name="lightColorScheme" value={settings.lightColorScheme} />
      <input type="hidden" name="darkColorScheme" value={settings.darkColorScheme} />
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
      <input type="hidden" name="logoUrl" value={settings.logoUrl ?? ''} />
      <input type="hidden" name="logoLightUrl" value={settings.logoLightUrl ?? ''} />
      <input type="hidden" name="logoDarkUrl" value={settings.logoDarkUrl ?? ''} />
      <input type="hidden" name="lightColorScheme" value={settings.lightColorScheme} />
      <input type="hidden" name="darkColorScheme" value={settings.darkColorScheme} />
      <input type="hidden" name="timezone" value={settings.timezone} />
      <input type="hidden" name="currencyCode" value={settings.currencyCode} />
      <input type="hidden" name="address" value={settings.address ?? ''} />
    </>
  )
}

function EditableSectionHeader({
  onCancel,
  description,
  isEditing,
  isPending,
  onEdit,
  title
}: {
  description: string
  isEditing: boolean
  isPending: boolean
  onCancel: () => void
  onEdit: () => void
  title: string
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-xl font-semibold">{title}</h2>
        <p>{description}</p>
      </div>
      {isEditing ? (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={(event) => {
              event.preventDefault()
              onCancel()
            }}
          >
            Cancel
          </Button>
          <Button type="submit" data-loading={isPending ? 'true' : undefined} disabled={isPending}>
            <Save className="size-4" aria-hidden="true" />
            {isPending ? 'Saving...' : 'Save changes'}
          </Button>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          onClick={(event) => {
            event.preventDefault()
            onEdit()
          }}
        >
          <Pencil className="size-4" aria-hidden="true" />
          Edit
        </Button>
      )}
    </div>
  )
}

export function CafeSettingsForm({ action, settings }: CafeSettingsFormProps) {
  const [state, formAction, isPending] = useActionState(action, initialCafeSettingsFormState)
  const [isEditing, setIsEditing] = useState(false)
  const [logos, setLogos] = useState({
    logoUrl: settings.logoUrl,
    logoLightUrl: settings.logoLightUrl,
    logoDarkUrl: settings.logoDarkUrl
  })
  const [lightColorScheme, setLightColorScheme] = useState(settings.lightColorScheme)
  const [darkColorScheme, setDarkColorScheme] = useState(settings.darkColorScheme)
  const errors = state.fieldErrors ?? {}

  function resetCafeDetailsDraft() {
    setLogos({
      logoUrl: settings.logoUrl,
      logoLightUrl: settings.logoLightUrl,
      logoDarkUrl: settings.logoDarkUrl
    })
    setLightColorScheme(settings.lightColorScheme)
    setDarkColorScheme(settings.darkColorScheme)
  }

  useEffect(() => {
    if (state.ok) {
      setIsEditing(false)
    }
  }, [state])

  useEffect(() => {
    setLogos({
      logoUrl: settings.logoUrl,
      logoLightUrl: settings.logoLightUrl,
      logoDarkUrl: settings.logoDarkUrl
    })
  }, [settings.logoUrl, settings.logoLightUrl, settings.logoDarkUrl])

  useEffect(() => {
    setLightColorScheme(settings.lightColorScheme)
    setDarkColorScheme(settings.darkColorScheme)
  }, [settings.lightColorScheme, settings.darkColorScheme])

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {isEditing ? (
        <CafeColorSchemeProvider
          lightColorScheme={lightColorScheme}
          darkColorScheme={darkColorScheme}
        />
      ) : null}
      {state.message ? (
        <Alert variant={state.ok ? 'success' : 'destructive'}>{state.message}</Alert>
      ) : null}

      <SectionCard as="section" className="flex flex-col gap-4">
        <EditableSectionHeader
          title="Cafe details"
          description="These details identify the active cafe workspace."
          isEditing={isEditing}
          isPending={isPending}
          onCancel={() => {
            resetCafeDetailsDraft()
            setIsEditing(false)
          }}
          onEdit={() => setIsEditing(true)}
        />
        <CafeLogoField
          cafeId={settings.cafeId}
          cafeName={settings.name}
          isEditing={isEditing}
          logoUrl={logos.logoUrl}
          logoLightUrl={logos.logoLightUrl}
          logoDarkUrl={logos.logoDarkUrl}
          onChange={setLogos}
        />
        {isEditing ? (
          <>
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
              <SelectField
                label="Timezone"
                name="timezone"
                value={settings.timezone}
                options={timezoneOptions}
                error={errors.timezone}
              />
              <SelectField
                label="Currency code"
                name="currencyCode"
                value={settings.currencyCode}
                options={currencyOptions}
                error={errors.currencyCode}
              />
              <ColorSchemeSelectField
                label="Light mode color scheme"
                name="lightColorScheme"
                mode="light"
                value={lightColorScheme}
                onChange={setLightColorScheme}
                error={errors.lightColorScheme}
              />
              <ColorSchemeSelectField
                label="Dark mode color scheme"
                name="darkColorScheme"
                mode="dark"
                value={darkColorScheme}
                onChange={setDarkColorScheme}
                error={errors.darkColorScheme}
              />
            </div>
            <TextAreaField
              label="Address"
              name="address"
              value={settings.address}
              error={errors.address}
            />
            <HiddenReceiptPaymentFields settings={settings} />
          </>
        ) : (
          <SettingsDetailGrid
            className="border-t border-border pt-4"
            items={[
              { label: 'Cafe name', value: settings.name },
              { label: 'Phone', value: settings.phone },
              { label: 'Timezone', value: settings.timezone },
              { label: 'Currency code', value: settings.currencyCode },
              {
                label: 'Light mode color scheme',
                value: getCafeColorSchemeLabel(settings.lightColorScheme)
              },
              {
                label: 'Dark mode color scheme',
                value: getCafeColorSchemeLabel(settings.darkColorScheme)
              },
              { label: 'Address', span: 'full', value: settings.address }
            ]}
          />
        )}
      </SectionCard>
    </form>
  )
}

export function CafeReceiptPaymentsForm({ action, settings }: CafeSettingsFormProps) {
  const [state, formAction, isPending] = useActionState(action, initialCafeSettingsFormState)
  const [isEditing, setIsEditing] = useState(false)
  const errors = state.fieldErrors ?? {}
  const isUpiMissing = !hasReceiptUpiId({ receiptSettings: settings })
  const isTaxMissing = !settings.taxPercentage

  useEffect(() => {
    if (state.ok) {
      setIsEditing(false)
    }
  }, [state])

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {state.message ? (
        <Alert variant={state.ok ? 'success' : 'destructive'}>{state.message}</Alert>
      ) : null}
      <SectionCard as="section" className="flex flex-col gap-4">
        <EditableSectionHeader
          title="Receipt and payments"
          description="These values appear on receipts and payment instructions where supported."
          isEditing={isEditing}
          isPending={isPending}
          onCancel={() => setIsEditing(false)}
          onEdit={() => setIsEditing(true)}
        />
        {isUpiMissing ? (
          <Alert variant="warning">
            <AlertTitle>{missingUpiIdMessage}</AlertTitle>
            <AlertDescription>
              Receipt printing will still work, but the payment QR code will not be generated.
            </AlertDescription>
          </Alert>
        ) : null}
        {isTaxMissing ? (
          <Alert variant="warning">
            <AlertTitle>Tax details are not entered.</AlertTitle>
            <AlertDescription>
              Customers can still pay, but tax will not be added to the final amount.
            </AlertDescription>
          </Alert>
        ) : null}
        {isEditing ? (
          <>
            <HiddenCafeDetailsFields settings={settings} />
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
                label="Service charge (%)"
                name="serviceChargePercentage"
                type="number"
                value={settings.serviceChargePercentage}
                error={errors.serviceChargePercentage}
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
          </>
        ) : (
          <SettingsDetailGrid
            className="border-t border-border pt-4"
            items={[
              { label: 'UPI ID', value: settings.upiId },
              { label: 'Tax label', value: settings.taxRegistrationLabel },
              { label: 'Tax percentage (%)', value: settings.taxPercentage },
              { label: 'Service charge (%)', value: settings.serviceChargePercentage },
              { label: 'Tax number', value: settings.taxRegistrationNumber },
              { label: 'Receipt header', span: 'full', value: settings.receiptHeader },
              { label: 'Receipt footer', span: 'full', value: settings.receiptFooter }
            ]}
          />
        )}
      </SectionCard>
    </form>
  )
}
