'use client'

import { useActionState, useEffect, useState } from 'react'
import type { AdminAuthContext } from '@/lib/admin-auth'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SectionCard } from '@/components/ui/section-card'
import { ImagePickerDialog } from '@/features/cafe-settings/ImagePickerDialog'
import { SettingsDetailGrid } from '@/features/cafe-settings/SettingsDetailGrid'
import { Pencil, Save } from 'lucide-react'

export type AdminProfileFormState = {
  fieldErrors?: Record<string, string>
  message: string | null
  ok: boolean
}

const initialState: AdminProfileFormState = {
  fieldErrors: {},
  message: null,
  ok: false
}

type AdminProfileSettingsFormProps = {
  action: (
    previousState: AdminProfileFormState,
    formData: FormData
  ) => Promise<AdminProfileFormState>
  auth: AdminAuthContext
  passwordAction: (
    previousState: AdminProfileFormState,
    formData: FormData
  ) => Promise<AdminProfileFormState>
}

function FieldError({ message }: { message?: string }) {
  return message ? <p className="text-sm text-destructive">{message}</p> : null
}

function TextField({
  autoComplete,
  error,
  label,
  name,
  required = false,
  type = 'text',
  value
}: {
  autoComplete?: string
  error?: string
  label: string
  name: string
  required?: boolean
  type?: string
  value?: string | null
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        type={type}
        autoComplete={autoComplete}
        defaultValue={value ?? ''}
        required={required}
      />
      <FieldError message={error} />
    </div>
  )
}

