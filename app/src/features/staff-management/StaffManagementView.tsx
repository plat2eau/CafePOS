'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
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
  ManagementRowEditButton,
  ManagementRowSelector,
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
  createAction: StaffAction
  staff: AdminStaffMember[]
  updateRoleAction: StaffAction
  updateStatusAction: StaffAction
}

type StaffDrawerMode = 'create' | 'edit' | null
type StaffAccessRole = 'owner' | 'admin' | 'staff'

function StateMessage({ state }: { state: StaffFormState }) {
  useSuccessToast(state)

  return !state.ok && state.message ? <Alert variant="destructive">{state.message}</Alert> : null
}

function StaffAccessForm({
  action,
  onCancel
}: {
  action: StaffAction
  onCancel: () => void
}) {
  const [state, formAction, isPending] = useActionState(action, initialStaffFormState)
  const [role, setRole] = useState<StaffAccessRole>('staff')

  useEffect(() => {
    if (!state.ok) return

    const timeoutId = window.setTimeout(onCancel, 0)

    return () => window.clearTimeout(timeoutId)
  }, [onCancel, state.ok])

  return (
    <form action={formAction} autoComplete="off" className="flex min-h-full flex-col gap-4">
      <ManagementFormField
        htmlFor="staff-display-name"
        label="Display name"
        description="Optional name shown in staff lists."
      >
        <Input
          id="staff-display-name"
          name="displayName"
          autoComplete="off"
          placeholder="Staff name"
        />
      </ManagementFormField>
      <ManagementFormField
        htmlFor="staff-email"
        label="Staff email"
        description="Email this person will use to log in."
      >
        <Input
          id="staff-email"
          name="email"
          type="email"
          autoComplete="off"
          placeholder="staff@example.com"
          required
        />
      </ManagementFormField>
      <ManagementFormField
        htmlFor="staff-password"
        label="Temporary password"
        description="Share this with the staff member so they can log in."
      >
        <Input
          id="staff-password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </ManagementFormField>
      <input type="hidden" name="role" value={role} />
      <ManagementFormField
        htmlFor="staff-role"
        label="Role"
        description="Owners have full cafe control. Admins manage operations. Staff can use day-to-day tools."
      >
        <Select value={role} onValueChange={(value) => setRole(value as StaffAccessRole)}>
          <SelectTrigger id="staff-role">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="staff">Staff</SelectItem>
            <SelectItem value="admin">Admin</SelectItem>
            <SelectItem value="owner">Owner</SelectItem>
          </SelectContent>
        </Select>
      </ManagementFormField>
      <StateMessage state={state} />
      <ManagementDrawerFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending} data-loading={isPending ? 'true' : undefined}>
          {isPending ? 'Saving...' : 'Create staff'}
        </Button>
      </ManagementDrawerFooter>
    </form>
  )
}

