'use client'

import { useActionState, useRef, useState } from 'react'
import type { AdminStaffMember } from '@cafepos/backend-contract'
import { Alert } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  ManagementActionBar,
  ManagementDestructiveDialog,
  ManagementDrawer,
  ManagementDrawerFooter,
  ManagementEmptyState,
  ManagementFormField,
  ManagementTable,
  useSuccessToast
} from '@/features/management-ui'
import { initialStaffFormState, type StaffFormState } from './types'

type StaffAction = (
  previousState: StaffFormState,
  formData: FormData
) => Promise<StaffFormState>

type StaffManagementViewProps = {
  canManage: boolean
  inviteAction: StaffAction
  staff: AdminStaffMember[]
  updateRoleAction: StaffAction
  updateStatusAction: StaffAction
}

function StateMessage({ state }: { state: StaffFormState }) {
  useSuccessToast(state)

  return !state.ok && state.message ? <Alert variant="destructive">{state.message}</Alert> : null
}

function InviteStaffForm({ action, onCancel }: { action: StaffAction; onCancel: () => void }) {
  const [state, formAction, isPending] = useActionState(action, initialStaffFormState)
  const [role, setRole] = useState<'admin' | 'staff'>('staff')

  return (
    <form action={formAction} className="flex min-h-full flex-col gap-4">
      <ManagementFormField
        htmlFor="staff-email"
        label="Staff email"
        description="Use the email tied to their admin account."
      >
        <Input id="staff-email" name="email" type="email" placeholder="staff@example.com" required />
      </ManagementFormField>
      <input type="hidden" name="role" value={role} />
      <ManagementFormField
        htmlFor="staff-role"
        label="Role"
        description="Choose what this person can manage."
      >
        <Select value={role} onValueChange={(value) => setRole(value as 'admin' | 'staff')}>
          <SelectTrigger id="staff-role">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="staff">Staff</SelectItem>
            <SelectItem value="admin">Admin</SelectItem>
          </SelectContent>
        </Select>
      </ManagementFormField>
      <StateMessage state={state} />
      <ManagementDrawerFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending} data-loading={isPending ? 'true' : undefined}>
          {isPending ? 'Granting...' : 'Grant access'}
        </Button>
      </ManagementDrawerFooter>
    </form>
  )
}

function StaffRoleForm({
  member,
  updateRoleAction
}: {
  member: AdminStaffMember
  updateRoleAction: StaffAction
}) {
  const [state, formAction, isPending] = useActionState(updateRoleAction, initialStaffFormState)
  const [role, setRole] = useState<'admin' | 'staff'>(member.role === 'admin' ? 'admin' : 'staff')
  const isOwner = member.role === 'owner'

  if (isOwner) {
    return <span className="text-sm text-muted-foreground">Owner role is fixed</span>
  }

  return (
    <form action={formAction} className="flex min-w-[240px] flex-col gap-2">
      <input type="hidden" name="membershipId" value={member.membershipId} />
      <input type="hidden" name="role" value={role} />
      <div className="flex gap-2">
        <Select value={role} onValueChange={(value) => setRole(value as 'admin' | 'staff')}>
          <SelectTrigger aria-label={`Role for ${member.email}`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="staff">Staff</SelectItem>
            <SelectItem value="admin">Admin</SelectItem>
          </SelectContent>
        </Select>
        <Button type="submit" variant="secondary" disabled={isPending || role === member.role}>
          {isPending ? 'Saving...' : 'Save'}
        </Button>
      </div>
      <StateMessage state={state} />
    </form>
  )
}

function StaffStatusForm({
  member,
  updateStatusAction
}: {
  member: AdminStaffMember
  updateStatusAction: StaffAction
}) {
  const [state, formAction, isPending] = useActionState(updateStatusAction, initialStaffFormState)
  const formRef = useRef<HTMLFormElement>(null)
  const isOwner = member.role === 'owner'
  const nextStatus = member.status === 'active' ? 'deactivated' : 'active'

  if (isOwner) {
    return <span className="text-sm text-muted-foreground">Owner cannot be deactivated</span>
  }

  return (
    <div className="flex min-w-[180px] flex-col gap-2">
      <form action={formAction} ref={formRef}>
        <input type="hidden" name="membershipId" value={member.membershipId} />
        <input type="hidden" name="status" value={nextStatus} />
        {member.status === 'active' ? (
          <ManagementDestructiveDialog
            title="Deactivate staff member?"
            description="This removes this person's access to the selected cafe while preserving their historical activity."
            actionLabel="Deactivate"
            onConfirm={() => formRef.current?.requestSubmit()}
          >
            <Button type="button" variant="outline" disabled={isPending}>
              Deactivate
            </Button>
          </ManagementDestructiveDialog>
        ) : (
          <Button type="submit" variant="secondary" disabled={isPending}>
            Reactivate
          </Button>
        )}
      </form>
      <StateMessage state={state} />
    </div>
  )
}

export function StaffManagementView({
  canManage,
  inviteAction,
  staff,
  updateRoleAction,
  updateStatusAction
}: StaffManagementViewProps) {
  const [isInviteOpen, setIsInviteOpen] = useState(false)

  return (
    <div className="flex flex-col gap-4">
      {canManage ? (
        <>
          <ManagementActionBar
            actions={
              <Button type="button" onClick={() => setIsInviteOpen(true)}>
                Grant access
              </Button>
            }
          />
          <ManagementDrawer
            open={isInviteOpen}
            onOpenChange={setIsInviteOpen}
            title="Grant staff access"
            description="Invite an existing admin user to this cafe and choose their role."
          >
            <InviteStaffForm action={inviteAction} onCancel={() => setIsInviteOpen(false)} />
          </ManagementDrawer>
        </>
      ) : (
        <Alert>Admins can view staff access. Only owners can grant access or change roles.</Alert>
      )}
      <ManagementTable
        rows={staff}
        getRowKey={(member) => member.membershipId}
        emptyState={
          <ManagementEmptyState
            title="No staff"
            description="Grant an existing admin user access to start building this cafe team."
          />
        }
        columns={[
          {
            key: 'person',
            header: 'Person',
            render: (member) => (
              <div className="flex min-w-[220px] flex-col gap-1">
                <strong>{member.displayName ?? member.email}</strong>
                <span className="text-sm text-muted-foreground">{member.email}</span>
              </div>
            )
          },
          {
            key: 'role',
            header: 'Role',
            render: (member) => (
              <Badge variant={member.role === 'owner' ? 'default' : 'secondary'}>
                {member.role}
              </Badge>
            )
          },
          {
            key: 'status',
            header: 'Status',
            render: (member) => (
              <Badge variant={member.status === 'active' ? 'success' : 'muted'}>
                {member.status}
              </Badge>
            )
          },
          ...(canManage
            ? [
                {
                  key: 'changeRole',
                  header: 'Change role',
                  render: (member: AdminStaffMember) => (
                    <StaffRoleForm member={member} updateRoleAction={updateRoleAction} />
                  )
                },
                {
                  key: 'access',
                  header: 'Access',
                  render: (member: AdminStaffMember) => (
                    <StaffStatusForm member={member} updateStatusAction={updateStatusAction} />
                  )
                }
              ]
            : [])
        ]}
      />
    </div>
  )
}