export function AdminProfileSettingsForm({ action, auth, passwordAction }: AdminProfileSettingsFormProps) {
  const [state, formAction, isPending] = useActionState(action, initialState)
  const [passwordState, passwordFormAction, isPasswordPending] = useActionState(
    passwordAction,
    initialState
  )
  const [isEditing, setIsEditing] = useState(false)
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false)
  const [isPhotoDialogOpen, setIsPhotoDialogOpen] = useState(false)
  const [avatarUrl, setAvatarUrl] = useState(auth.profile.avatar_url ?? '')
  const [localAvatarPreviewUrl, setLocalAvatarPreviewUrl] = useState<string | null>(null)
  const errors = state.fieldErrors ?? {}
  const passwordErrors = passwordState.fieldErrors ?? {}
  const displayName = auth.profile.display_name ?? ''
  const resolvedAvatarUrl = localAvatarPreviewUrl ?? avatarUrl

  useEffect(() => {
    if (state.ok) {
      setIsEditing(false)
    }
  }, [state])

  useEffect(() => {
    if (passwordState.ok) {
      setIsPasswordDialogOpen(false)
    }
  }, [passwordState])

  useEffect(() => {
    setAvatarUrl(auth.profile.avatar_url ?? '')
    setLocalAvatarPreviewUrl(null)
  }, [auth.profile.avatar_url])

  return (
    <>
      <form action={formAction} className="flex flex-col gap-4">
      {state.message ? (
        <Alert variant={state.ok ? 'success' : 'destructive'}>{state.message}</Alert>
      ) : null}

      <SectionCard as="section" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">Your profile</h2>
            <p>Manage the account details used for admin login and workspace identity.</p>
          </div>
          {isEditing ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={(event) => {
                  event.preventDefault()
                  setIsEditing(false)
                }}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending} data-loading={isPending ? 'true' : undefined}>
                <Save className="size-4" aria-hidden="true" />
                {isPending ? 'Saving...' : 'Save changes'}
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={(event) => {
                  event.preventDefault()
                  setIsEditing(true)
                }}
              >
                <Pencil className="size-4" aria-hidden="true" />
                Edit
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={(event) => {
                  event.preventDefault()
                  setIsPasswordDialogOpen(true)
                }}
              >
                Change password
              </Button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4 border-t border-border pt-4">
          <div className="relative">
            <div
              className="grid size-16 shrink-0 place-items-center rounded-full border border-border bg-[var(--card-bg)] bg-cover bg-center text-xl font-semibold"
              style={resolvedAvatarUrl ? { backgroundImage: `url("${resolvedAvatarUrl}")` } : undefined}
              aria-label="Profile photo preview"
            >
              {resolvedAvatarUrl ? null : (displayName || auth.email || 'A').slice(0, 1).toUpperCase()}
            </div>
            {isEditing ? (
              <button
                type="button"
                className="absolute inset-0 z-10 flex items-center justify-center rounded-full bg-background/35 text-foreground backdrop-blur-[2px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={(event) => {
                  event.preventDefault()
                  setIsPhotoDialogOpen(true)
                }}
              >
                <span className="grid size-9 place-items-center rounded-full bg-background/95 text-foreground shadow-md">
                  <Pencil className="size-4" aria-hidden="true" />
                  <span className="sr-only">Edit profile photo</span>
                </span>
              </button>
            ) : null}
          </div>
          <div className="min-w-0">
            <strong className="block truncate">{displayName || auth.email}</strong>
            <span className="block truncate text-sm text-muted-foreground">{auth.email}</span>
          </div>
        </div>

        {isEditing ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Name"
              name="displayName"
              value={displayName}
              autoComplete="name"
              error={errors.displayName}
            />
            <TextField
              label="Email"
              name="email"
              type="email"
              value={auth.email}
              autoComplete="email"
              required
              error={errors.email}
            />
            <div className="flex min-w-0 flex-col gap-2">
              <Label htmlFor="avatarUrl">Photo URL</Label>
              <Input
                id="avatarUrl"
                name="avatarUrl"
                type="url"
                autoComplete="url"
                value={avatarUrl}
                onChange={(event) => {
                  setAvatarUrl(event.target.value)
                  setLocalAvatarPreviewUrl(null)
                }}
              />
              <FieldError message={errors.avatarUrl} />
            </div>
          </div>
        ) : (
          <SettingsDetailGrid
            items={[
              { label: 'Name', value: displayName },
              { label: 'Email', value: auth.email },
              { label: 'Photo', value: avatarUrl },
              { label: 'Password', value: 'Password is set' }
            ]}
          />
        )}
      </SectionCard>
      </form>
      <ImagePickerDialog
        context={{ purpose: 'admin-profile-photo', userId: auth.userId }}
        description="Choose your profile photo from an image URL or local image."
        imageAlt="Profile photo preview"
        initialUrl={avatarUrl || null}
        open={isPhotoDialogOpen}
        title="Edit profile photo"
        onOpenChange={setIsPhotoDialogOpen}
        onRemove={() => {
          setAvatarUrl('')
          setLocalAvatarPreviewUrl(null)
        }}
        onSave={({ previewUrl, url }) => {
          setAvatarUrl(url)
          setLocalAvatarPreviewUrl(previewUrl)
        }}
        removeLabel="Remove photo"
      />
      <Dialog open={isPasswordDialogOpen} onOpenChange={setIsPasswordDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change password</DialogTitle>
            <DialogDescription>
              Enter your old password and choose a new password for this admin account.
            </DialogDescription>
          </DialogHeader>
          <form action={passwordFormAction} className="flex flex-col gap-4">
            {passwordState.message ? (
              <Alert variant={passwordState.ok ? 'success' : 'destructive'}>
                {passwordState.message}
              </Alert>
            ) : null}
            <TextField
              label="Old password"
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              required
              error={passwordErrors.currentPassword}
            />
            <TextField
              label="New password"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              required
              error={passwordErrors.newPassword}
            />
            <TextField
              label="Confirm new password"
              name="confirmNewPassword"
              type="password"
              autoComplete="new-password"
              required
              error={passwordErrors.confirmNewPassword}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isPasswordPending}
                onClick={() => setIsPasswordDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isPasswordPending}
                data-loading={isPasswordPending ? 'true' : undefined}
              >
                {isPasswordPending ? 'Saving...' : 'Save password'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