function StaffRoleForm({
  member,
  onCancel,
  updateRoleAction
}: {
  member: AdminStaffMember
  onCancel: () => void
  updateRoleAction: StaffAction
}) {
  const [state, formAction, isPending] = useActionState(updateRoleAction, initialStaffFormState)
  const [role, setRole] = useState<StaffAccessRole>(member.role)

  useEffect(() => {
    if (!state.ok) return

    const timeoutId = window.setTimeout(onCancel, 0)

    return () => window.clearTimeout(timeoutId)
  }, [onCancel, state.ok])

  return (
    <form action={formAction} className="flex min-h-full flex-col gap-4">
      <input type="hidden" name="membershipId" value={member.membershipId} />
      <input type="hidden" name="role" value={role} />
      <ManagementFormField
        htmlFor="staff-edit-role"
        label="Role"
        description="Owners have full cafe control. The last active owner cannot be removed."
      >
        <Select value={role} onValueChange={(value) => setRole(value as StaffAccessRole)}>
          <SelectTrigger id="staff-edit-role">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="staff">Staff</SelectItem>
            <SelectItem value="admin">Admin</SelectItem>
            <SelectItem value="owner">Owner</SelectItem>
          </SelectContent>
        </Select>
      </ManagementFormField>
      <StateMessage state={state} />
      <ManagementDrawerFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending || role === member.role}>
          {isPending ? 'Saving...' : 'Save role'}
        </Button>
      </ManagementDrawerFooter>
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
  const nextStatus = member.status === 'active' ? 'deactivated' : 'active'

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
  createAction,
  staff,
  updateRoleAction,
  updateStatusAction
}: StaffManagementViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(staff[0]?.membershipId ?? null)
  const [drawerMode, setDrawerMode] = useState<StaffDrawerMode>(null)
  const selectedMember = staff.find((member) => member.membershipId === selectedId) ?? null
  const drawerTitle =
    drawerMode === 'create'
      ? 'Create staff'
      : drawerMode === 'edit'
        ? 'Edit staff role'
        : ''
  const drawerDescription =
    drawerMode === 'create'
      ? 'Create a staff login and grant access to this cafe.'
      : drawerMode === 'edit'
        ? "Change this person's access level for the cafe."
        : ''

  return (
    <div className="flex flex-col gap-4">
      {canManage ? (
        <>
          <ManagementActionBar
            actions={
              <>
                <Button type="button" onClick={() => setDrawerMode('create')}>
                  Create staff
                </Button>
              </>
            }
          />
          <ManagementDrawer
            open={Boolean(drawerMode)}
            onOpenChange={(open) => {
              if (!open) setDrawerMode(null)
            }}
            title={drawerTitle}
            description={drawerDescription}
          >
            {drawerMode === 'edit' && selectedMember ? (
              <StaffRoleForm
                key={selectedMember.membershipId}
                member={selectedMember}
                updateRoleAction={updateRoleAction}
                onCancel={() => setDrawerMode(null)}
              />
            ) : drawerMode === 'create' ? (
              <StaffAccessForm
                action={createAction}
                onCancel={() => setDrawerMode(null)}
              />
            ) : null}
          </ManagementDrawer>
        </>
      ) : (
        <Alert>Admins can view staff access. Only owners can grant access or change roles.</Alert>
      )}
      <ManagementTable
        rows={staff}
        getRowKey={(member) => member.membershipId}
        selectedRowKey={selectedId}
        emptyState={
          <ManagementEmptyState
            title="No staff"
            description="Create the first staff user to start building this cafe team."
          />
        }
        columns={[
          ...(canManage
            ? [
                {
                  key: 'select',
                  header: '',
                  className: 'w-10',
                  hideable: false,
                  render: (member: AdminStaffMember) => (
                    <ManagementRowSelector
                      checked={selectedId === member.membershipId}
                      value={member.membershipId}
                      ariaLabel={`Select ${member.email}`}
                      onSelect={() => setSelectedId(member.membershipId)}
                    />
                  )
                }
              ]
            : []),
          {
            key: 'person',
            header: 'Person',
            searchValue: (member) => `${member.displayName ?? ''} ${member.email}`,
            sortValue: (member) => member.displayName ?? member.email,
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
            searchValue: (member) => member.role,
            sortValue: (member) => member.role,
            render: (member) => (
              <Badge variant={member.role === 'owner' ? 'default' : 'secondary'}>
                {member.role}
              </Badge>
            )
          },
          {
            key: 'status',
            header: 'Status',
            searchValue: (member) => member.status,
            sortValue: (member) => member.status,
            render: (member) => (
              <Badge variant={member.status === 'active' ? 'success' : 'muted'}>
                {member.status}
              </Badge>
            )
          },
          ...(canManage
            ? [
                {
                  key: 'access',
                  header: 'Access',
                  searchValue: (member: AdminStaffMember) =>
                    member.status === 'active' ? 'active deactivate access' : 'deactivated reactivate access',
                  sortValue: (member: AdminStaffMember) => member.status,
                  render: (member: AdminStaffMember) => (
                    <StaffStatusForm member={member} updateStatusAction={updateStatusAction} />
                  )
                },
                {
                  key: 'edit',
                  header: '',
                  className: 'w-10 text-right',
                  hideable: false,
                  render: (member: AdminStaffMember) => (
                    <ManagementRowEditButton
                      label={`Edit ${member.email}`}
                      onClick={() => {
                        setSelectedId(member.membershipId)
                        setDrawerMode('edit')
                      }}
                    />
                  )
                }
              ]
            : [])
        ]}
      />
    </div>
  )
}
