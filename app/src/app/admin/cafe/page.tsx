import { EmptyStateCard } from '@/components/AppCards'
import { SectionCard } from '@/components/ui/section-card'
import { requireAdminAuth } from '@/lib/admin-auth'
import { selectActiveCafe } from './actions'
import SubmitCafeSelectionButton from './SubmitCafeSelectionButton'

type AdminCafePageProps = {
  searchParams: Promise<{
    error?: string
  }>
}

export default async function AdminCafePage({ searchParams }: AdminCafePageProps) {
  const auth = await requireAdminAuth()
  const memberships = (auth.memberships ?? []).filter((membership) => membership.status === 'active')
  const { error } = await searchParams

  return (
    <main>
      <section className="hero heroShell">
        <div className="heroHeader compact">
          <p className="eyebrow">Cafe access</p>
          <h1>Choose cafe</h1>
          <p className="lead">Select the cafe workspace for this admin session.</p>
        </div>

        {memberships.length > 0 ? (
          <SectionCard className="mx-auto w-full max-w-[760px]">
            <form className="flex flex-col gap-3" action={selectActiveCafe}>
              {memberships.map((membership) => (
                <label
                  className="flex min-h-16 cursor-pointer items-center gap-3 rounded-lg border border-border bg-card px-4 py-3 transition-colors hover:border-primary/45 hover:bg-accent"
                  key={membership.membershipId}
                >
                  <input
                    type="radio"
                    name="cafeId"
                    value={membership.cafe.id}
                    defaultChecked={
                      auth.activeCafe?.id === membership.cafe.id || memberships.length === 1
                    }
                    required
                  />
                  <span className="flex min-w-0 flex-col gap-1">
                    <strong className="min-w-0 [overflow-wrap:anywhere]">{membership.cafe.name}</strong>
                    <small className="text-muted-foreground capitalize">
                      {membership.role} - {membership.cafe.status}
                    </small>
                  </span>
                </label>
              ))}
              <SubmitCafeSelectionButton />
              {error === 'invalid-cafe' ? (
                <p className="formSupportText">That cafe is no longer available for this account.</p>
              ) : null}
            </form>
          </SectionCard>
        ) : (
          <EmptyStateCard
            eyebrow="No active cafes"
            title="Ask an owner to activate your membership"
            description="This account signed in successfully, but it does not have an active cafe membership."
            density="default"
          />
        )}
      </section>
    </main>
  )
}
