'use client'

import { useActionState, useState } from 'react'
import { CircleHelp, X } from 'lucide-react'
import type { ServiceRequestActionState } from '@/features/table-actions/actions'
import FormActionButton from '@/components/FormActionButton'
import { Button } from '@/components/ui/button'
import { FlashMessage } from '@/components/ui/flash-message'
import { FormField, FormFooter, FormLabel } from '@/components/ui/form'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Textarea } from '@/components/ui/textarea'

type GuestServiceRequestPanelProps = {
  action: (
    state: ServiceRequestActionState,
    formData: FormData
  ) => Promise<ServiceRequestActionState>
  previewMode?: boolean
}

const initialState: ServiceRequestActionState = {
  status: 'idle'
}

export default function GuestServiceRequestPanel({
  action,
  previewMode = false
}: GuestServiceRequestPanelProps) {
  const [state, formAction] = useActionState(action, initialState)
  const [isOpen, setIsOpen] = useState(false)
  const [requestType, setRequestType] = useState<'payment' | 'assistance'>('payment')

  if (previewMode) {
    return null
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="icon"
          className="guestServiceWidgetTrigger rounded-full shadow-[0_14px_30px_rgb(var(--shadow-rgb)/0.22)]"
          aria-label="Call server"
        >
          <CircleHelp aria-hidden="true" className="size-5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        side="top"
        sideOffset={12}
        className="w-[min(340px,calc(100vw-24px))] rounded-2xl bg-[var(--panel-strong)] p-3"
      >
        <form action={formAction} className="sessionForm gap-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="eyebrow">Need help?</p>
              <h2 className="m-0 text-lg leading-6">Call server</h2>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="guestServicePopoverClose size-8 shrink-0 rounded-full"
              aria-label="Close call server"
              onClick={() => setIsOpen(false)}
            >
              <X aria-hidden="true" className="size-4" />
            </Button>
          </div>
          <div
            className={`requestTypeToggle ${requestType === 'assistance' ? 'isAssistance' : 'isPayment'}`}
            role="radiogroup"
            aria-label="Service request type"
          >
            <span aria-hidden="true" className="requestTypeToggleThumb" />
            <button
              className={requestType === 'payment' ? 'isActive' : ''}
              type="button"
              role="radio"
              aria-checked={requestType === 'payment'}
              onClick={() => setRequestType('payment')}
            >
              Payment
            </button>
            <button
              className={requestType === 'assistance' ? 'isActive' : ''}
              type="button"
              role="radio"
              aria-checked={requestType === 'assistance'}
              onClick={() => setRequestType('assistance')}
            >
              Need help
            </button>
          </div>

          <input type="hidden" name="requestType" value={requestType} />

          <FormField>
            <FormLabel htmlFor="service-request-note">Note for the staff</FormLabel>
            <Textarea
              id="service-request-note"
              name="note"
              rows={3}
              placeholder={
                requestType === 'payment'
                  ? 'Card machine please, split bill, pay at counter...'
                : 'Need water, need extra cutlery, table help...'
              }
            />
          </FormField>

          <FormFooter>
            <FormActionButton
              label={requestType === 'payment' ? 'Request payment' : 'Request assistance'}
              loadingLabel="Calling the staff..."
            />
          </FormFooter>

          {state.status !== 'idle' ? (
            <FlashMessage tone={state.status === 'success' ? 'success' : 'error'}>
              {state.message}
            </FlashMessage>
          ) : null}
        </form>
      </PopoverContent>
    </Popover>
  )
}
