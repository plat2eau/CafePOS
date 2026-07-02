import OnlineOrderingExperience from '@/components/OnlineOrderingExperience'
import { getAdminMenuCategories, getAdminMenuItems } from '@/lib/admin-data'
import { createOnlineOrderRequest } from './actions'

export default async function OnlineOrderPage() {
  const [categories, items] = await Promise.all([
    getAdminMenuCategories(),
    getAdminMenuItems()
  ])

  return (
    <main>
      <section className="hero heroShell">
        <div className="heroHeader compact">
          <p className="eyebrow">Online order</p>
          <h1>Menu</h1>
          <p className="lead">Add items first, then choose reserve table, takeaway, or delivery at checkout.</p>
        </div>

        <OnlineOrderingExperience
          categories={categories}
          items={items}
          action={createOnlineOrderRequest}
        />
      </section>
    </main>
  )
}
