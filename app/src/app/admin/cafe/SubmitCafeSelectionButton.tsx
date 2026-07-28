'use client'

import { useFormStatus } from 'react-dom'
import { Button, ButtonSpinner } from '@/components/ui/button'

export default function SubmitCafeSelectionButton() {
  const { pending } = useFormStatus()

  return (
    <>
      {pending ? (
        <div className="adminFullScreenLoader" role="status" aria-live="polite" aria-label="Switching cafe">
          <div className="adminFullScreenLoaderPanel">
            <ButtonSpinner className="size-5" />
            <strong>Switching cafe...</strong>
            <span>Loading your workspace</span>
          </div>
        </div>
      ) : null}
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
    </>
  )
}
