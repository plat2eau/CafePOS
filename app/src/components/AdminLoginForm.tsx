'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button, ButtonSpinner } from '@/components/ui/button'
import { FlashMessage } from '@/components/ui/flash-message'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  signInAdminClient,
  signOutAdminClient
} from '@/lib/backend/supabase/admin-auth-client'
import { apiFetch } from '@/lib/api-client'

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

    const signInResult = await signInAdminClient(email, password)

    if (!signInResult.ok) {
      setMessage(signInResult.message)
      setIsSubmitting(false)
      return
    }

    const result = await apiFetch<{ ok: boolean }>(
      '/api/admin/session',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          accessToken: signInResult.accessToken,
          refreshToken: signInResult.refreshToken
        })
      },
      'This account is not allowed into the admin area.'
    )

    if (!result.ok) {
      await signOutAdminClient()
      setMessage(result.message)
      setIsSubmitting(false)
      return
    }

    startTransition(() => {
      router.replace('/admin/sessions')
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
          placeholder="staff@cafepos.com"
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

      <div className="formActions">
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
          Use a Supabase Auth user that also has a matching row in `staff_profiles`.
        </p>
      </div>

      {message ? <FlashMessage tone="error">{message}</FlashMessage> : null}
    </form>
  )
}
