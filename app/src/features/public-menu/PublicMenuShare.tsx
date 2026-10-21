'use client'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'

export function PublicMenuShare({ cafeSlug }: { cafeSlug: string }) {
  const path = `/c/${encodeURIComponent(cafeSlug)}/menu`
  return <div className="flex flex-wrap gap-2">
    <Button asChild variant="soft"><a href={path} target="_blank" rel="noreferrer">Open public menu</a></Button>
    <Button variant="soft" onClick={() => {
      const origin = process.env.NEXT_PUBLIC_APP_ORIGIN?.trim() || window.location.origin
      void navigator.clipboard.writeText(new URL(path,origin).href).then(() => toast.success('Public menu link copied.')).catch(() => toast.error('Could not copy the menu link.'))
    }}>Copy public menu link</Button>
  </div>
}
