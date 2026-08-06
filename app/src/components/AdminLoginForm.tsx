'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button, ButtonSpinner } from '@/components/ui/button'
import { FlashMessage } from '@/components/ui/flash-message'
import { FormActions } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { signInAdminServiceClient } from '@/lib/backend/http/admin-auth-client'
import { platformBranding } from '@/lib/platform-branding'

type AdminLoginFormProps = {
  initialError?: string
}

function getErrorMessage(error?: string) {
  if (error === 'unauthorized') {
    return 'Please sign in with a staff account to open the admin area.'
  }

  return ''
}

export default function AdminLoginForm({ initialError }: AdminLoginFormProps) {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState(getErrorMessage(initialError))
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isPending, startTransition] = useTransition()
  const isBusy = isSubmitting || isPending

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setIsSubmitting(true)

    const result = await signInAdminServiceClient(email, password)

    if (!result.ok) {
      setMessage(result.message)
      setIsSubmitting(false)
      return
    }

    startTransition(() => {
      router.replace(result.redirectPath)
      router.refresh()
    })
  }

  return (
    <form className="mt-4 flex flex-col gap-4" onSubmit={handleSubmit}>
      <div className="flex flex-col gap-2">
        <Label htmlFor="admin-email">Email</Label>
        <Input
          id="admin-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder={platformBranding.exampleStaffEmail}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="admin-password">Password</Label>
        <Input
          id="admin-password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="Your password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
      </div>

      <FormActions>
        <Button
          type="submit"
          size="form"
          disabled={isBusy}
          aria-busy={isBusy}
          data-loading={isBusy ? 'true' : undefined}
        >
          {isBusy ? (
            <>
              <ButtonSpinner />
              Signing in...
            </>
          ) : (
            'Sign in to admin'
          )}
        </Button>
        <p className="formSupportText">
          Use a staff account that has access to the admin area.
        </p>
      </FormActions>

      {message ? <FlashMessage tone="error">{message}</FlashMessage> : null}
    </form>
  )
}
