'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { CafeMembershipSummary } from '@cafepos/backend-contract'
import { ButtonSpinner } from '@/components/ui/button'
import { SectionCard } from '@/components/ui/section-card'
import { selectedAdminCafeStorageKey } from '@/lib/admin-cafe-selection'
import SubmitCafeSelectionButton from './SubmitCafeSelectionButton'

type CafeSelectionFormProps = {
  activeCafeId: string | null
  action: (formData: FormData) => void | Promise<void>
  memberships: CafeMembershipSummary[]
  showInvalidCafeError: boolean
}

export default function CafeSelectionForm({
  activeCafeId,
  action,
  memberships,
  showInvalidCafeError
}: CafeSelectionFormProps) {
  const formRef = useRef<HTMLFormElement>(null)
  const hasAutoSubmittedRef = useRef(false)
  const selectableMemberships = useMemo(
    () => memberships.filter((membership) => membership.cafe.planCode && membership.cafe.planIsActive),
    [memberships]
  )
  const initialCafeId =
    activeCafeId ??
    (selectableMemberships.length === 1 ? selectableMemberships[0]?.cafe.id ?? null : null)
  const [selectedCafeId, setSelectedCafeId] = useState(initialCafeId)
  const [isAutoSelecting, setIsAutoSelecting] = useState(false)
  const activeCafeIds = useMemo(
    () => new Set(selectableMemberships.map((membership) => membership.cafe.id)),
    [selectableMemberships]
  )
  const canContinue = Boolean(selectedCafeId && activeCafeIds.has(selectedCafeId))

  useEffect(() => {
    if (showInvalidCafeError) {
      window.localStorage.removeItem(selectedAdminCafeStorageKey)
      return
    }

    if (hasAutoSubmittedRef.current) {
      return
    }

    const rememberedCafeId = window.localStorage.getItem(selectedAdminCafeStorageKey)

    if (!rememberedCafeId || !activeCafeIds.has(rememberedCafeId)) {
      return
    }

    hasAutoSubmittedRef.current = true
    setSelectedCafeId(rememberedCafeId)
    setIsAutoSelecting(true)
  }, [activeCafeIds, showInvalidCafeError])

  useEffect(() => {
    if (!isAutoSelecting) {
      return
    }

    formRef.current?.requestSubmit()
  }, [isAutoSelecting, selectedCafeId])

  function handleSubmit() {
    if (selectedCafeId) {
      window.localStorage.setItem(selectedAdminCafeStorageKey, selectedCafeId)
    }
  }

  function handleCafeSelection(cafeId: string) {
    setSelectedCafeId(cafeId)
    window.localStorage.setItem(selectedAdminCafeStorageKey, cafeId)
  }

  return (
    <SectionCard className="mx-auto w-full max-w-[760px]">
      {isAutoSelecting ? (
        <div className="adminFullScreenLoader" role="status" aria-live="polite" aria-label="Opening cafe">
          <div className="adminFullScreenLoaderPanel">
            <ButtonSpinner className="size-5" />
            <strong>Opening cafe...</strong>
            <span>Loading your remembered workspace</span>
          </div>
        </div>
      ) : null}
      <form ref={formRef} className="flex flex-col gap-3" action={action} onSubmit={handleSubmit}>
        {memberships.map((membership) => (
          <label
            className="flex min-h-16 cursor-pointer items-center gap-3 rounded-lg border border-border bg-card px-4 py-3 transition-colors hover:border-primary/45 hover:bg-accent has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60"
            key={membership.membershipId}
          >
            <input
              type="radio"
              name="cafeId"
              value={membership.cafe.id}
              checked={selectedCafeId === membership.cafe.id}
              disabled={!membership.cafe.planCode || !membership.cafe.planIsActive}
              onChange={() => handleCafeSelection(membership.cafe.id)}
              required
            />
            <span className="flex min-w-0 flex-col gap-1">
              <strong className="min-w-0 [overflow-wrap:anywhere]">{membership.cafe.name}</strong>
              <small className="text-muted-foreground capitalize">
                {membership.role} - {membership.cafe.status}
                {membership.cafe.planName ? ` - ${membership.cafe.planName}` : ' - No active plan'}
              </small>
            </span>
          </label>
        ))}
        <SubmitCafeSelectionButton disabled={!canContinue} />
        {showInvalidCafeError ? (
          <p className="formSupportText">That cafe is no longer available for this account.</p>
        ) : null}
      </form>
    </SectionCard>
  )
}
