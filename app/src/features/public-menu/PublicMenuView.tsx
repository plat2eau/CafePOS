'use client'

import { MenuDietIndicator } from '@/features/guest-ordering/MenuDietIndicator'
import { useState } from 'react'
import '@/features/table-page/customer.css'
import Image from 'next/image'
import type { PublicMenuResponse } from '@cafepos/backend-contract'
import { CafeColorSchemeProvider } from '@/components/CafeColorSchemeProvider'
import SearchBar from '@/components/SearchBar'
import { Button } from '@/components/ui/button'
import { SectionCard } from '@/components/ui/section-card'
import { CustomerBrandLogo } from '@/features/table-page/CustomerBrandLogo'
import { getDietKind, getDisplayDescription, isPortionEnabled, toPrice } from '@/features/guest-ordering/helpers'

export function PublicMenuView({ menu }: { menu: PublicMenuResponse }) {
  const [search, setSearch] = useState('')
  const [diet, setDiet] = useState('all')
  const query = search.trim().toLowerCase()
  const categories = new Map(menu.categories.map(category => [category.id,category.name]))
  const items = menu.items.filter(item =>
    (!query || `${item.name} ${item.description ?? ''} ${categories.get(item.category_id) ?? ''}`.toLowerCase().includes(query)) &&
    (diet === 'all' || getDietKind({ description:item.description,dietType:item.diet_type }) === diet))
  const visibleCategories = menu.categories.filter(category => items.some(item => item.category_id === category.id))
  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <CafeColorSchemeProvider lightColorScheme={menu.cafe.lightColorScheme} darkColorScheme={menu.cafe.darkColorScheme} />
      <header className="mb-6">
        <CustomerBrandLogo brandName={menu.cafe.name} logoUrl={menu.cafe.logoUrl} logoLightUrl={menu.cafe.logoLightUrl} logoDarkUrl={menu.cafe.logoDarkUrl} />
        <h1 className="mt-4 text-3xl font-bold">{menu.cafe.name}</h1>
        <p className="text-muted-foreground">Menu</p>
      </header>
      <div className="sticky top-0 z-10 mb-6 space-y-3 rounded-2xl border border-border bg-[var(--panel-strong)] p-4 shadow-sm">
        <label htmlFor="search-bar-search-menu" className="sr-only">Search menu</label>
        <SearchBar label="Search menu" value={search} onChange={setSearch} placeholder="Search items or categories" />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Diet filters">
          {['all','veg','egg','non-veg'].map(value => <Button key={value} size="sm" variant={diet === value ? 'default' : 'soft'} aria-pressed={diet === value} onClick={() => setDiet(value)}>{value === 'all' ? 'All' : value === 'non-veg' ? 'Non veg' : value === 'egg' ? 'Egg' : 'Veg'}</Button>)}
        </div>
        <nav aria-label="Menu categories" className="flex gap-3 overflow-x-auto">
          {visibleCategories.map(category => <a key={category.id} href={`#category-${encodeURIComponent(category.id)}`} className="shrink-0 rounded-full border border-border px-3 py-2 text-sm text-primary hover:bg-[rgb(var(--accent-rgb)/0.12)]">{category.name}</a>)}
        </nav>
      </div>
      {!items.length ? <SectionCard><h2>{menu.items.length ? 'No matching items' : 'Menu coming soon'}</h2><p>{menu.items.length ? 'Try another search or diet filter.' : 'This outlet has no available menu items yet.'}</p></SectionCard> : null}
      <div className="space-y-6">{visibleCategories.map(category => <SectionCard key={category.id}>
        <h2 id={`category-${encodeURIComponent(category.id)}`} className="scroll-mt-64 text-xl font-bold">{category.name}</h2>
        <ul className="m-0 list-none p-0">{items.filter(item => item.category_id === category.id).map(item => {
          const dietKind = getDietKind({ description:item.description,dietType:item.diet_type })
          return <li key={item.id} className="flex items-start gap-4 border-b border-border py-5 last:border-0">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2"><MenuDietIndicator kind={dietKind} /><h3 className="text-lg font-semibold">{item.name}</h3></div>
              {getDisplayDescription(item.description) ? <p className="text-sm text-muted-foreground">{getDisplayDescription(item.description)}</p> : null}
              <p className="mt-2 font-semibold">{isPortionEnabled(item) ? `Half ${toPrice(item.half_price_cents!)} · Full ${toPrice(item.full_price_cents!)}` : toPrice(item.price_cents)}</p>
            </div>
            {item.image_url ? <Image src={item.image_url} alt={item.name} width={120} height={120} unoptimized className="size-24 shrink-0 rounded-xl border border-border object-cover sm:size-28" /> : null}
          </li>
        })}</ul>
      </SectionCard>)}</div>
    </main>
  )
}
