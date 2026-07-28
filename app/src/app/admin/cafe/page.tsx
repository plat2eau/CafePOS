import { EmptyStateCard } from '@/components/AppCards'
import { requireAdminAuth } from '@/lib/admin-auth'
import CafeSelectionForm from './CafeSelectionForm'
import { selectActiveCafe } from './actions'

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
          <CafeSelectionForm
            activeCafeId={auth.activeCafe?.id ?? null}
            action={selectActiveCafe}
            memberships={memberships}
            showInvalidCafeError={error === 'invalid-cafe'}
          />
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
