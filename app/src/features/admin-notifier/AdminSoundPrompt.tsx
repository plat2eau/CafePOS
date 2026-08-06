import { ActionGroup } from '@/components/ui/action-group'
import { Button } from '@/components/ui/button'
import { SectionCard } from '@/components/ui/section-card'
import { SummaryRow } from '@/components/ui/summary-row'

type AdminSoundPromptProps = {
  isTestingSound: boolean
  soundStatusMessage: string | null
  onConfirmSoundReady: () => void
  onDismiss: () => void
  onStopTestingSound: () => void
  onUnlockAndTestSound: () => void
}

export function AdminSoundPrompt({
  isTestingSound,
  soundStatusMessage,
  onConfirmSoundReady,
  onDismiss,
  onStopTestingSound,
  onUnlockAndTestSound
}: AdminSoundPromptProps) {
  return (
    <SectionCard
      as="article"
      className="w-full shadow-[0_18px_40px_rgb(var(--shadow-rgb)/0.18)] backdrop-blur-xl"
      tone="support"
    >
      <SummaryRow>
        <p className="eyebrow">Alert sound</p>
        <Button variant="ghost" size="sm" type="button" aria-label="Close alert sound prompt" onClick={onDismiss}>
          Close
        </Button>
      </SummaryRow>
      <h2>Enable notification sound</h2>
      <p>Browsers often require one manual tap before new-order sounds can play automatically.</p>
      <ActionGroup>
        {!isTestingSound ? (
          <Button size="form" className="md:w-auto" type="button" onClick={onUnlockAndTestSound}>
            Enable and test sound
          </Button>
        ) : null}
        {isTestingSound ? (
          <Button size="form" className="md:w-auto" type="button" onClick={onStopTestingSound}>
            Stop sound
          </Button>
        ) : null}
        {isTestingSound ? (
          <Button variant="secondary" size="form" className="md:w-auto" type="button" onClick={onConfirmSoundReady}>
            Yes, it works
          </Button>
        ) : null}
      </ActionGroup>
      {soundStatusMessage ? <p className="finePrint">{soundStatusMessage}</p> : null}
    </SectionCard>
  )
}
