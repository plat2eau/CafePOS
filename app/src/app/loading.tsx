import PageLoadingState from '@/components/PageLoadingState'
import { platformBranding } from '@/lib/platform-branding'

export default function Loading() {
  return (
    <PageLoadingState
      eyebrow={platformBranding.appName}
      title="Loading dashboard"
      description="Preparing the current cafe workspace."
      cardCount={4}
    />
  )
}
