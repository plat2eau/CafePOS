import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { FormField, FormLabel } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { LoadingButton } from '@/components/ui/loading-button'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { SummaryRow } from '@/components/ui/summary-row'
import type { AdminTabsData } from '@/lib/admin-data'
import { hasReceiptUpiId, missingUpiIdMessage } from '@/lib/receipt-print'
import { toPrice } from './helpers'
import type { DiscountMode, SettlementTarget } from './types'
import type { useSettlementWorkflow } from './useSettlementWorkflow'

type SettlementDialogsProps = {
  workflow: ReturnType<typeof useSettlementWorkflow>
}

export function SettlementDialogs({ workflow }: SettlementDialogsProps) {
  const {
    activeSettlementTarget: target,
    billableSettlementOrders: billableOrders,
    settlementSubtotalCents: subtotalCents,
    settlementReceiptPayload: receiptPayload,
    discountMode,
    discountPercentage: discountValue,
    receiptLaunchMessage,
    receiptPrintFrameUrl,
    isClearingTable,
    isClosingOutCheck,
    isOpeningReceipt,
    isTransferringToTab,
    isCreatingInlineTab,
    isTableTransferDialogOpen: isTransferDialogOpen,
    tabSearchQuery,
    isLoadingTabs,
    filteredTabs,
    selectedTabAccountId,
    selectedTabAccount,
    tabTransferAmountCents,
    closeSettlement: onCloseSettlement,
    setDiscountMode: onDiscountModeChange,
    setDiscountPercentage: onDiscountValueChange,
    printReceiptOnWindows,
    launchReceiptPrint,
    recordCashPayment: onRecordCashPayment,
    setIsTableTransferDialogOpen: onTransferDialogOpenChange,
    setTabSearchQuery: onTabSearchQueryChange,
    setSelectedTabAccountId: onSelectedTabAccountChange,
    transferActiveTargetToTab: onTransferToTab,
    handleReceiptFrameLoad: onReceiptFrameLoad
  } = workflow
  const isBusy =
    isClearingTable ||
    isClosingOutCheck ||
    isOpeningReceipt ||
    isTransferringToTab ||
    isCreatingInlineTab
  const isDiscountDisabled =
    isClearingTable || isClosingOutCheck || isOpeningReceipt || isTransferringToTab
  const isUpiMissing = receiptPayload ? !hasReceiptUpiId(receiptPayload) : true

  return (
    <>
      <Dialog
        open={Boolean(target)}
        onOpenChange={(open) => {
          if (!open && !isBusy) {
            onCloseSettlement()
          }
        }}
      >
        <DialogContent
          className="settlementDialog"
          onEscapeKeyDown={(event) => {
            if (isBusy) {
              event.preventDefault()
            }
          }}
          onInteractOutside={(event) => {
            if (isBusy) {
              event.preventDefault()
            }
          }}
        >
          {target ? (
            <>
              <DialogHeader>
                <p className="eyebrow">{target.kind === 'table' ? 'Settle table' : 'Settle out check'}</p>
                <DialogTitle id="clear-table-dialog-title">Settle {target.label}</DialogTitle>
                <DialogDescription>
                  Print the receipt, then record cash payment or move this service to a customer tab.
                </DialogDescription>
              </DialogHeader>

              <div className="settlementSummary">
                <div className="dialogSummary">
                  <SummaryRow>
                    <span>{target.kind === 'table' ? 'Table' : 'Check'}</span>
                    <strong>{target.label}</strong>
                  </SummaryRow>
                  <SummaryRow>
                    <span>{target.kind === 'table' ? 'Guest' : 'Customer'}</span>
                    <strong>{target.guestName}</strong>
                  </SummaryRow>
                  <SummaryRow>
                    <span>Orders</span>
                    <strong>{billableOrders.length}</strong>
                  </SummaryRow>
                  <SummaryRow variant="total">
                    <span>Order total</span>
                    <strong>{toPrice(subtotalCents)}</strong>
                  </SummaryRow>
                  {receiptPayload?.discountAmountCents ? (
                    <SummaryRow>
                      <span>Receipt discount</span>
                      <strong>-{toPrice(receiptPayload.discountAmountCents)}</strong>
                    </SummaryRow>
                  ) : null}
                  {receiptPayload?.serviceChargePercentage && receiptPayload.serviceChargeAmountCents ? (
                    <SummaryRow>
                      <span>Service charge ({receiptPayload.serviceChargePercentage}%)</span>
                      <strong>{toPrice(receiptPayload.serviceChargeAmountCents)}</strong>
                    </SummaryRow>
                  ) : null}
                  {receiptPayload?.taxPercentage && receiptPayload.taxAmountCents ? (
                    <SummaryRow>
                      <span>Tax ({receiptPayload.taxPercentage}%)</span>
                      <strong>{toPrice(receiptPayload.taxAmountCents)}</strong>
                    </SummaryRow>
                  ) : null}
                  {receiptPayload ? (
                    <SummaryRow variant="total">
                      <span>Receipt total</span>
                      <strong>{toPrice(receiptPayload.grandTotalCents)}</strong>
                    </SummaryRow>
                  ) : null}
                </div>
                <FormField>
                  <FormLabel>Discount for receipt</FormLabel>
                  <RadioGroup
                    className="requestTypeRow"
                    value={discountMode}
                    aria-label="Receipt discount type"
                    onValueChange={(value) => onDiscountModeChange(value as DiscountMode)}
                  >
                    <label className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2.5 rounded-[14px] border border-border bg-[var(--card-bg-strong)] px-3 py-2.5">
                      <RadioGroupItem
                        value="percentage"
                        disabled={isDiscountDisabled}
                      />
                      <span>Percent</span>
                    </label>
                    <label className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2.5 rounded-[14px] border border-border bg-[var(--card-bg-strong)] px-3 py-2.5">
                      <RadioGroupItem
                        value="amount"
                        disabled={isDiscountDisabled}
                      />
                      <span>Amount</span>
                    </label>
                  </RadioGroup>
                  <Input
                    id="receipt-discount"
                    name="receipt-discount"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    max={discountMode === 'percentage' ? '100' : undefined}
                    step="0.01"
                    placeholder={discountMode === 'percentage' ? 'Optional %' : 'Optional amount'}
                    value={discountValue}
                    disabled={isDiscountDisabled}
                    onChange={(event) => onDiscountValueChange(event.target.value)}
                  />
                  <p className="finePrint">Discount affects printed receipt only. Tab transfer uses the order total.</p>
                </FormField>
              </div>

              <div className="settlementSection">
                <h3>Receipt</h3>
                <div className="kotPrintIconRow" role="group" aria-label="Print receipt options">
                  <PrintChoice
                    label="Windows"
                    icon="WIN"
                    disabled={isOpeningReceipt || isClearingTable || isClosingOutCheck || isTransferringToTab}
                    onClick={printReceiptOnWindows}
                  />
                  <PrintChoice
                    label="Android"
                    icon="A"
                    disabled={isOpeningReceipt || isClearingTable || isClosingOutCheck || isTransferringToTab}
                    onClick={() => launchReceiptPrint('android')}
                  />
                  <PrintChoice
                    label="iOS"
                    icon="i"
                    disabled={isOpeningReceipt || isClearingTable || isClosingOutCheck || isTransferringToTab}
                    onClick={() => launchReceiptPrint('ios')}
                  />
                </div>
                {isUpiMissing ? (
                  <Alert variant="warning">
                    <AlertTitle>{missingUpiIdMessage}</AlertTitle>
                    <AlertDescription>
                      Receipt printing will continue, but the payment QR code will not be generated.
                    </AlertDescription>
                  </Alert>
                ) : receiptLaunchMessage ? (
                  <p className="finePrint">{receiptLaunchMessage}</p>
                ) : null}
              </div>

              <div className="settlementSection">
                <h3>Settle</h3>
                <div className="settlementChoiceGrid">
                  <LoadingButton
                    size="form"
                    type="button"
                    loading={isClearingTable || isClosingOutCheck}
                    loadingLabel="Recording cash..."
                    disabled={isBusy}
                    onClick={onRecordCashPayment}
                  >
                    Record cash payment
                  </LoadingButton>
                  <Button
                    variant="secondary"
                    size="form"
                    type="button"
                    disabled={isBusy}
                    onClick={() => onTransferDialogOpenChange(true)}
                  >
                    Transfer to tab
                  </Button>
                </div>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <TransferToTabDialog
        open={isTransferDialogOpen && Boolean(target)}
        target={target}
        billableOrderCount={billableOrders.length}
        tabSearchQuery={tabSearchQuery}
        isLoadingTabs={isLoadingTabs}
        filteredTabs={filteredTabs}
        selectedTabAccountId={selectedTabAccountId}
        selectedTabAccount={selectedTabAccount}
        transferAmountCents={tabTransferAmountCents}
        isClearingTable={isClearingTable}
        isClosingOutCheck={isClosingOutCheck}
        isOpeningReceipt={isOpeningReceipt}
        isTransferringToTab={isTransferringToTab}
        isCreatingInlineTab={isCreatingInlineTab}
        onOpenChange={onTransferDialogOpenChange}
        onTabSearchQueryChange={onTabSearchQueryChange}
        onSelectedTabAccountChange={onSelectedTabAccountChange}
        onTransferToTab={onTransferToTab}
      />

      {receiptPrintFrameUrl ? (
        <iframe
          title="Receipt print frame"
          src={receiptPrintFrameUrl}
          className="hiddenPrintFrame"
          onLoad={onReceiptFrameLoad}
        />
      ) : null}
    </>
  )
}

type PrintChoiceProps = {
  label: string
  icon: string
  disabled: boolean
  onClick: () => void
}

function PrintChoice({ label, icon, disabled, onClick }: PrintChoiceProps) {
  return (
    <button
      type="button"
      className="kotPrintIconButton"
      disabled={disabled}
      onClick={onClick}
      aria-label={`Print receipt on ${label}`}
    >
      <span aria-hidden="true">{icon}</span>
      <strong>{label}</strong>
    </button>
  )
}

type TransferToTabDialogProps = {
  open: boolean
  target: SettlementTarget | null
  billableOrderCount: number
  tabSearchQuery: string
  isLoadingTabs: boolean
  filteredTabs: AdminTabsData['tabs']
  selectedTabAccountId: string
  selectedTabAccount: AdminTabsData['tabs'][number] | null
  transferAmountCents: number
  isClearingTable: boolean
  isClosingOutCheck: boolean
  isOpeningReceipt: boolean
  isTransferringToTab: boolean
  isCreatingInlineTab: boolean
  onOpenChange: (open: boolean) => void
  onTabSearchQueryChange: (query: string) => void
  onSelectedTabAccountChange: (tabAccountId: string) => void
  onTransferToTab: () => void
}

function TransferToTabDialog({
  open,
  target,
  billableOrderCount,
  tabSearchQuery,
  isLoadingTabs,
  filteredTabs,
  selectedTabAccountId,
  selectedTabAccount,
  transferAmountCents,
  isClearingTable,
  isClosingOutCheck,
  isOpeningReceipt,
  isTransferringToTab,
  isCreatingInlineTab,
  onOpenChange,
  onTabSearchQueryChange,
  onSelectedTabAccountChange,
  onTransferToTab
}: TransferToTabDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isTransferringToTab && !isCreatingInlineTab) {
          onOpenChange(false)
        }
      }}
    >
      <DialogContent
        className="settlementDialog"
        onEscapeKeyDown={(event) => {
          if (isTransferringToTab || isCreatingInlineTab) {
            event.preventDefault()
          }
        }}
        onInteractOutside={(event) => {
          if (isTransferringToTab || isCreatingInlineTab) {
            event.preventDefault()
          }
        }}
      >
        {target ? (
          <>
            <DialogHeader>
              <p className="eyebrow">Transfer to tab</p>
              <DialogTitle>Move {target.label} to a tab</DialogTitle>
              <DialogDescription>
                Choose an existing tab or create a new one, then confirm the transfer.
              </DialogDescription>
            </DialogHeader>

            <div className="settlementTransferPanel">
              <div className="settlementTransferHeader">
                <div>
                  <strong>{target.guestName}</strong>
                  <p className="finePrint">
                    Move {toPrice(transferAmountCents)} from {billableOrderCount} order
                    {billableOrderCount === 1 ? '' : 's'}.
                  </p>
                </div>
              </div>
              <FormField>
                <FormLabel htmlFor="table-transfer-tab-search">Find tab</FormLabel>
                <Input
                  id="table-transfer-tab-search"
                  type="search"
                  placeholder="Search name or phone"
                  value={tabSearchQuery}
                  disabled={isLoadingTabs || isTransferringToTab || isCreatingInlineTab}
                  onChange={(event) => onTabSearchQueryChange(event.target.value)}
                />
              </FormField>
              <div className="settlementTabList" role="radiogroup" aria-label="Tab accounts">
                {isLoadingTabs ? (
                  <p className="finePrint">Loading tabs...</p>
                ) : filteredTabs.length === 0 ? (
                  <p className="finePrint">No tab accounts match that search.</p>
                ) : (
                  filteredTabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      className="settlementTabCard"
                      data-selected={selectedTabAccountId === tab.id}
                      role="radio"
                      aria-checked={selectedTabAccountId === tab.id}
                      disabled={isTransferringToTab || isCreatingInlineTab}
                      onClick={() => onSelectedTabAccountChange(tab.id)}
                    >
                      <span>
                        <strong>{tab.name}</strong>
                        <span className="finePrint">{tab.phone}</span>
                      </span>
                      <span>
                        <span className="finePrint">Due</span>
                        <strong>{toPrice(tab.due_cents)}</strong>
                      </span>
                      <span>
                        <span className="finePrint">After</span>
                        <strong>{toPrice(tab.due_cents + transferAmountCents)}</strong>
                      </span>
                    </button>
                  ))
                )}
              </div>
              {selectedTabAccount ? (
                <div className="dialogSummary">
                  <SummaryRow>
                    <span>Selected tab</span>
                    <strong>{selectedTabAccount.name}</strong>
                  </SummaryRow>
                  <SummaryRow>
                    <span>Amount moved</span>
                    <strong>{toPrice(transferAmountCents)}</strong>
                  </SummaryRow>
                </div>
              ) : null}
              <LoadingButton
                variant="secondary"
                size="form"
                type="button"
                loading={isTransferringToTab}
                loadingLabel="Transferring..."
                disabled={
                  isClearingTable ||
                  isClosingOutCheck ||
                  isOpeningReceipt ||
                  isTransferringToTab ||
                  isCreatingInlineTab ||
                  !selectedTabAccountId
                }
                onClick={onTransferToTab}
              >
                Transfer to tab
              </LoadingButton>
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
