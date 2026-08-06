'use client'

import { useFormStatus } from 'react-dom'
import { Button, ButtonSpinner } from '@/components/ui/button'

type SubmitCafeSelectionButtonProps = {
  disabled?: boolean
}

export default function SubmitCafeSelectionButton({
  disabled = false
}: SubmitCafeSelectionButtonProps) {
  const { pending } = useFormStatus()

  return (
    <>
      {pending ? (
        <div className="adminFullScreenLoader" role="status" aria-live="polite" aria-label="Loading cafe">
          <div className="adminFullScreenLoaderPanel">
            <ButtonSpinner className="size-5" />
            <strong>Loading cafe...</strong>
            <span>Loading your workspace</span>
          </div>
        </div>
      ) : null}
      <Button
        type="submit"
        size="form"
        disabled={disabled || pending}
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
    </>
  )
}
