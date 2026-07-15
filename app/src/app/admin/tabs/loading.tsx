import { SectionCard } from '@/components/ui/section-card'

function LoadingTabCard() {
  return (
    <div className="tabAccountCard loadingCard" aria-hidden="true">
      <div className="sectionStack compact">
        <div className="loadingLine loadingLineShort" />
        <div className="loadingLine loadingLineMedium" />
        <div className="loadingLine loadingLineBody" />
      </div>
      <div className="dialogSummary">
        <div className="sectionStack compact">
          <div className="loadingLine loadingLineBody" />
          <div className="loadingLine loadingLineMedium" />
          <div className="loadingLine loadingLineShort" />
        </div>
      </div>
    </div>
  )
}

export default function AdminTabsLoading() {
  return (
    <main>
      <section className="hero heroShell adminSessionsShell" aria-busy="true">
        <div className="sectionStack">
          <div className="adminConsoleHeader">
            <div className="heroHeader compact">
              <p className="eyebrow">Tabs</p>
              <div className="loadingLine loadingLineTitle" />
              <div className="loadingLine loadingLineBody" />
            </div>
            <div className="loadingLine loadingLineMedium" aria-hidden="true" />
          </div>

          <div className="compactGrid">
            <SectionCard className="loadingCard">
              <div className="loadingLine loadingLineShort" />
              <div className="loadingLine loadingLineMedium" />
            </SectionCard>
            <SectionCard className="loadingCard">
              <div className="loadingLine loadingLineShort" />
              <div className="loadingLine loadingLineMedium" />
            </SectionCard>
          </div>

          <SectionCard>
            <div className="purchaseLedgerGrid">
              {Array.from({ length: 4 }).map((_, index) => (
                <LoadingTabCard key={index} />
              ))}
            </div>
          </SectionCard>

          <div className="loadingScreenLabel" aria-live="polite">
            <span className="loadingPulseDot" aria-hidden="true" />
            Loading customer tabs
          </div>
        </div>
      </section>
    </main>
  )
}
