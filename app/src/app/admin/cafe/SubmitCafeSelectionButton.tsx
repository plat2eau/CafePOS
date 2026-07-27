'use client'

import { useFormStatus } from 'react-dom'
import { Button, ButtonSpinner } from '@/components/ui/button'

export default function SubmitCafeSelectionButton() {
  const { pending } = useFormStatus()

  return (
    <Button
      type="submit"
      size="form"
      disabled={pending}
      aria-busy={pending}
      data-loading={pending ? 'true' : undefined}
    >
      {pending ? (
        <>
          <ButtonSpinner />
          Continuing...
        </>
      ) : (
        'Continue'
      )}
    </Button>
  )
}
