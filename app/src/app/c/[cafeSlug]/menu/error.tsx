'use client'
import { Button } from '@/components/ui/button'
import { SectionCard } from '@/components/ui/section-card'
export default function PublicMenuError({ reset }: { reset: () => void }) {
  return <main className="mx-auto max-w-4xl p-6"><SectionCard><h1>Could not load the menu</h1><p>Please try again in a moment.</p><Button onClick={reset}>Try again</Button></SectionCard></main>
}
